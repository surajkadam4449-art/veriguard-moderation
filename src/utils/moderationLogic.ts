import type {
  LanguageCode,
  ModerationCase,
  ModelFeedbackItem,
  ModeratorProfile,
  RiskLevel,
} from '../types/moderation';

export interface RiskThresholds {
  lowMax: number;
  mediumMax: number;
}

const DEFAULT_THRESHOLDS: RiskThresholds = {
  lowMax: 34,
  mediumMax: 69,
};

export function classifyRiskLevel(
  score: number,
  thresholds: RiskThresholds = DEFAULT_THRESHOLDS,
): RiskLevel {
  const clamped = Math.max(0, Math.min(100, score));
  if (clamped <= thresholds.lowMax) return 'Low';
  if (clamped <= thresholds.mediumMax) return 'Medium';
  return 'High';
}

export function detectPiiPatterns(text: string): string[] {
  if (!text || !text.trim()) return [];
  const detected: string[] = [];

  // Email addresses
  if (/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(text)) {
    detected.push('Email Address');
  }
  // Indian / International phone numbers (10+ digits with optional +91 or separators)
  if (/(?:\+?\d{1,3}[\s-]?)?(?:\(?\d{3,5}\)?[\s-]?)?\d{5}[\s-]?\d{5}|\b[6-9]\d{9}\b/.test(text)) {
    detected.push('Phone Number');
  }
  // Aadhaar-like 12-digit identifier
  if (/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/.test(text)) {
    detected.push('National ID / Aadhaar Pattern');
  }
  // PAN card pattern (India: 5 letters, 4 digits, 1 letter)
  if (/\b[A-Z]{5}\d{4}[A-Z]\b/.test(text)) {
    detected.push('Tax ID / PAN Pattern');
  }
  // Payment card pattern (13-16 digits)
  if (/\b(?:\d{4}[\s-]?){3}\d{1,4}\b/.test(text)) {
    detected.push('Payment Card Number');
  }
  // OTP / Bank credential solicitation
  if (/\b(?:otp|pin|cvv|bank account|ifsc)\b/i.test(text)) {
    detected.push('Financial Credential / OTP');
  }

  return Array.from(new Set(detected));
}

function tokenizeNormalized(text: string): Set<string> {
  const cleaned = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((token) => token.length >= 2);
  return new Set(cleaned);
}

export function detectDuplicateSimilarity(textA: string, textB: string): number {
  const tokensA = tokenizeNormalized(textA);
  const tokensB = tokenizeNormalized(textB);
  if (tokensA.size === 0 || tokensB.size === 0) return 0;

  let intersection = 0;
  for (const token of tokensA) {
    if (tokensB.has(token)) intersection += 1;
  }
  const union = tokensA.size + tokensB.size - intersection;
  return union === 0 ? 0 : Number((intersection / union).toFixed(3));
}

export function findCoordinatedSpamClusters(
  cases: ModerationCase[],
  similarityThreshold = 0.65,
): Record<string, string[]> {
  const clusters: Record<string, string[]> = {};
  const visited = new Set<string>();

  for (let i = 0; i < cases.length; i += 1) {
    const base = cases[i];
    if (visited.has(base.id)) continue;
    const baseText = `${base.textContent} ${base.ocrText ?? ''}`.trim();
    if (!baseText) continue;

    const groupMembers = [base.id];
    for (let j = i + 1; j < cases.length; j += 1) {
      const candidate = cases[j];
      const candidateText = `${candidate.textContent} ${candidate.ocrText ?? ''}`.trim();
      const sim = detectDuplicateSimilarity(baseText, candidateText);
      if (sim >= similarityThreshold) {
        groupMembers.push(candidate.id);
        visited.add(candidate.id);
      }
    }

    if (groupMembers.length >= 2) {
      const clusterId = `SPAM-${base.id.slice(-6).toUpperCase()}`;
      clusters[clusterId] = groupMembers;
    }
  }

  return clusters;
}

export interface OffenderSummary {
  authorHandle: string;
  totalCases: number;
  flaggedCount: number;
  highRiskCount: number;
  isRepeatOffender: boolean;
  riskMultiplier: number;
}

export function computeRepeatOffenderScores(
  cases: ModerationCase[],
): Record<string, OffenderSummary> {
  const map: Record<string, OffenderSummary> = {};

  for (const item of cases) {
    const key = item.authorHandle.toLowerCase();
    if (!map[key]) {
      map[key] = {
        authorHandle: item.authorHandle,
        totalCases: 0,
        flaggedCount: 0,
        highRiskCount: 0,
        isRepeatOffender: false,
        riskMultiplier: 1.0,
      };
    }

    const entry = map[key];
    entry.totalCases += 1;
    if (item.status === 'rejected' || item.status === 'escalated' || item.riskLevel !== 'Low') {
      entry.flaggedCount += 1;
    }
    if (item.riskLevel === 'High') {
      entry.highRiskCount += 1;
    }
  }

  for (const key of Object.keys(map)) {
    const entry = map[key];
    entry.isRepeatOffender = entry.flaggedCount >= 2 || entry.highRiskCount >= 2;
    entry.riskMultiplier = entry.isRepeatOffender
      ? Number(Math.min(1.6, 1 + entry.flaggedCount * 0.12).toFixed(2))
      : 1.0;
  }

  return map;
}

export function smartAssignModerator(
  caseItem: { language: LanguageCode; detectedCategory: string; riskLevel: RiskLevel },
  moderators: ModeratorProfile[],
): ModeratorProfile | null {
  const activeMods = moderators.filter((m) => m.role === 'moderator' || m.role === 'admin');
  if (activeMods.length === 0) return null;

  let bestMod = activeMods[0];
  let bestScore = -Infinity;

  for (const mod of activeMods) {
    let score = 0;
    // Language capability bonus
    if (mod.language === caseItem.language) {
      score += 40;
    }
    // Category specialty match
    const normalizedCat = caseItem.detectedCategory.toLowerCase();
    const hasSpecialty = mod.specialties.some((s) =>
      normalizedCat.includes(s.toLowerCase()) || s.toLowerCase().includes(normalizedCat),
    );
    if (hasSpecialty) {
      score += 30;
    }
    // Senior accuracy bonus for High risk
    if (caseItem.riskLevel === 'High') {
      score += mod.accuracyScore * 0.3;
    }
    // Workload penalty so queue stays balanced
    score -= mod.activeWorkload * 3.5;

    if (score > bestScore) {
      bestScore = score;
      bestMod = mod;
    }
  }

  return bestMod;
}

const CONCEPT_SYNONYMS: Record<string, string[]> = {
  scam: ['prize', 'otp', 'bank', 'lottery', 'phishing', 'fraud', 'upi', 'बैंक', 'इनाम', 'लॉटरी'],
  privacy: ['pii', 'phone', 'email', 'aadhaar', 'pan', 'address', 'number', 'मोबाइल', 'ईमेल'],
  misinformation: ['fake', 'rumor', 'hoax', 'unverified', 'cure', 'election', 'अफवाह', 'खोटी'],
  deepfake: ['synthetic', 'ai-generated', 'manipulated', 'cloned', 'face', 'deepfake'],
  hate: ['slur', 'harassment', 'abuse', 'threat', 'violence', 'hate', 'द्वेष', 'धमकी'],
};

export function computeSemanticScore(queryText: string, targetCase: ModerationCase): number {
  const qTokens = tokenizeNormalized(queryText);
  if (qTokens.size === 0) return 1;

  const haystack = [
    targetCase.textContent,
    targetCase.ocrText ?? '',
    targetCase.detectedCategory,
    targetCase.explanation,
    targetCase.platform,
    targetCase.authorHandle,
    targetCase.misinformationVerdict,
    ...targetCase.signals,
    ...targetCase.piiDetected,
  ]
    .join(' ')
    .toLowerCase();

  let hits = 0;
  for (const token of qTokens) {
    if (haystack.includes(token)) {
      hits += 1;
      continue;
    }
    // Check conceptual synonyms
    for (const [concept, synonyms] of Object.entries(CONCEPT_SYNONYMS)) {
      if (token === concept || synonyms.includes(token)) {
        if (synonyms.some((syn) => haystack.includes(syn)) || haystack.includes(concept)) {
          hits += 0.8;
          break;
        }
      }
    }
  }

  return Number((hits / qTokens.size).toFixed(3));
}

export function computeModelDriftMetrics(
  cases: ModerationCase[],
  feedback: ModelFeedbackItem[],
): {
  accuracyRate: number;
  falsePositiveRate: number;
  falseNegativeRate: number;
  driftScore: number;
  driftStatus: 'Nominal' | 'Watch' | 'Drift Alert';
} {
  if (feedback.length === 0) {
    return {
      accuracyRate: 94.0,
      falsePositiveRate: 4.0,
      falseNegativeRate: 2.0,
      driftScore: 0.06,
      driftStatus: 'Nominal',
    };
  }

  const accurateCount = feedback.filter((f) => f.verdict === 'accurate').length;
  const fpCount = feedback.filter((f) => f.verdict === 'false_positive').length;
  const fnCount = feedback.filter((f) => f.verdict === 'false_negative').length;
  const total = feedback.length;

  const accuracyRate = Number(((accurateCount / total) * 100).toFixed(1));
  const falsePositiveRate = Number(((fpCount / total) * 100).toFixed(1));
  const falseNegativeRate = Number(((fnCount / total) * 100).toFixed(1));

  // Combine error ratio with high-risk distribution variance
  const highRiskShare = cases.length > 0
    ? cases.filter((c) => c.riskLevel === 'High').length / cases.length
    : 0.25;
  const baselineShare = 0.25;
  const distributionShift = Math.abs(highRiskShare - baselineShare);
  const errorRatio = (fpCount + fnCount * 1.4) / total;
  const driftScore = Number(Math.min(1, errorRatio * 0.7 + distributionShift * 0.6).toFixed(3));

  let driftStatus: 'Nominal' | 'Watch' | 'Drift Alert' = 'Nominal';
  if (driftScore >= 0.35) {
    driftStatus = 'Drift Alert';
  } else if (driftScore >= 0.18) {
    driftStatus = 'Watch';
  }

  return {
    accuracyRate,
    falsePositiveRate,
    falseNegativeRate,
    driftScore,
    driftStatus,
  };
}

export type WorkspaceMode = 'demo' | 'live';

export function getDefaultRouteForRole(role: 'admin' | 'moderator' | 'user'): string {
  if (role === 'admin') return 'admin-dashboard';
  if (role === 'moderator') return 'moderator-dashboard';
  return 'user-dashboard';
}

const MODERATOR_LIVE_ROUTES = new Set([
  'landing',
  'inbox',
  'submit',
  'cases',
  'moderator-dashboard',
  'user-dashboard',
  'appeals',
  'analytics',
  'auth',
  'settings',
]);

const USER_LIVE_ROUTES = new Set([
  'landing',
  'user-dashboard',
  'submit',
  'appeals',
  'auth',
  'settings',
]);

export function canAccessRoute(
  role: 'admin' | 'moderator' | 'user',
  route: string,
  workspaceMode: WorkspaceMode,
  isAuthenticated: boolean,
): boolean {
  if (route === 'landing') return true;
  if (workspaceMode === 'demo') return true;
  if (!isAuthenticated) return route === 'auth';
  if (role === 'admin') return true;
  if (role === 'moderator') return MODERATOR_LIVE_ROUTES.has(route);
  return USER_LIVE_ROUTES.has(route);
}

export function sanitizeExternalUrl(rawUrl?: string | null): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}


