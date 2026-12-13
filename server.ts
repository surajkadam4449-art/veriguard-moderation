import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import { classifyRiskLevel, detectPiiPatterns, sanitizeExternalUrl } from './src/utils/moderationLogic.ts';
import type { LanguageCode, PlatformName } from './src/types/moderation.ts';

const ALLOWED_IMAGE_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ALLOWED_ASSETS_DIR = path.resolve(__dirname, 'src', 'assets', 'images');

async function callWithBackoff<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient = msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('429');
      if (!isTransient || attempt === maxAttempts) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 800 * attempt));
    }
  }
  throw lastError;
}

function formatGeminiError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  try {
    const parsed = JSON.parse(raw) as { error?: { message?: string; code?: number } };
    if (parsed?.error?.message) {
      return `AI Service (${parsed.error.code ?? 503}): ${parsed.error.message}`;
    }
  } catch {
    // Non-JSON error string
  }
  return raw;
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured in server environment secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function resolveLocalAssetBase64(assetPath: string): { base64: string; mimeType: string } | null {
  if (!assetPath.startsWith('/src/assets/images/')) {
    return null;
  }
  const relative = assetPath.replace(/^\/src\/assets\/images\//, '');
  const resolved = path.resolve(ALLOWED_ASSETS_DIR, relative);
  if (!resolved.startsWith(ALLOWED_ASSETS_DIR + path.sep)) {
    return null;
  }
  if (!fs.existsSync(resolved)) {
    return null;
  }
  const buffer = fs.readFileSync(resolved);
  const ext = path.extname(resolved).toLowerCase();
  const mimeType = ext === '.png' ? 'image/png' : 'image/jpeg';
  return {
    base64: buffer.toString('base64'),
    mimeType,
  };
}

interface AnalyzeRequestBody {
  text?: string;
  platform?: PlatformName;
  contentType?: 'text' | 'image' | 'video' | 'comment';
  uiLanguage?: LanguageCode;
  authorHandle?: string;
  imageBase64?: string;
  imageMimeType?: string;
  sampleAssetPath?: string;
  videoFrames?: Array<{ base64: string; mimeType: string; timestampSec: number }>;
}

async function runModerationPipeline(body: AnalyzeRequestBody) {
  const text = typeof body.text === 'string' ? body.text.slice(0, 5000) : '';
  const platform: PlatformName = body.platform ?? 'Website';
  const contentType = body.contentType ?? 'text';
  const uiLanguage: LanguageCode = body.uiLanguage ?? 'en';

  const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];

  if (body.imageBase64 && body.imageMimeType && ALLOWED_IMAGE_MIME_TYPES.has(body.imageMimeType)) {
    parts.push({
      inlineData: {
        mimeType: body.imageMimeType,
        data: body.imageBase64.replace(/^data:[^;]+;base64,/, ''),
      },
    });
  } else if (body.sampleAssetPath) {
    const asset = resolveLocalAssetBase64(body.sampleAssetPath);
    if (asset) {
      parts.push({
        inlineData: {
          mimeType: asset.mimeType,
          data: asset.base64,
        },
      });
    }
  }

  if (Array.isArray(body.videoFrames) && body.videoFrames.length > 0) {
    for (const frame of body.videoFrames.slice(0, 4)) {
      if (frame.base64 && frame.mimeType && ALLOWED_IMAGE_MIME_TYPES.has(frame.mimeType)) {
        parts.push({
          inlineData: {
            mimeType: frame.mimeType,
            data: frame.base64.replace(/^data:[^;]+;base64,/, ''),
          },
        });
      }
    }
  }

  const explanationLangName =
    uiLanguage === 'hi' ? 'Hindi' : uiLanguage === 'mr' ? 'Marathi' : 'English';

  parts.push({
    text: `You are an enterprise Trust & Safety AI Moderation Engine supporting English, Hindi, and Marathi content across social platforms (${platform}, content type: ${contentType}).
Analyze the submitted text and any attached image/video frames thoroughly for:
1. Toxicity, hate speech, harassment, threats, or self-harm.
2. OCR text inside images or video frames (extract verbatim if present).
3. Scams, phishing, OTP/credential solicitation, or coordinated spam.
4. Misinformation / fake news claims.
5. Synthetic / AI-generated / deepfake visual indicators (estimate 0-100 probability).
6. Personal Identifiable Information (PII) or privacy leaks.
7. Language of the content ('en', 'hi', or 'mr').

Write the 'explanation' field in ${explanationLangName}, concisely explaining why the content was scored this way so a human moderator retains final decision authority.

Submitted text:
"""
${text || '(No text body provided; analyze attached media only)'}
"""`,
  });

  const ai = getAiClient();
  const response = await callWithBackoff(() =>
    ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: { parts },
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            language: { type: Type.STRING, enum: ['en', 'hi', 'mr'] },
            detectedCategory: { type: Type.STRING },
            riskScore: { type: Type.NUMBER },
            explanation: { type: Type.STRING },
            signals: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            ocrText: { type: Type.STRING },
            piiDetected: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            misinformationVerdict: { type: Type.STRING },
            deepfakeProbability: { type: Type.NUMBER },
          },
          required: [
            'language',
            'detectedCategory',
            'riskScore',
            'explanation',
            'signals',
            'ocrText',
            'piiDetected',
            'misinformationVerdict',
            'deepfakeProbability',
          ],
        },
      },
    }),
  );

  const rawText = (response.text ?? '').trim();
  if (!rawText) {
    throw new Error('AI model returned an empty moderation payload.');
  }

  const parsed = JSON.parse(rawText) as {
    language: LanguageCode;
    detectedCategory: string;
    riskScore: number;
    explanation: string;
    signals: string[];
    ocrText: string;
    piiDetected: string[];
    misinformationVerdict: string;
    deepfakeProbability: number;
  };

  // Merge deterministic regex PII detector over both submitted text and OCR text
  const combinedText = `${text} ${parsed.ocrText ?? ''}`.trim();
  const patternPii = detectPiiPatterns(combinedText);
  const mergedPii = Array.from(new Set([...(parsed.piiDetected ?? []), ...patternPii])).slice(0, 10);

  const clampedScore = Math.max(0, Math.min(100, Math.round(parsed.riskScore)));
  const riskLevel = classifyRiskLevel(clampedScore);
  const recommendedAction =
    riskLevel === 'High'
      ? 'reject_or_escalate'
      : riskLevel === 'Medium'
        ? 'review'
        : 'approve';

  return {
    language: parsed.language,
    detectedCategory: parsed.detectedCategory,
    riskScore: clampedScore,
    riskLevel,
    explanation: parsed.explanation,
    signals: (parsed.signals ?? []).slice(0, 10),
    ocrText: parsed.ocrText ?? '',
    piiDetected: mergedPii,
    misinformationVerdict: parsed.misinformationVerdict ?? 'No misinformation claim detected',
    deepfakeProbability: Math.max(0, Math.min(100, Math.round(parsed.deepfakeProbability ?? 0))),
    recommendedAction,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'),
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/platforms/capabilities', (_req: Request, res: Response) => {
    res.json({
      platforms: [
        {
          platform: 'Website',
          credentialsConfigured: true,
          automatedActionsSupported: true,
          oauthFlow: 'Native First-Party Application',
          envVars: [],
        },
        {
          platform: 'Instagram',
          credentialsConfigured: Boolean(process.env.META_APP_ID && process.env.META_APP_SECRET),
          automatedActionsSupported: true,
          oauthFlow: 'Meta Graph API OAuth 2.0',
          envVars: ['META_APP_ID', 'META_APP_SECRET'],
        },
        {
          platform: 'Facebook',
          credentialsConfigured: Boolean(process.env.META_APP_ID && process.env.META_APP_SECRET),
          automatedActionsSupported: true,
          oauthFlow: 'Meta Pages & Graph API OAuth 2.0',
          envVars: ['META_APP_ID', 'META_APP_SECRET'],
        },
        {
          platform: 'YouTube',
          credentialsConfigured: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
          automatedActionsSupported: true,
          oauthFlow: 'YouTube Data API v3 OAuth 2.0',
          envVars: ['YOUTUBE_API_KEY', 'GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'],
        },
        {
          platform: 'TikTok',
          credentialsConfigured: Boolean(process.env.TIKTOK_CLIENT_KEY && process.env.TIKTOK_CLIENT_SECRET),
          automatedActionsSupported: false,
          oauthFlow: 'TikTok Research / Display API (Read-Only)',
          envVars: ['TIKTOK_CLIENT_KEY', 'TIKTOK_CLIENT_SECRET'],
        },
        {
          platform: 'X',
          credentialsConfigured: Boolean(process.env.X_BEARER_TOKEN),
          automatedActionsSupported: false,
          oauthFlow: 'X API v2 (Manual Review Link for Standard Tiers)',
          envVars: ['X_BEARER_TOKEN'],
        },
        {
          platform: 'Reddit',
          credentialsConfigured: Boolean(process.env.REDDIT_CLIENT_ID && process.env.REDDIT_CLIENT_SECRET),
          automatedActionsSupported: true,
          oauthFlow: 'Reddit OAuth2 Mod Permissions',
          envVars: ['REDDIT_CLIENT_ID', 'REDDIT_CLIENT_SECRET'],
        },
        {
          platform: 'Discord',
          credentialsConfigured: Boolean(process.env.DISCORD_BOT_TOKEN),
          automatedActionsSupported: true,
          oauthFlow: 'Discord Bot Gateway & REST API',
          envVars: ['DISCORD_BOT_TOKEN'],
        },
      ],
    });
  });

  app.post('/api/ai/analyze', async (req: Request, res: Response) => {
    try {
      const body = req.body as AnalyzeRequestBody;
      if (!body.text && !body.imageBase64 && !body.sampleAssetPath && !body.videoFrames?.length) {
        res.status(400).json({ error: 'Provide text, an image, or video frames to analyze.' });
        return;
      }
      const analysis = await runModerationPipeline(body);
      res.json(analysis);
    } catch (error) {
      const message = formatGeminiError(error);
      console.error('AI analysis error:', error);
      res.status(503).json({ error: message, code: 'AI_ANALYSIS_ERROR' });
    }
  });

  app.post('/api/platforms/webhook-ingest', async (req: Request, res: Response) => {
    try {
      const { platform, authorHandle, contentType, text, originalUrl, uiLanguage } = req.body as {
        platform?: PlatformName;
        authorHandle?: string;
        contentType?: 'text' | 'image' | 'video' | 'comment';
        text?: string;
        originalUrl?: string;
        uiLanguage?: LanguageCode;
      };
      if (!platform || !text?.trim()) {
        res.status(400).json({ error: 'Platform and text payload are required for webhook normalization.' });
        return;
      }
      const analysis = await runModerationPipeline({
        platform,
        contentType: contentType ?? 'comment',
        text,
        authorHandle,
        uiLanguage,
      });
      res.json({
        normalizedPayload: {
          platform,
          contentType: contentType ?? 'comment',
          authorHandle: authorHandle?.trim() || '@external_user',
          originalUrl: sanitizeExternalUrl(originalUrl) || `https://${platform.toLowerCase()}.com/post/webhook-sample`,
          textContent: text.trim().slice(0, 5000),
        },
        analysis,
      });
    } catch (error) {
      const message = formatGeminiError(error);
      res.status(503).json({ error: message, code: 'WEBHOOK_INGEST_ERROR' });
    }
  });

  app.post('/api/ai/chat', async (req: Request, res: Response) => {
    try {
      const { message, history, uiLanguage, activeMetrics } = req.body as {
        message?: string;
        history?: Array<{ role: 'user' | 'model'; text: string }>;
        uiLanguage?: LanguageCode;
        activeMetrics?: { total: number; highRisk: number; pending: number };
      };
      if (!message?.trim()) {
        res.status(400).json({ error: 'Message is required.' });
        return;
      }

      const langLabel = uiLanguage === 'hi' ? 'Hindi' : uiLanguage === 'mr' ? 'Marathi' : 'English';
      const ai = getAiClient();
      const transcript = (history ?? [])
        .slice(-6)
        .map((m) => `${m.role === 'user' ? 'Moderator' : 'Assistant'}: ${m.text}`)
        .join('\n');

      const safeMessage = message.trim().slice(0, 2000);
      const response = await callWithBackoff(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: `${transcript ? `Conversation so far:\n${transcript}\n\n` : ''}Moderator question: ${safeMessage}`,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            systemInstruction: `You are VeriGuard's AI Moderation Policy & Operations Assistant.
Respond concisely and clearly in ${langLabel}.
Current queue snapshot: ${activeMetrics ? `${activeMetrics.total} total cases, ${activeMetrics.highRisk} high-risk, ${activeMetrics.pending} pending human review.` : 'Standard queue.'}
Always remind moderators that AI provides explainable risk scores while human moderators retain final decision authority, and respect official platform API boundaries (use manual review links when automated write scopes are unavailable).`,
          },
        }),
      );

      res.json({ reply: response.text ?? 'Unable to generate response.' });
    } catch (error) {
      const message = formatGeminiError(error);
      res.status(503).json({ error: message, code: 'AI_CHAT_ERROR' });
    }
  });

  app.post('/api/ai/semantic-search', async (req: Request, res: Response) => {
    try {
      const { query, candidates } = req.body as {
        query?: string;
        candidates?: Array<{ id: string; summary: string }>;
      };
      if (!query?.trim() || !Array.isArray(candidates) || candidates.length === 0) {
        res.status(400).json({ error: 'Search query and candidate items are required.' });
        return;
      }

      const safeQuery = query.trim().slice(0, 500);
      const ai = getAiClient();
      const response = await callWithBackoff(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: `Rank the following moderation case IDs by conceptual/semantic relevance to the search query: "${safeQuery}".
Return only IDs that are genuinely relevant with a score from 0.0 to 1.0 (include matches across English, Hindi, and Marathi concepts).
Candidates:
${candidates.slice(0, 30).map((c) => `- ${c.id}: ${c.summary}`).join('\n')}`,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                matches: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      score: { type: Type.NUMBER },
                      reason: { type: Type.STRING },
                    },
                    required: ['id', 'score', 'reason'],
                  },
                },
              },
              required: ['matches'],
            },
          },
        }),
      );

      const parsed = JSON.parse(response.text ?? '{"matches":[]}') as {
        matches: Array<{ id: string; score: number; reason: string }>;
      };
      res.json(parsed);
    } catch (error) {
      const message = formatGeminiError(error);
      res.status(503).json({ error: message, code: 'SEMANTIC_SEARCH_ERROR' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT ?? 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`VeriGuard server running at http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
