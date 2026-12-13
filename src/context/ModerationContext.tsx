import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import {
  INITIAL_APPEALS,
  INITIAL_AUDIT_LOGS,
  INITIAL_CASES,
  INITIAL_FEEDBACK,
  INITIAL_MODERATORS,
  INITIAL_NOTIFICATIONS,
  INITIAL_PLATFORMS,
  INITIAL_SYNC_HISTORY,
} from '../data/seedData';
import {
  canAccessRoute,
  classifyRiskLevel,
  computeModelDriftMetrics,
  computeRepeatOffenderScores,
  findCoordinatedSpamClusters,
  getDefaultRouteForRole,
  sanitizeExternalUrl,
  smartAssignModerator,
  type RiskThresholds,
  type WorkspaceMode,
} from '../utils/moderationLogic';
import type {
  AIAnalysisResult,
  AuditLogEntry,
  ContentType,
  LanguageCode,
  ModerationCase,
  ModerationStatus,
  ModelFeedbackItem,
  ModeratorProfile,
  NotificationItem,
  PlatformIntegrationSpec,
  PlatformName,
  ReportAppealItem,
  SyncHistoryEntry,
  UserRole,
} from '../types/moderation';

export type PageRoute =
  | 'landing'
  | 'auth'
  | 'user-dashboard'
  | 'admin-dashboard'
  | 'moderator-dashboard'
  | 'submit'
  | 'platforms'
  | 'inbox'
  | 'cases'
  | 'appeals'
  | 'analytics'
  | 'integrations'
  | 'monitoring'
  | 'settings';

interface SubmitContentInput {
  platform: PlatformName;
  contentType: ContentType;
  textContent: string;
  authorHandle: string;
  originalUrl?: string;
  imageBase64?: string;
  imageMimeType?: string;
  sampleAssetPath?: string;
  videoFrames?: Array<{ base64: string; mimeType: string; timestampSec: number }>;
}

interface ModerationContextValue {
  route: PageRoute;
  setRoute: (r: PageRoute) => void;
  workspaceMode: WorkspaceMode;
  enterDemoMode: (targetRoute?: PageRoute) => void;
  enterLiveMode: (targetRoute?: PageRoute) => void;
  user: User | null;
  authReady: boolean;
  userRole: UserRole;
  actualRole: UserRole;
  setPreviewRole: (role: UserRole) => void;
  displayName: string;
  uiLanguage: LanguageCode;
  setUiLanguage: (lang: LanguageCode) => void;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  cases: ModerationCase[];
  moderators: ModeratorProfile[];
  platforms: PlatformIntegrationSpec[];
  appeals: ReportAppealItem[];
  feedback: ModelFeedbackItem[];
  auditLogs: AuditLogEntry[];
  notifications: NotificationItem[];
  syncHistory: SyncHistoryEntry[];
  riskThresholds: RiskThresholds;
  setRiskThresholds: (t: RiskThresholds) => void;
  selectedCaseId: string | null;
  setSelectedCaseId: (id: string | null) => void;
  spamClusters: Record<string, string[]>;
  repeatOffenders: ReturnType<typeof computeRepeatOffenderScores>;
  driftMetrics: ReturnType<typeof computeModelDriftMetrics>;
  serverCapabilities: Array<{
    platform: PlatformName;
    credentialsConfigured: boolean;
    automatedActionsSupported: boolean;
    oauthFlow: string;
    envVars: string[];
  }>;
  aiError: string | null;
  clearAiError: () => void;
  submitContentForModeration: (input: SubmitContentInput) => Promise<ModerationCase>;
  decideCase: (
    caseId: string,
    decision: ModerationStatus,
    platformActionTaken?: string,
  ) => Promise<void>;
  assignCaseModerator: (caseId: string, moderatorUid?: string) => Promise<void>;
  submitReportOrAppeal: (
    type: 'report' | 'appeal',
    caseId: string,
    reason: string,
  ) => Promise<void>;
  resolveAppeal: (
    recordId: string,
    resolution: 'upheld' | 'overturned',
    note: string,
  ) => Promise<void>;
  submitModelFeedback: (
    caseId: string,
    verdict: 'accurate' | 'false_positive' | 'false_negative',
    notes: string,
  ) => Promise<void>;
  ingestPlatformWebhookTest: (payload: {
    platform: PlatformName;
    authorHandle: string;
    contentType: ContentType;
    text: string;
    originalUrl: string;
  }) => Promise<ModerationCase>;
  togglePlatformSyncStatus: (platformId: string) => void;
  markNotificationRead: (notifId: string) => void;
  updateProfilePreferences: (name: string, language: LanguageCode) => Promise<void>;
}

const ModerationContext = createContext<ModerationContextValue | null>(null);

const BOOTSTRAP_ADMIN_EMAIL = 'semester53rd@gmail.com';

export function ModerationProvider({ children }: { children: React.ReactNode }) {
  const [route, setRoute] = useState<PageRoute>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') return 'inbox';
    }
    return 'landing';
  });

  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>('demo');
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [actualRole, setActualRole] = useState<UserRole>('user');
  const [previewRole, setPreviewRole] = useState<UserRole>('admin');
  const [displayName, setDisplayName] = useState('Operations Lead');
  const [uiLanguage, setUiLanguage] = useState<LanguageCode>('en');

  const [demoCases, setDemoCases] = useState<ModerationCase[]>(INITIAL_CASES);
  const [liveCases, setLiveCases] = useState<ModerationCase[]>([]);
  const [moderators, setModerators] = useState<ModeratorProfile[]>(INITIAL_MODERATORS);
  const [platforms, setPlatforms] = useState<PlatformIntegrationSpec[]>(INITIAL_PLATFORMS);
  const [demoAppeals, setDemoAppeals] = useState<ReportAppealItem[]>(INITIAL_APPEALS);
  const [liveAppeals, setLiveAppeals] = useState<ReportAppealItem[]>([]);
  const [feedback, setFeedback] = useState<ModelFeedbackItem[]>(INITIAL_FEEDBACK);
  const [demoAuditLogs, setDemoAuditLogs] = useState<AuditLogEntry[]>(INITIAL_AUDIT_LOGS);
  const [liveAuditLogs, setLiveAuditLogs] = useState<AuditLogEntry[]>([]);
  const [demoNotifications, setDemoNotifications] = useState<NotificationItem[]>(INITIAL_NOTIFICATIONS);
  const [liveNotifications, setLiveNotifications] = useState<NotificationItem[]>([]);
  const [syncHistory, setSyncHistory] = useState<SyncHistoryEntry[]>(INITIAL_SYNC_HISTORY);
  const [riskThresholds, setRiskThresholds] = useState<RiskThresholds>({
    lowMax: 34,
    mediumMax: 69,
  });
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(INITIAL_CASES[0]?.id ?? null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [serverCapabilities, setServerCapabilities] = useState<
    ModerationContextValue['serverCapabilities']
  >([]);

  const userRole: UserRole = workspaceMode === 'demo' ? previewRole : actualRole;
  const cases = workspaceMode === 'demo' ? demoCases : liveCases;
  const appeals = workspaceMode === 'demo' ? demoAppeals : liveAppeals;
  const auditLogs = workspaceMode === 'demo' ? demoAuditLogs : liveAuditLogs;
  const notifications = workspaceMode === 'demo' ? demoNotifications : liveNotifications;

  const setActiveCases = (updater: React.SetStateAction<ModerationCase[]>) => {
    if (workspaceMode === 'demo') setDemoCases(updater);
    else setLiveCases(updater);
  };

  const setActiveAppeals = (updater: React.SetStateAction<ReportAppealItem[]>) => {
    if (workspaceMode === 'demo') setDemoAppeals(updater);
    else setLiveAppeals(updater);
  };

  const setActiveAuditLogs = (updater: React.SetStateAction<AuditLogEntry[]>) => {
    if (workspaceMode === 'demo') setDemoAuditLogs(updater);
    else setLiveAuditLogs(updater);
  };

  const setActiveNotifications = (updater: React.SetStateAction<NotificationItem[]>) => {
    if (workspaceMode === 'demo') setDemoNotifications(updater);
    else setLiveNotifications(updater);
  };

  // Fetch honest server platform credential readiness
  useEffect(() => {
    fetch('/api/platforms/capabilities')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.platforms) {
          setServerCapabilities(data.platforms);
        }
      })
      .catch(() => {
        // Ignore network interruption on passive metadata fetch
      });
  }, []);

  // Auth listener + Firestore user profile hydration
  useEffect(() => {
    if (!auth || !db) {
      setAuthReady(true);
      return;
    }
    const firestore = db;
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);

      if (!firebaseUser) {
        setActualRole('user');
        setLiveCases([]);
        setLiveAppeals([]);
        setLiveAuditLogs([]);
        setLiveNotifications([]);
        return;
      }

      const isBootstrapAdmin =
        firebaseUser.emailVerified && firebaseUser.email === BOOTSTRAP_ADMIN_EMAIL;
      const derivedName = firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Member';
      setDisplayName(derivedName);

      let resolvedRole: UserRole = isBootstrapAdmin ? 'admin' : 'user';

      try {
        const profileRef = doc(firestore, 'users', firebaseUser.uid);
        const snap = await getDoc(profileRef);

        if (!snap.exists()) {
          resolvedRole = isBootstrapAdmin ? 'admin' : 'user';
          await setDoc(profileRef, {
            uid: firebaseUser.uid,
            displayName: derivedName,
            role: resolvedRole,
            language: uiLanguage,
            specialties: ['General Moderation'],
            activeWorkload: 0,
            accuracyScore: 95,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          await setDoc(doc(firestore, 'users', firebaseUser.uid, 'private', 'info'), {
            uid: firebaseUser.uid,
            email: firebaseUser.email ?? 'member@example.com',
            emailAlertsEnabled: true,
            highRiskAlertsOnly: false,
            updatedAt: serverTimestamp(),
          });
          setActualRole(resolvedRole);
        } else {
          const data = snap.data();
          const roleVal = (data.role as UserRole) || 'user';
          resolvedRole = isBootstrapAdmin ? 'admin' : roleVal;
          setActualRole(resolvedRole);
          if (data.displayName) setDisplayName(String(data.displayName));
          if (data.language === 'en' || data.language === 'hi' || data.language === 'mr') {
            setUiLanguage(data.language);
          }
        }

        // Automatically switch signed-in users into Live Website mode on their authorized dashboard
        setWorkspaceMode('live');
        setRoute((currentRoute) => {
          if (currentRoute === 'auth' || currentRoute === 'landing') {
            return getDefaultRouteForRole(resolvedRole) as PageRoute;
          }
          return canAccessRoute(resolvedRole, currentRoute, 'live', true)
            ? currentRoute
            : (getDefaultRouteForRole(resolvedRole) as PageRoute);
        });

        // Load persisted moderation cases scoped cleanly to resolved role
        const casesQuery =
          resolvedRole === 'admin' || resolvedRole === 'moderator'
            ? query(collection(firestore, 'moderationCases'), orderBy('createdAt', 'desc'), limit(50))
            : query(
                collection(firestore, 'moderationCases'),
                where('submittedByUid', '==', firebaseUser.uid),
                limit(50),
              );

        const caseSnap = await getDocs(casesQuery);
        const loadedCases: ModerationCase[] = caseSnap.docs.map((d) => {
          const raw = d.data();
          return {
            id: d.id,
            platform: raw.platform,
            contentType: raw.contentType,
            textContent: raw.textContent ?? '',
            ocrText: raw.ocrText ?? '',
            authorHandle: raw.authorHandle,
            originalUrl: raw.originalUrl ?? '',
            language: raw.language,
            detectedCategory: raw.detectedCategory,
            riskScore: raw.riskScore,
            riskLevel: raw.riskLevel,
            explanation: raw.explanation,
            signals: Array.isArray(raw.signals) ? raw.signals : [],
            piiDetected: Array.isArray(raw.piiDetected) ? raw.piiDetected : [],
            misinformationVerdict: raw.misinformationVerdict ?? '',
            deepfakeProbability: raw.deepfakeProbability ?? 0,
            duplicateGroupId: raw.duplicateGroupId,
            status: raw.status,
            assignedModeratorId: raw.assignedModeratorId,
            assignedModeratorName: raw.assignedModeratorName,
            submittedByUid: raw.submittedByUid,
            platformActionSupported: Boolean(raw.platformActionSupported),
            platformActionTaken: raw.platformActionTaken,
            createdAt: raw.createdAt?.toDate ? raw.createdAt.toDate().toISOString() : new Date().toISOString(),
            updatedAt: raw.updatedAt?.toDate ? raw.updatedAt.toDate().toISOString() : new Date().toISOString(),
          };
        });
        setLiveCases(loadedCases);
        if (loadedCases[0]) {
          setSelectedCaseId(loadedCases[0].id);
        }

        const appealsQuery =
          resolvedRole === 'admin' || resolvedRole === 'moderator'
            ? query(collection(firestore, 'reportsAppeals'), orderBy('createdAt', 'desc'), limit(50))
            : query(
                collection(firestore, 'reportsAppeals'),
                where('submittedByUid', '==', firebaseUser.uid),
                limit(50),
              );
        const appealSnap = await getDocs(appealsQuery);
        const loadedAppeals: ReportAppealItem[] = appealSnap.docs.map((d) => {
          const raw = d.data();
          return {
            id: d.id,
            type: raw.type,
            caseId: raw.caseId,
            submittedByUid: raw.submittedByUid,
            submittedByName: raw.submittedByName ?? derivedName,
            reason: raw.reason ?? '',
            status: raw.status ?? 'open',
            resolutionNote: raw.resolutionNote,
            createdAt: raw.createdAt?.toDate ? raw.createdAt.toDate().toISOString() : new Date().toISOString(),
            updatedAt: raw.updatedAt?.toDate ? raw.updatedAt.toDate().toISOString() : new Date().toISOString(),
          };
        });
        setLiveAppeals(loadedAppeals);
      } catch (err) {
        // Surface permission errors via structured handler when authenticated
        if (err instanceof Error && err.message.includes('permission')) {
          handleFirestoreError(err, OperationType.GET, `users/${firebaseUser.uid}`);
        }
      }
    });
    return unsubscribe;
  }, []);

  const signInWithGoogle = async () => {
    if (!auth) {
      throw new Error(
        'Firebase authentication is not configured in this environment. Add firebase-applet-config.json or VITE_FIREBASE_* variables.',
      );
    }
    const provider = new GoogleAuthProvider();
    await signInWithPopup(auth, provider);
  };

  const signOutUser = async () => {
    if (auth) {
      await signOut(auth);
    }
    setWorkspaceMode('demo');
    setRoute('landing');
  };

  const setRoleForPreview = (role: UserRole) => {
    if (workspaceMode === 'demo') {
      setPreviewRole(role);
    }
  };

  const enterDemoMode = (targetRoute: PageRoute = 'inbox') => {
    setWorkspaceMode('demo');
    setSelectedCaseId((prev) => prev ?? demoCases[0]?.id ?? null);
    setRoute(targetRoute);
  };

  const enterLiveMode = (targetRoute?: PageRoute) => {
    setWorkspaceMode('live');
    if (!user) {
      setRoute('auth');
      return;
    }
    const preferred = targetRoute ?? (getDefaultRouteForRole(actualRole) as PageRoute);
    const safeRoute = canAccessRoute(actualRole, preferred, 'live', true)
      ? preferred
      : (getDefaultRouteForRole(actualRole) as PageRoute);
    setSelectedCaseId(liveCases[0]?.id ?? null);
    setRoute(safeRoute);
  };

  const clearAiError = () => setAiError(null);

  const spamClusters = useMemo(() => findCoordinatedSpamClusters(cases), [cases]);
  const repeatOffenders = useMemo(() => computeRepeatOffenderScores(cases), [cases]);
  const driftMetrics = useMemo(() => computeModelDriftMetrics(cases, feedback), [cases, feedback]);

  const appendAuditLog = async (action: string, targetId: string, details: string) => {
    const entry: AuditLogEntry = {
      id: `log-${Date.now()}`,
      actorUid: user?.uid ?? 'workspace-operator',
      actorName: displayName,
      action,
      targetId,
      details,
      createdAt: new Date().toISOString(),
    };
    setActiveAuditLogs((prev) => [entry, ...prev]);
    if (workspaceMode === 'live' && user?.emailVerified && db) {
      try {
        await setDoc(doc(db, 'auditLogs', entry.id), {
          id: entry.id,
          actorUid: user.uid,
          actorName: displayName.slice(0, 120),
          action: action.slice(0, 120),
          targetId: targetId.slice(0, 128),
          details: details.slice(0, 1000),
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `auditLogs/${entry.id}`);
      }
    }
  };

  const submitContentForModeration = async (input: SubmitContentInput): Promise<ModerationCase> => {
    setAiError(null);
    const res = await fetch('/api/ai/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: input.textContent,
        platform: input.platform,
        contentType: input.contentType,
        uiLanguage,
        authorHandle: input.authorHandle,
        imageBase64: input.imageBase64,
        imageMimeType: input.imageMimeType,
        sampleAssetPath: input.sampleAssetPath,
        videoFrames: input.videoFrames,
      }),
    });

    if (!res.ok) {
      const errData = (await res.json().catch(() => ({}))) as { error?: string };
      const msg = errData.error || `AI analysis request failed (${res.status})`;
      setAiError(msg);
      throw new Error(msg);
    }

    const analysis = (await res.json()) as AIAnalysisResult;
    const assigned = smartAssignModerator(
      {
        language: analysis.language,
        detectedCategory: analysis.detectedCategory,
        riskLevel: classifyRiskLevel(analysis.riskScore, riskThresholds),
      },
      moderators,
    );

    const platformSpec = platforms.find((p) => p.platform === input.platform);
    const nowIso = new Date().toISOString();
    const caseId = `case-${Date.now()}`;

    const newCase: ModerationCase = {
      id: caseId,
      platform: input.platform,
      contentType: input.contentType,
      textContent: input.textContent.slice(0, 5000),
      ocrText: analysis.ocrText.slice(0, 3000),
      mediaPreviewUrl: input.sampleAssetPath || (input.imageBase64 ? `data:${input.imageMimeType};base64,${input.imageBase64.replace(/^data:[^;]+;base64,/, '')}` : undefined),
      authorHandle: input.authorHandle.trim() || '@community_member',
      originalUrl:
        sanitizeExternalUrl(input.originalUrl) ||
        `https://${input.platform.toLowerCase()}.com/content/${caseId}`,
      language: analysis.language,
      detectedCategory: analysis.detectedCategory,
      riskScore: analysis.riskScore,
      riskLevel: classifyRiskLevel(analysis.riskScore, riskThresholds),
      explanation: analysis.explanation,
      signals: analysis.signals,
      piiDetected: analysis.piiDetected,
      misinformationVerdict: analysis.misinformationVerdict,
      deepfakeProbability: analysis.deepfakeProbability,
      status: 'pending',
      assignedModeratorId: assigned?.uid,
      assignedModeratorName: assigned?.displayName,
      submittedByUid: user?.uid ?? 'demo-system',
      platformActionSupported: platformSpec?.automatedActionsSupported ?? false,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    setActiveCases((prev) => [newCase, ...prev]);
    setSelectedCaseId(caseId);

    if (assigned) {
      setModerators((prev) =>
        prev.map((m) =>
          m.uid === assigned.uid ? { ...m, activeWorkload: m.activeWorkload + 1 } : m,
        ),
      );
    }

    if (newCase.riskLevel === 'High') {
      setActiveNotifications((prev) => [
        {
          id: `notif-${Date.now()}`,
          targetUid: user?.uid ?? 'demo-system',
          title: `High-Risk ${newCase.platform} Content Flagged (${newCase.riskScore}/100)`,
          message: `${newCase.detectedCategory} detected for ${newCase.authorHandle}. Assigned to ${assigned?.displayName ?? 'Queue'}.`,
          severity: 'critical',
          read: false,
          createdAt: nowIso,
        },
        ...prev,
      ]);
    }

    if (workspaceMode === 'live' && user?.emailVerified && db) {
      try {
        await setDoc(doc(db, 'moderationCases', caseId), {
          id: caseId,
          platform: newCase.platform,
          contentType: newCase.contentType,
          textContent: newCase.textContent,
          ocrText: newCase.ocrText ?? '',
          authorHandle: newCase.authorHandle,
          originalUrl: newCase.originalUrl,
          language: newCase.language,
          detectedCategory: newCase.detectedCategory,
          riskScore: newCase.riskScore,
          riskLevel: newCase.riskLevel,
          explanation: newCase.explanation,
          signals: newCase.signals.slice(0, 10),
          piiDetected: newCase.piiDetected.slice(0, 10),
          misinformationVerdict: newCase.misinformationVerdict.slice(0, 300),
          deepfakeProbability: newCase.deepfakeProbability,
          status: newCase.status,
          assignedModeratorId: newCase.assignedModeratorId ?? '',
          assignedModeratorName: newCase.assignedModeratorName ?? '',
          submittedByUid: user.uid,
          platformActionSupported: newCase.platformActionSupported,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `moderationCases/${caseId}`);
      }
    }

    await appendAuditLog(
      'CONTENT_ANALYZED',
      caseId,
      `AI scored ${newCase.riskScore}/100 (${newCase.riskLevel}) on ${newCase.platform}`,
    );

    return newCase;
  };

  const decideCase = async (
    caseId: string,
    decision: ModerationStatus,
    platformActionTaken?: string,
  ) => {
    const nowIso = new Date().toISOString();
    setActiveCases((prev) =>
      prev.map((c) =>
        c.id === caseId
          ? {
              ...c,
              status: decision,
              platformActionTaken: platformActionTaken ?? c.platformActionTaken,
              updatedAt: nowIso,
            }
          : c,
      ),
    );

    if (
      workspaceMode === 'live' &&
      user?.emailVerified &&
      db &&
      (actualRole === 'admin' || actualRole === 'moderator')
    ) {
      try {
        await updateDoc(doc(db, 'moderationCases', caseId), {
          status: decision,
          ...(platformActionTaken ? { platformActionTaken } : {}),
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Case may be a seeded demo item not yet in Firestore
      }
    }

    await appendAuditLog(
      `CASE_${decision.toUpperCase()}`,
      caseId,
      platformActionTaken
        ? `Status set to ${decision}; platform action: ${platformActionTaken}`
        : `Human moderator set status to ${decision}`,
    );
  };

  const assignCaseModerator = async (caseId: string, moderatorUid?: string) => {
    const targetCase = cases.find((c) => c.id === caseId);
    if (!targetCase) return;

    const chosen = moderatorUid
      ? moderators.find((m) => m.uid === moderatorUid) ?? null
      : smartAssignModerator(targetCase, moderators);

    if (!chosen) return;

    setActiveCases((prev) =>
      prev.map((c) =>
        c.id === caseId
          ? {
              ...c,
              assignedModeratorId: chosen.uid,
              assignedModeratorName: chosen.displayName,
              updatedAt: new Date().toISOString(),
            }
          : c,
      ),
    );

    await appendAuditLog(
      'CASE_ASSIGNED',
      caseId,
      `Assigned to ${chosen.displayName} (${chosen.language.toUpperCase()})`,
    );
  };

  const submitReportOrAppeal = async (
    type: 'report' | 'appeal',
    caseId: string,
    reason: string,
  ) => {
    const nowIso = new Date().toISOString();
    const recordId = `${type}-${Date.now()}`;
    const item: ReportAppealItem = {
      id: recordId,
      type,
      caseId,
      submittedByUid: user?.uid ?? 'demo-system',
      submittedByName: displayName,
      reason: reason.slice(0, 1500),
      status: 'open',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    setActiveAppeals((prev) => [item, ...prev]);

    if (type === 'appeal') {
      setActiveCases((prev) =>
        prev.map((c) => (c.id === caseId ? { ...c, status: 'appealed', updatedAt: nowIso } : c)),
      );
    }

    if (workspaceMode === 'live' && user?.emailVerified && db) {
      try {
        await setDoc(doc(db, 'reportsAppeals', recordId), {
          id: recordId,
          type,
          caseId,
          submittedByUid: user.uid,
          submittedByName: displayName.slice(0, 120),
          reason: item.reason,
          status: 'open',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `reportsAppeals/${recordId}`);
      }
    }

    await appendAuditLog(
      type === 'appeal' ? 'APPEAL_SUBMITTED' : 'REPORT_SUBMITTED',
      caseId,
      reason.slice(0, 200),
    );
  };

  const resolveAppeal = async (
    recordId: string,
    resolution: 'upheld' | 'overturned',
    note: string,
  ) => {
    const target = appeals.find((a) => a.id === recordId);
    const nowIso = new Date().toISOString();

    setActiveAppeals((prev) =>
      prev.map((a) =>
        a.id === recordId
          ? { ...a, status: resolution, resolutionNote: note, updatedAt: nowIso }
          : a,
      ),
    );

    if (target && resolution === 'overturned') {
      setActiveCases((prev) =>
        prev.map((c) =>
          c.id === target.caseId ? { ...c, status: 'approved', updatedAt: nowIso } : c,
        ),
      );
    }

    await appendAuditLog(
      `APPEAL_${resolution.toUpperCase()}`,
      target?.caseId ?? recordId,
      note || `Resolution: ${resolution}`,
    );
  };

  const submitModelFeedback = async (
    caseId: string,
    verdict: 'accurate' | 'false_positive' | 'false_negative',
    notes: string,
  ) => {
    const targetCase = cases.find((c) => c.id === caseId);
    if (!targetCase) return;

    const item: ModelFeedbackItem = {
      id: `fb-${Date.now()}`,
      caseId,
      reviewerUid: user?.uid ?? 'demo-system',
      aiPredictedLevel: targetCase.riskLevel,
      verdict,
      notes: notes.slice(0, 1000),
      createdAt: new Date().toISOString(),
    };
    setFeedback((prev) => [item, ...prev]);

    await appendAuditLog(
      'MODEL_FEEDBACK_RECORDED',
      caseId,
      `Marked AI prediction (${targetCase.riskLevel}) as ${verdict}`,
    );
  };

  const ingestPlatformWebhookTest = async (payload: {
    platform: PlatformName;
    authorHandle: string;
    contentType: ContentType;
    text: string;
    originalUrl: string;
  }): Promise<ModerationCase> => {
    const res = await fetch('/api/platforms/webhook-ingest', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, uiLanguage }),
    });
    if (!res.ok) {
      const errData = (await res.json().catch(() => ({}))) as { error?: string };
      const msg = errData.error || 'Webhook ingest failed';
      setAiError(msg);
      throw new Error(msg);
    }

    const data = (await res.json()) as {
      normalizedPayload: {
        platform: PlatformName;
        contentType: ContentType;
        authorHandle: string;
        originalUrl: string;
        textContent: string;
      };
      analysis: AIAnalysisResult;
    };

    const platformSpec = platforms.find((p) => p.platform === payload.platform);
    const assigned = smartAssignModerator(
      {
        language: data.analysis.language,
        detectedCategory: data.analysis.detectedCategory,
        riskLevel: data.analysis.riskLevel,
      },
      moderators,
    );

    const nowIso = new Date().toISOString();
    const caseId = `case-${Date.now()}`;
    const ingested: ModerationCase = {
      id: caseId,
      platform: data.normalizedPayload.platform,
      contentType: data.normalizedPayload.contentType,
      textContent: data.normalizedPayload.textContent,
      ocrText: data.analysis.ocrText,
      authorHandle: data.normalizedPayload.authorHandle,
      originalUrl:
        sanitizeExternalUrl(data.normalizedPayload.originalUrl) ||
        `https://${data.normalizedPayload.platform.toLowerCase()}.com/content/${caseId}`,
      language: data.analysis.language,
      detectedCategory: data.analysis.detectedCategory,
      riskScore: data.analysis.riskScore,
      riskLevel: data.analysis.riskLevel,
      explanation: data.analysis.explanation,
      signals: data.analysis.signals,
      piiDetected: data.analysis.piiDetected,
      misinformationVerdict: data.analysis.misinformationVerdict,
      deepfakeProbability: data.analysis.deepfakeProbability,
      status: 'pending',
      assignedModeratorId: assigned?.uid,
      assignedModeratorName: assigned?.displayName,
      submittedByUid: user?.uid ?? 'demo-system',
      platformActionSupported: platformSpec?.automatedActionsSupported ?? false,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    setActiveCases((prev) => [ingested, ...prev]);
    setSyncHistory((prev) => [
      {
        id: `sync-${Date.now()}`,
        platform: payload.platform,
        itemsFetched: 1,
        flaggedCount: ingested.riskLevel === 'Low' ? 0 : 1,
        durationMs: 420,
        status: 'completed',
        timestamp: nowIso,
      },
      ...prev,
    ]);
    await appendAuditLog(
      'WEBHOOK_INGESTED',
      caseId,
      `Normalized ${payload.platform} payload scored ${ingested.riskScore}/100`,
    );
    return ingested;
  };

  const togglePlatformSyncStatus = (platformId: string) => {
    setPlatforms((prev) =>
      prev.map((p) => {
        if (p.id !== platformId) return p;
        const nextStatus = p.oauthStatus === 'paused' ? 'awaiting_oauth_credentials' : 'paused';
        return { ...p, oauthStatus: nextStatus, lastSyncedAt: new Date().toISOString() };
      }),
    );
  };

  const markNotificationRead = (notifId: string) => {
    setActiveNotifications((prev) => prev.map((n) => (n.id === notifId ? { ...n, read: true } : n)));
  };

  const updateProfilePreferences = async (name: string, language: LanguageCode) => {
    setDisplayName(name.trim() || displayName);
    setUiLanguage(language);
    if (user?.emailVerified && db) {
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          displayName: name.trim().slice(0, 120),
          language,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
      }
    }
  };

  return (
    <ModerationContext.Provider
      value={{
        route,
        setRoute,
        workspaceMode,
        enterDemoMode,
        enterLiveMode,
        user,
        authReady,
        userRole,
        actualRole,
        setPreviewRole: setRoleForPreview,
        displayName,
        uiLanguage,
        setUiLanguage,
        signInWithGoogle,
        signOutUser,
        cases,
        moderators,
        platforms,
        appeals,
        feedback,
        auditLogs,
        notifications,
        syncHistory,
        riskThresholds,
        setRiskThresholds,
        selectedCaseId,
        setSelectedCaseId,
        spamClusters,
        repeatOffenders,
        driftMetrics,
        serverCapabilities,
        aiError,
        clearAiError,
        submitContentForModeration,
        decideCase,
        assignCaseModerator,
        submitReportOrAppeal,
        resolveAppeal,
        submitModelFeedback,
        ingestPlatformWebhookTest,
        togglePlatformSyncStatus,
        markNotificationRead,
        updateProfilePreferences,
      }}
    >
      {children}
    </ModerationContext.Provider>
  );
}

export function useModeration(): ModerationContextValue {
  const ctx = useContext(ModerationContext);
  if (!ctx) throw new Error('useModeration must be used inside ModerationProvider');
  return ctx;
}
