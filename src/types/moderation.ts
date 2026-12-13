export type LanguageCode = 'en' | 'hi' | 'mr';

export type UserRole = 'admin' | 'moderator' | 'user';

export type PlatformName =
  | 'Website'
  | 'Instagram'
  | 'Facebook'
  | 'YouTube'
  | 'TikTok'
  | 'X'
  | 'Reddit'
  | 'Discord';

export type ContentType = 'text' | 'image' | 'video' | 'comment';

export type RiskLevel = 'Low' | 'Medium' | 'High';

export type ModerationStatus =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'escalated'
  | 'appealed';

export interface ModerationCase {
  id: string;
  platform: PlatformName;
  contentType: ContentType;
  textContent: string;
  ocrText?: string;
  mediaPreviewUrl?: string;
  authorHandle: string;
  originalUrl: string;
  language: LanguageCode;
  detectedCategory: string;
  riskScore: number;
  riskLevel: RiskLevel;
  explanation: string;
  signals: string[];
  piiDetected: string[];
  misinformationVerdict: string;
  deepfakeProbability: number;
  duplicateGroupId?: string;
  status: ModerationStatus;
  assignedModeratorId?: string;
  assignedModeratorName?: string;
  submittedByUid: string;
  platformActionSupported: boolean;
  platformActionTaken?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ModeratorProfile {
  uid: string;
  displayName: string;
  role: UserRole;
  language: LanguageCode;
  specialties: string[];
  activeWorkload: number;
  accuracyScore: number;
  avgResponseMinutes: number;
  casesReviewed: number;
}

export interface PlatformIntegrationSpec {
  id: string;
  platform: PlatformName;
  accountHandle: string;
  oauthStatus:
    | 'native_active'
    | 'awaiting_oauth_credentials'
    | 'configured_sandbox'
    | 'paused';
  apiName: string;
  apiTier: string;
  requiredScopes: string[];
  requiredEnvVars: string[];
  automatedActionsSupported: boolean;
  supportedActions: string[];
  manualFallbackReason: string;
  rateLimitRemaining: number;
  rateLimitMax: number;
  lastSyncedAt: string;
  syncCount24h: number;
}

export interface ReportAppealItem {
  id: string;
  type: 'report' | 'appeal';
  caseId: string;
  submittedByUid: string;
  submittedByName: string;
  reason: string;
  status: 'open' | 'under_review' | 'upheld' | 'overturned';
  resolutionNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ModelFeedbackItem {
  id: string;
  caseId: string;
  reviewerUid: string;
  aiPredictedLevel: RiskLevel;
  verdict: 'accurate' | 'false_positive' | 'false_negative';
  notes?: string;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  actorUid: string;
  actorName: string;
  action: string;
  targetId: string;
  details: string;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  targetUid: string;
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'critical';
  read: boolean;
  createdAt: string;
}

export interface SyncHistoryEntry {
  id: string;
  platform: PlatformName;
  itemsFetched: number;
  flaggedCount: number;
  durationMs: number;
  status: 'completed' | 'rate_limited' | 'credentials_required';
  timestamp: string;
}

export interface AIAnalysisResult {
  language: LanguageCode;
  detectedCategory: string;
  riskScore: number;
  riskLevel: RiskLevel;
  explanation: string;
  signals: string[];
  ocrText: string;
  piiDetected: string[];
  misinformationVerdict: string;
  deepfakeProbability: number;
  recommendedAction: 'approve' | 'review' | 'reject_or_escalate';
}
