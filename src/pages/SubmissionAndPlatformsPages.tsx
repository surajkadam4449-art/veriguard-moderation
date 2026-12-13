import React, { useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  FileImage,
  Film,
  Send,
  ShieldAlert,
} from 'lucide-react';
import { useModeration } from '../context/ModerationContext';
import { TRANSLATIONS } from '../i18n/translations';
import type { ContentType, ModerationCase, PlatformName } from '../types/moderation';

async function extractVideoKeyframes(
  file: File,
): Promise<Array<{ base64: string; mimeType: string; timestampSec: number }>> {
  const url = URL.createObjectURL(file);
  try {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.src = url;

    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error('Could not decode uploaded video'));
    });

    const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 3;
    const timestamps = [
      Math.min(0.4, duration * 0.1),
      Math.min(duration * 0.5, duration),
      Math.max(0.1, duration * 0.85),
    ];

    const canvas = document.createElement('canvas');
    canvas.width = 480;
    canvas.height = 270;
    const ctx = canvas.getContext('2d');
    if (!ctx) return [];

    const frames: Array<{ base64: string; mimeType: string; timestampSec: number }> = [];
    for (const ts of timestamps) {
      video.currentTime = ts;
      await new Promise<void>((resolve) => {
        video.onseeked = () => resolve();
      });
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
      frames.push({
        base64: dataUrl.replace(/^data:image\/jpeg;base64,/, ''),
        mimeType: 'image/jpeg',
        timestampSec: Number(ts.toFixed(1)),
      });
    }
    return frames;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function ContentSubmissionPage() {
  const { submitContentForModeration, setRoute, setSelectedCaseId, uiLanguage } = useModeration();
  const t = TRANSLATIONS[uiLanguage];

  const [platform, setPlatform] = useState<PlatformName>('Website');
  const [contentType, setContentType] = useState<ContentType>('text');
  const [authorHandle, setAuthorHandle] = useState('@community_user');
  const [textContent, setTextContent] = useState('');
  const [originalUrl, setOriginalUrl] = useState('');
  const [sampleAssetPath, setSampleAssetPath] = useState<string | undefined>(undefined);
  const [imageBase64, setImageBase64] = useState<string | undefined>(undefined);
  const [imageMimeType, setImageMimeType] = useState<string | undefined>(undefined);
  const [videoFrames, setVideoFrames] = useState<
    Array<{ base64: string; mimeType: string; timestampSec: number }>
  >([]);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [createdCase, setCreatedCase] = useState<ModerationCase | null>(null);

  const handleImageFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSampleAssetPath(undefined);
    setContentType('image');
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageBase64(reader.result);
        setImageMimeType(file.type || 'image/jpeg');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleVideoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSampleAssetPath(undefined);
    setImageBase64(undefined);
    setContentType('video');
    setFormError(null);
    try {
      const frames = await extractVideoKeyframes(file);
      setVideoFrames(frames);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to sample video frames');
    }
  };

  const applyPreset = (preset: 'ocr' | 'deepfake' | 'hindi' | 'marathi') => {
    setFormError(null);
    setVideoFrames([]);
    setImageBase64(undefined);
    if (preset === 'ocr') {
      setPlatform('Instagram');
      setContentType('image');
      setAuthorHandle('@prize_claim_ig');
      setTextContent('Limited time announcement! Follow instructions on image.');
      setSampleAssetPath('/src/assets/images/sample_ocr_scam_1796977168935.jpg');
    } else if (preset === 'deepfake') {
      setPlatform('X');
      setContentType('image');
      setAuthorHandle('@viral_leak_wire');
      setTextContent('Unedited photograph from executive briefing.');
      setSampleAssetPath('/src/assets/images/sample_synthetic_face_1796977166661.jpg');
    } else if (preset === 'hindi') {
      setPlatform('YouTube');
      setContentType('comment');
      setAuthorHandle('@rumor_hindi_01');
      setSampleAssetPath(undefined);
      setTextContent(
        'चेतावनी: कल से सभी डिजिटल वॉलेट बंद होंगे। तुरंत अपना मोबाइल 9876543210 और आधार 4411 2233 5566 साझा करें।',
      );
    } else {
      setPlatform('Website');
      setContentType('text');
      setAuthorHandle('@kyc_alert_mr');
      setSampleAssetPath(undefined);
      setTextContent(
        'आपले खाते सुरक्षित ठेवण्यासाठी कृपया 9823011223 वर कॉल करा आणि OTP व पॅन ABCDE1234F पाठवा.',
      );
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!textContent.trim() && !imageBase64 && !sampleAssetPath && videoFrames.length === 0) {
      setFormError('Enter text content or attach an image/video before running AI moderation.');
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      const result = await submitContentForModeration({
        platform,
        contentType,
        textContent,
        authorHandle,
        originalUrl,
        imageBase64,
        imageMimeType,
        sampleAssetPath,
        videoFrames,
      });
      setCreatedCase(result);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Moderation pipeline failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950 font-display">
          {t.pageTitles.submit}
        </h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Submit text, OCR images, or video keyframes in English, Hindi, or Marathi through the
          live AI moderation workflow.
        </p>
      </div>

      {/* Quick Presets */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2">
        <p className="text-xs font-medium text-slate-500">Test Multimodal & Multilingual Samples</p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => applyPreset('ocr')}
            className="px-3 py-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg"
          >
            Load OCR Scam Flyer
          </button>
          <button
            type="button"
            onClick={() => applyPreset('deepfake')}
            className="px-3 py-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg"
          >
            Load Synthetic Portrait
          </button>
          <button
            type="button"
            onClick={() => applyPreset('hindi')}
            className="px-3 py-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg"
          >
            Load Hindi Misinformation + PII
          </button>
          <button
            type="button"
            onClick={() => applyPreset('marathi')}
            className="px-3 py-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg"
          >
            Load Marathi KYC Scam
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="sub-platform" className="block text-xs text-slate-500 mb-1">
                Source Platform
              </label>
              <select
                id="sub-platform"
                value={platform}
                onChange={(e) => setPlatform(e.target.value as PlatformName)}
                className="w-full text-sm px-3 py-2 border border-slate-200 rounded-lg bg-white"
              >
                {['Website', 'Instagram', 'Facebook', 'YouTube', 'TikTok', 'X', 'Reddit', 'Discord'].map(
                  (p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ),
                )}
              </select>
            </div>

            <div>
              <label htmlFor="sub-type" className="block text-xs text-slate-500 mb-1">
                Content Type
              </label>
              <select
                id="sub-type"
                value={contentType}
                onChange={(e) => setContentType(e.target.value as ContentType)}
                className="w-full text-sm px-3 py-2 border border-slate-200 rounded-lg bg-white"
              >
                <option value="text">Text Post</option>
                <option value="comment">Comment</option>
                <option value="image">Image (OCR + Provenance)</option>
                <option value="video">Video (Frame Sampling)</option>
              </select>
            </div>

            <div>
              <label htmlFor="sub-author" className="block text-xs text-slate-500 mb-1">
                Author Handle
              </label>
              <input
                id="sub-author"
                type="text"
                value={authorHandle}
                onChange={(e) => setAuthorHandle(e.target.value)}
                required
                className="w-full text-sm px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label htmlFor="sub-text" className="block text-xs text-slate-500 mb-1">
              Text / Caption Content (English, Hindi, or Marathi)
            </label>
            <textarea
              id="sub-text"
              rows={5}
              value={textContent}
              onChange={(e) => setTextContent(e.target.value)}
              placeholder="Paste post text, comment, or caption to analyze for toxicity, PII, scams, or misinformation..."
              className="w-full text-sm p-3 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex items-center gap-2.5 p-3 border border-dashed border-slate-300 rounded-lg cursor-pointer hover:bg-slate-50 text-xs text-slate-700">
              <FileImage className="w-4 h-4 text-slate-500 shrink-0" />
              <span>Upload Image (OCR & Deepfake Scan)</span>
              <input type="file" accept="image/*" onChange={handleImageFile} className="sr-only" />
            </label>

            <label className="flex items-center gap-2.5 p-3 border border-dashed border-slate-300 rounded-lg cursor-pointer hover:bg-slate-50 text-xs text-slate-700">
              <Film className="w-4 h-4 text-slate-500 shrink-0" />
              <span>Upload Video (Extract Keyframes)</span>
              <input type="file" accept="video/*" onChange={handleVideoFile} className="sr-only" />
            </label>
          </div>

          {(sampleAssetPath || imageBase64) && (
            <div className="border border-slate-200 rounded-lg p-2 bg-slate-50 flex items-center gap-3">
              <img
                src={sampleAssetPath || imageBase64}
                alt="Attached preview"
                referrerPolicy="no-referrer"
                className="w-20 h-20 object-cover rounded border border-slate-200"
              />
              <div className="text-xs text-slate-600 flex-1">
                Image queued for Gemini Vision OCR & synthetic artifact inspection.
              </div>
              <button
                type="button"
                onClick={() => {
                  setSampleAssetPath(undefined);
                  setImageBase64(undefined);
                }}
                className="text-xs text-red-700 hover:underline"
              >
                Remove
              </button>
            </div>
          )}

          {videoFrames.length > 0 && (
            <div className="border border-slate-200 rounded-lg p-3 bg-slate-50 space-y-2">
              <p className="text-xs font-medium text-slate-700">
                Extracted {videoFrames.length} Keyframes for Frame Analysis
              </p>
              <div className="grid grid-cols-3 gap-2">
                {videoFrames.map((f, i) => (
                  <img
                    key={i}
                    src={`data:${f.mimeType};base64,${f.base64}`}
                    alt={`Keyframe at ${f.timestampSec}s`}
                    className="w-full h-20 object-cover rounded border border-slate-200"
                  />
                ))}
              </div>
            </div>
          )}

          <div>
            <label htmlFor="sub-url" className="block text-xs text-slate-500 mb-1">
              Original Content URL (Optional)
            </label>
            <input
              id="sub-url"
              type="url"
              value={originalUrl}
              onChange={(e) => setOriginalUrl(e.target.value)}
              placeholder="https://..."
              className="w-full text-sm px-3 py-2 border border-slate-200 rounded-lg"
            />
          </div>

          {formError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">
              {formError}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
            {submitting ? 'Analyzing via AI Pipeline...' : t.submitContentBtn}
          </button>
        </form>

        {/* Live AI Output Card */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-950 font-display">
            Live Moderation Output
          </h2>
          {!createdCase ? (
            <div className="py-12 text-center space-y-2 text-slate-500 text-sm">
              <ShieldAlert className="w-8 h-8 mx-auto text-slate-300" />
              <p>Submit content on the left to inspect real-time risk scoring and case creation.</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <p className="text-xs text-slate-500 font-mono">{createdCase.id}</p>
                  <p className="text-base font-bold text-slate-900">{createdCase.detectedCategory}</p>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <span
                    className={`text-xl font-bold ${
                      createdCase.riskLevel === 'High'
                        ? 'text-red-700'
                        : createdCase.riskLevel === 'Medium'
                          ? 'text-amber-700'
                          : 'text-emerald-700'
                    }`}
                  >
                    {createdCase.riskScore}/100
                  </span>
                  <div className="text-xs text-slate-500">{createdCase.riskLevel} Risk</div>
                </div>
              </div>

              <p className="text-sm text-slate-700 leading-relaxed">{createdCase.explanation}</p>

              <div className="text-xs space-y-1.5 text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-200">
                <div>
                  <span className="font-semibold text-slate-800">Detected Language:</span>{' '}
                  {createdCase.language.toUpperCase()}
                </div>
                <div>
                  <span className="font-semibold text-slate-800">OCR Text:</span>{' '}
                  {createdCase.ocrText || 'None'}
                </div>
                <div>
                  <span className="font-semibold text-slate-800">PII Detected:</span>{' '}
                  {createdCase.piiDetected.length > 0 ? createdCase.piiDetected.join(', ') : 'None'}
                </div>
                <div>
                  <span className="font-semibold text-slate-800">Misinformation:</span>{' '}
                  {createdCase.misinformationVerdict}
                </div>
                <div>
                  <span className="font-semibold text-slate-800">Deepfake Probability:</span>{' '}
                  {createdCase.deepfakeProbability}%
                </div>
                <div>
                  <span className="font-semibold text-slate-800">Auto-Assigned Moderator:</span>{' '}
                  {createdCase.assignedModeratorName ?? 'Pending'}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setSelectedCaseId(createdCase.id);
                  setRoute('inbox');
                }}
                className="w-full py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800"
              >
                Inspect Case in Unified Inbox
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function MultiPlatformPage() {
  const { platforms, cases, serverCapabilities, ingestPlatformWebhookTest, setRoute, setSelectedCaseId } =
    useModeration();

  const [webhookPlatform, setWebhookPlatform] = useState<PlatformName>('Instagram');
  const [webhookAuthor, setWebhookAuthor] = useState('@ig_commenter_42');
  const [webhookText, setWebhookText] = useState(
    'DM me on WhatsApp 9876543210 for guaranteed double crypto returns today!',
  );
  const [ingesting, setIngesting] = useState(false);
  const [ingestResult, setIngestResult] = useState<ModerationCase | null>(null);
  const [ingestError, setIngestError] = useState<string | null>(null);

  const handleWebhookIngest = async (e: React.FormEvent) => {
    e.preventDefault();
    setIngesting(true);
    setIngestError(null);
    try {
      const created = await ingestPlatformWebhookTest({
        platform: webhookPlatform,
        authorHandle: webhookAuthor,
        contentType: 'comment',
        text: webhookText,
        originalUrl: `https://${webhookPlatform.toLowerCase()}.com/post/webhook-${Date.now()}`,
      });
      setIngestResult(created);
    } catch (err) {
      setIngestError(err instanceof Error ? err.message : 'Webhook ingestion failed');
    } finally {
      setIngesting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950 font-display">
          Multi-Platform Moderation Hub
        </h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Monitor authorized social accounts and our website in one place while honoring official
          OAuth scopes and platform restrictions.
        </p>
      </div>

      {/* 8 Platform Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {platforms.map((plat) => {
          const cap = serverCapabilities.find((s) => s.platform === plat.platform);
          const platCases = cases.filter((c) => c.platform === plat.platform);
          const flagged = platCases.filter((c) => c.riskLevel !== 'Low').length;
          const configured = cap ? cap.credentialsConfigured : plat.oauthStatus === 'native_active';

          return (
            <div key={plat.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-slate-950">{plat.platform}</h2>
                  <p className="text-xs text-slate-500">{plat.accountHandle}</p>
                </div>
                <span
                  className={`text-xs font-medium ${
                    configured ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {configured ? 'Ready' : 'Credentials Needed'}
                </span>
              </div>

              <div className="text-xs text-slate-600 space-y-1">
                <div>
                  <span className="font-medium text-slate-800">API:</span> {plat.apiName}
                </div>
                <div className="flex items-center gap-1">
                  {plat.automatedActionsSupported ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                      <span className="text-emerald-800">Authorized API Actions Supported</span>
                    </>
                  ) : (
                    <>
                      <ExternalLink className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                      <span className="text-amber-800">Manual Review Link Only</span>
                    </>
                  )}
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs font-mono tabular-nums">
                <span>{platCases.length} cases</span>
                <span className="text-red-700">{flagged} flagged</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Authorized Webhook Normalization & AI Triage Tester */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-slate-950">
            Authorized Webhook Payload Normalization & AI Triage
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Test how incoming webhook events from connected platforms normalize into our common
            schema and pass through the AI moderation engine.
          </p>
        </div>

        <form onSubmit={handleWebhookIngest} className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-3">
            <label htmlFor="wh-plat" className="block text-xs text-slate-500 mb-1">
              Platform
            </label>
            <select
              id="wh-plat"
              value={webhookPlatform}
              onChange={(e) => setWebhookPlatform(e.target.value as PlatformName)}
              className="w-full text-sm px-3 py-2 border border-slate-200 rounded-lg bg-white"
            >
              {platforms.map((p) => (
                <option key={p.id} value={p.platform}>
                  {p.platform}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-3">
            <label htmlFor="wh-author" className="block text-xs text-slate-500 mb-1">
              Author Handle
            </label>
            <input
              id="wh-author"
              type="text"
              value={webhookAuthor}
              onChange={(e) => setWebhookAuthor(e.target.value)}
              className="w-full text-sm px-3 py-2 border border-slate-200 rounded-lg"
            />
          </div>
          <div className="md:col-span-6">
            <label htmlFor="wh-text" className="block text-xs text-slate-500 mb-1">
              Webhook Comment / Post Body
            </label>
            <input
              id="wh-text"
              type="text"
              value={webhookText}
              onChange={(e) => setWebhookText(e.target.value)}
              className="w-full text-sm px-3 py-2 border border-slate-200 rounded-lg"
            />
          </div>
          <div className="md:col-span-12 flex items-center gap-3">
            <button
              type="submit"
              disabled={ingesting}
              className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50"
            >
              {ingesting ? 'Normalizing & Analyzing...' : 'Ingest & Moderate Webhook Payload'}
            </button>
            {ingestResult && (
              <button
                type="button"
                onClick={() => {
                  setSelectedCaseId(ingestResult.id);
                  setRoute('inbox');
                }}
                className="text-xs font-medium text-blue-700 hover:underline"
              >
                Created {ingestResult.id} (Risk {ingestResult.riskScore}/100) — View in Inbox
              </button>
            )}
          </div>
        </form>
        {ingestError && <p className="text-xs text-red-700">{ingestError}</p>}
      </section>
    </div>
  );
}
