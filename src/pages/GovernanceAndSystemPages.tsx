import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, KeyRound, PauseCircle, PlayCircle, ShieldCheck } from 'lucide-react';
import { useModeration } from '../context/ModerationContext';
import { LANGUAGE_LABELS, TRANSLATIONS } from '../i18n/translations';
import type { LanguageCode } from '../types/moderation';

export function ReportsAndAppealsPage() {
  const { appeals, cases, userRole, workspaceMode, enterDemoMode, submitReportOrAppeal, resolveAppeal } =
    useModeration();
  const [type, setType] = useState<'report' | 'appeal'>('report');
  const [caseId, setCaseId] = useState(cases[0]?.id ?? '');
  const [reason, setReason] = useState('');
  const [noteMap, setNoteMap] = useState<Record<string, string>>({});
  const canResolve = userRole === 'admin' || userRole === 'moderator';

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (reason.trim().length < 5) return;
    await submitReportOrAppeal(type, caseId, reason.trim());
    setReason('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950 font-display">
          Reports & Appeals Governance
        </h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Community abuse intake and human review queue for contested moderation actions.
        </p>
      </div>

      <form
        onSubmit={handleCreate}
        className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
      >
        <div className="md:col-span-2">
          <label htmlFor="ra-type" className="block text-xs text-slate-500 mb-1">
            Type
          </label>
          <select
            id="ra-type"
            value={type}
            onChange={(e) => setType(e.target.value as 'report' | 'appeal')}
            className="w-full text-sm px-3 py-2 border border-slate-200 rounded-lg bg-white"
          >
            <option value="report">User Report</option>
            <option value="appeal">Decision Appeal</option>
          </select>
        </div>
        <div className="md:col-span-3">
          <label htmlFor="ra-case" className="block text-xs text-slate-500 mb-1">
            Target Case
          </label>
          <select
            id="ra-case"
            value={caseId}
            onChange={(e) => setCaseId(e.target.value)}
            className="w-full text-sm px-3 py-2 border border-slate-200 rounded-lg bg-white"
          >
            {cases.map((c) => (
              <option key={c.id} value={c.id}>
                {c.id} ({c.platform})
              </option>
            ))}
          </select>
        </div>
        <div className="md:col-span-5">
          <label htmlFor="ra-reason" className="block text-xs text-slate-500 mb-1">
            Reason / Context
          </label>
          <input
            id="ra-reason"
            type="text"
            required
            minLength={5}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Describe policy concern or appeal rationale..."
            className="w-full text-sm px-3 py-2 border border-slate-200 rounded-lg"
          />
        </div>
        <div className="md:col-span-2">
          <button
            type="submit"
            className="w-full py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800"
          >
            Submit
          </button>
        </div>
      </form>

      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
        {appeals.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <p className="text-sm font-medium text-slate-900">
              No live reports or appeals recorded yet
            </p>
            <p className="text-xs text-slate-500">
              Submit a report above or explore sample community appeals in demo mode.
            </p>
            {workspaceMode === 'live' && (
              <button
                type="button"
                onClick={() => enterDemoMode('appeals')}
                className="inline-flex items-center px-3 py-1.5 text-xs font-medium text-blue-700 hover:underline"
              >
                View Sample Appeals in Demo
              </button>
            )}
          </div>
        ) : (
          appeals.map((item) => (
            <div key={item.id} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-xs text-slate-500 flex items-center gap-2">
                  <span className="uppercase font-semibold text-slate-900">{item.type}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{item.caseId}</span>
                  <span aria-hidden="true">·</span>
                  <span>by {item.submittedByName}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-blue-700 uppercase">{item.status}</span>
                </div>
                <p className="text-sm text-slate-800">{item.reason}</p>
                {item.resolutionNote && (
                  <p className="text-xs text-slate-500">Resolution: {item.resolutionNote}</p>
                )}
              </div>

              {canResolve && item.status !== 'upheld' && item.status !== 'overturned' && (
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                <input
                  type="text"
                  aria-label={`Resolution note for ${item.id}`}
                  value={noteMap[item.id] ?? ''}
                  onChange={(e) => setNoteMap((prev) => ({ ...prev, [item.id]: e.target.value }))}
                  placeholder="Resolution note..."
                  className="text-xs px-2.5 py-1.5 border border-slate-200 rounded-lg"
                />
                <button
                  type="button"
                  onClick={() =>
                    resolveAppeal(item.id, 'upheld', noteMap[item.id] || 'Policy violation upheld')
                  }
                  className="px-3 py-1.5 text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-lg"
                >
                  Uphold
                </button>
                <button
                  type="button"
                  onClick={() =>
                    resolveAppeal(
                      item.id,
                      'overturned',
                      noteMap[item.id] || 'Context verified; reinstated',
                    )
                  }
                  className="px-3 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg"
                >
                  Overturn
                </button>
              </div>
            )}
          </div>
          ))
        )}
      </div>
    </div>
  );
}

export function AnalyticsAndReportsPage() {
  const { cases, moderators } = useModeration();

  const languageStats = useMemo(() => {
    const counts: Record<string, number> = { English: 0, Hindi: 0, Marathi: 0 };
    for (const c of cases) {
      if (c.language === 'hi') counts.Hindi += 1;
      else if (c.language === 'mr') counts.Marathi += 1;
      else counts.English += 1;
    }
    return Object.entries(counts).map(([language, count]) => ({ language, count }));
  }, [cases]);

  const exportCsvReport = () => {
    const headers = ['id', 'platform', 'language', 'category', 'riskScore', 'riskLevel', 'status'];
    const rows = cases.map((c) =>
      [c.id, c.platform, c.language, `"${c.detectedCategory}"`, c.riskScore, c.riskLevel, c.status].join(','),
    );
    const blob = new Blob([[headers.join(','), ...rows].join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'veriguard-moderation-report.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950 font-display">
            Analytics & Compliance Reports
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Multilingual coverage, moderator throughput metrics, and exportable audit datasets.
          </p>
        </div>
        <button
          type="button"
          onClick={exportCsvReport}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800"
        >
          <Download className="w-3.5 h-3.5" />
          Download CSV Report
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">
            Multilingual Moderation Volume (EN / HI / MR)
          </h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={languageStats}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="language" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="count" name="Cases" fill="#1d4ed8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">Moderator Performance Analytics</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500">
                  <th className="py-2 font-medium">Moderator</th>
                  <th className="py-2 font-medium">Lang</th>
                  <th className="py-2 font-medium text-right">Reviewed</th>
                  <th className="py-2 font-medium text-right">Accuracy</th>
                  <th className="py-2 font-medium text-right">Avg SLA</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums text-xs">
                {moderators.map((m) => (
                  <tr key={m.uid}>
                    <td className="py-2.5 font-sans font-medium text-slate-900">{m.displayName}</td>
                    <td className="py-2.5 uppercase">{m.language}</td>
                    <td className="py-2.5 text-right">{m.casesReviewed}</td>
                    <td className="py-2.5 text-right text-emerald-700">{m.accuracyScore}%</td>
                    <td className="py-2.5 text-right">{m.avgResponseMinutes}m</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}

export function IntegrationsPage() {
  const { platforms, serverCapabilities, syncHistory, togglePlatformSyncStatus } = useModeration();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950 font-display">
          Connected Accounts & Official API Settings
        </h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Manage OAuth scopes, verify server-side credential configuration, and inspect platform
          synchronization logs.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
              <th className="py-3 px-4 font-medium">Platform & Account</th>
              <th className="py-3 px-4 font-medium">Required Scopes & Env Vars</th>
              <th className="py-3 px-4 font-medium">Credential Status</th>
              <th className="py-3 px-4 font-medium text-right">Control</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {platforms.map((p) => {
              const cap = serverCapabilities.find((c) => c.platform === p.platform);
              const isConfigured = cap
                ? cap.credentialsConfigured
                : p.oauthStatus === 'native_active';
              const isPaused = p.oauthStatus === 'paused';

              return (
                <tr key={p.id} className="hover:bg-slate-50">
                  <td className="py-3 px-4">
                    <div className="font-semibold text-slate-900">{p.platform}</div>
                    <div className="text-xs text-slate-500">{p.accountHandle}</div>
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600 space-y-1">
                    <div>Scopes: {p.requiredScopes.join(', ')}</div>
                    <div className="font-mono text-slate-500">
                      Env: {p.requiredEnvVars.length > 0 ? p.requiredEnvVars.join(', ') : 'None (Native)'}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-xs">
                    {isPaused ? (
                      <span className="text-slate-600 font-medium">Paused</span>
                    ) : isConfigured ? (
                      <span className="text-emerald-700 font-semibold">Credentials Active</span>
                    ) : (
                      <span className="text-amber-700 font-medium">
                        Awaiting Server OAuth Keys (.env)
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-right">
                    {p.platform !== 'Website' && (
                      <button
                        type="button"
                        onClick={() => togglePlatformSyncStatus(p.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-200 rounded-lg hover:bg-slate-100"
                      >
                        {isPaused ? (
                          <>
                            <PlayCircle className="w-3.5 h-3.5 text-emerald-700" />
                            Resume
                          </>
                        ) : (
                          <>
                            <PauseCircle className="w-3.5 h-3.5 text-slate-600" />
                            Pause Sync
                          </>
                        )}
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <h2 className="text-sm font-semibold text-slate-900">Recent Synchronization History</h2>
        <div className="divide-y divide-slate-100 text-xs">
          {syncHistory.map((s) => (
            <div key={s.id} className="py-2.5 flex items-center justify-between">
              <div>
                <span className="font-semibold text-slate-900">{s.platform}</span>
                <span className="text-slate-500 ml-2">
                  Fetched {s.itemsFetched} · Flagged {s.flaggedCount}
                </span>
              </div>
              <div className="font-mono text-slate-600">
                {s.status} · {s.durationMs}ms
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function ModelMonitoringPage() {
  const { driftMetrics, feedback } = useModeration();

  const trendData = [
    { day: 'Mon', drift: 0.04, accuracy: 96.2 },
    { day: 'Tue', drift: 0.06, accuracy: 95.8 },
    { day: 'Wed', drift: 0.09, accuracy: 94.9 },
    { day: 'Thu', drift: 0.11, accuracy: 94.1 },
    { day: 'Today', drift: driftMetrics.driftScore, accuracy: driftMetrics.accuracyRate },
  ];

  const exportTrainingBatch = () => {
    const jsonl = feedback.map((f) => JSON.stringify(f)).join('\n');
    const blob = new Blob([jsonl], { type: 'application/jsonl' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'retraining-feedback.jsonl';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950 font-display">
            AI Model Drift & Retraining Telemetry
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Track human moderator agreement rates, false-positive shifts, and export feedback
            batches for HuggingFace / Gemini calibration.
          </p>
        </div>
        <button
          type="button"
          onClick={exportTrainingBatch}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg"
        >
          <Download className="w-3.5 h-3.5" />
          Export Retraining JSONL
        </button>
      </div>

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Drift Status</p>
          <p
            className={`text-xl font-bold mt-1 ${
              driftMetrics.driftStatus === 'Drift Alert'
                ? 'text-red-700'
                : driftMetrics.driftStatus === 'Watch'
                  ? 'text-amber-700'
                  : 'text-emerald-700'
            }`}
          >
            {driftMetrics.driftStatus}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Human Agreement Rate</p>
          <p className="text-xl font-bold font-mono tabular-nums mt-1">
            {driftMetrics.accuracyRate}%
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">False Positive Rate</p>
          <p className="text-xl font-bold font-mono tabular-nums mt-1 text-amber-700">
            {driftMetrics.falsePositiveRate}%
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Drift Index</p>
          <p className="text-xl font-bold font-mono tabular-nums mt-1">{driftMetrics.driftScore}</p>
        </div>
      </section>

      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <h2 className="text-sm font-semibold text-slate-900">5-Day Agreement & Drift Trend</h2>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={trendData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="day" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip />
              <Line type="monotone" dataKey="accuracy" name="Accuracy %" stroke="#15803d" strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <h2 className="text-sm font-semibold text-slate-900">
          Human-in-the-Loop Feedback Log ({feedback.length})
        </h2>
        <div className="divide-y divide-slate-100 text-xs">
          {feedback.map((f) => (
            <div key={f.id} className="py-2.5 flex items-center justify-between gap-4">
              <div>
                <span className="font-mono font-semibold text-slate-900">{f.caseId}</span>
                <span className="text-slate-500 ml-2">AI Predicted: {f.aiPredictedLevel}</span>
                {f.notes && <p className="text-slate-600 mt-0.5">{f.notes}</p>}
              </div>
              <span
                className={`font-semibold uppercase ${
                  f.verdict === 'accurate' ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {f.verdict.replace('_', ' ')}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function AuthPage() {
  const {
    user,
    userRole,
    actualRole,
    workspaceMode,
    enterDemoMode,
    enterLiveMode,
    displayName,
    signInWithGoogle,
    signOutUser,
    setPreviewRole,
  } = useModeration();
  const [authMsg, setAuthMsg] = useState<string | null>(null);

  const handleLogin = async () => {
    setAuthMsg(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthMsg(err instanceof Error ? err.message : 'Google Sign-In failed');
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950 font-display">
          Account Authentication & Role-Based Access
        </h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Sign in with verified Google OAuth to access the live website workspace with strict
          role-based permissions, or try the interactive demo first.
        </p>
      </div>

      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        {user ? (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-emerald-700 text-sm font-semibold">
                <ShieldCheck className="w-4 h-4" />
                Signed in as {displayName}
              </div>
              <p className="text-xs text-slate-600">
                Account Role:{' '}
                <span className="uppercase font-mono font-semibold">{actualRole}</span> · Mode:{' '}
                <span className="uppercase font-mono font-semibold">{workspaceMode}</span>
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {workspaceMode === 'demo' ? (
                <button
                  type="button"
                  onClick={() => enterLiveMode()}
                  className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800"
                >
                  Open Real Website
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => enterDemoMode('inbox')}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200"
                >
                  Try Interactive Demo
                </button>
              )}
              <button
                type="button"
                onClick={() => signOutUser()}
                className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                Sign Out
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-slate-700">
              Signing in with Google routes you straight to your authorized live workspace (new
              accounts receive Standard User access; verified project admins receive Admin access).
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleLogin}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800"
              >
                <KeyRound className="w-4 h-4" />
                Continue with Google Sign-In
              </button>
              <button
                type="button"
                onClick={() => enterDemoMode('inbox')}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                Explore Interactive Demo Instead
              </button>
            </div>
            {authMsg && <p className="text-xs text-red-700">{authMsg}</p>}
          </div>
        )}
      </section>

      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
        <h2 className="text-base font-semibold text-slate-950">Role-Based Access Matrix</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
            <p className="font-semibold text-slate-900">Admin</p>
            <p className="text-slate-600">
              Full platform integrations, RBAC management, drift threshold controls, and audit log
              visibility.
            </p>
            {workspaceMode === 'demo' && (
              <button
                type="button"
                onClick={() => setPreviewRole('admin')}
                className="text-blue-700 font-medium hover:underline pt-1"
              >
                {userRole === 'admin' ? 'Active Demo Preview' : 'Switch Preview to Admin'}
              </button>
            )}
          </div>
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
            <p className="font-semibold text-slate-900">Moderator</p>
            <p className="text-slate-600">
              Triage assigned cases, execute approve/reject/escalate decisions, resolve appeals,
              submit model feedback.
            </p>
            {workspaceMode === 'demo' && (
              <button
                type="button"
                onClick={() => setPreviewRole('moderator')}
                className="text-blue-700 font-medium hover:underline pt-1"
              >
                {userRole === 'moderator' ? 'Active Demo Preview' : 'Switch Preview to Moderator'}
              </button>
            )}
          </div>
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
            <p className="font-semibold text-slate-900">Standard User</p>
            <p className="text-slate-600">
              Submit content, view own moderation explanations, file abuse reports, and appeal
              decisions.
            </p>
            {workspaceMode === 'demo' && (
              <button
                type="button"
                onClick={() => setPreviewRole('user')}
                className="text-blue-700 font-medium hover:underline pt-1"
              >
                {userRole === 'user' ? 'Active Demo Preview' : 'Switch Preview to User'}
              </button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

export function SettingsPage() {
  const {
    displayName,
    uiLanguage,
    riskThresholds,
    setRiskThresholds,
    updateProfilePreferences,
  } = useModeration();
  const t = TRANSLATIONS[uiLanguage];

  const [nameInput, setNameInput] = useState(displayName);
  const [langInput, setLangInput] = useState<LanguageCode>(uiLanguage);
  const [lowMax, setLowMax] = useState(riskThresholds.lowMax);
  const [mediumMax, setMediumMax] = useState(riskThresholds.mediumMax);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateProfilePreferences(nameInput, langInput);
    setRiskThresholds({ lowMax, mediumMax });
    setSavedMsg('Workspace preferences and risk thresholds updated.');
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950 font-display">
          {t.pageTitles.settings}
        </h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Configure UI language (English, Hindi, Marathi), profile display name, and risk score
          cutoffs.
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
      >
        <div>
          <label htmlFor="pref-name" className="block text-xs text-slate-500 mb-1">
            Display Name
          </label>
          <input
            id="pref-name"
            type="text"
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            required
            className="w-full text-sm px-3 py-2 border border-slate-200 rounded-lg"
          />
        </div>

        <div>
          <label htmlFor="pref-lang" className="block text-xs text-slate-500 mb-1">
            Interface & AI Explanation Language
          </label>
          <select
            id="pref-lang"
            value={langInput}
            onChange={(e) => setLangInput(e.target.value as LanguageCode)}
            className="w-full text-sm px-3 py-2 border border-slate-200 rounded-lg bg-white"
          >
            {(['en', 'hi', 'mr'] as LanguageCode[]).map((code) => (
              <option key={code} value={code}>
                {LANGUAGE_LABELS[code]}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-4 pt-2 border-t border-slate-100">
          <div>
            <label htmlFor="thresh-low" className="block text-xs text-slate-500 mb-1">
              Low Risk Max Score (0 - {lowMax})
            </label>
            <input
              id="thresh-low"
              type="number"
              min={10}
              max={60}
              value={lowMax}
              onChange={(e) => setLowMax(Number(e.target.value))}
              className="w-full text-sm px-3 py-2 border border-slate-200 rounded-lg font-mono"
            />
          </div>
          <div>
            <label htmlFor="thresh-med" className="block text-xs text-slate-500 mb-1">
              Medium Risk Max Score ({lowMax + 1} - {mediumMax})
            </label>
            <input
              id="thresh-med"
              type="number"
              min={lowMax + 5}
              max={95}
              value={mediumMax}
              onChange={(e) => setMediumMax(Number(e.target.value))}
              className="w-full text-sm px-3 py-2 border border-slate-200 rounded-lg font-mono"
            />
          </div>
        </div>

        {savedMsg && <p className="text-xs text-emerald-700 font-medium">{savedMsg}</p>}

        <button
          type="submit"
          className="px-5 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800"
        >
          Save Preferences
        </button>
      </form>
    </div>
  );
}
