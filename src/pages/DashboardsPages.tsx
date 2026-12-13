import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useModeration } from '../context/ModerationContext';
import { TRANSLATIONS } from '../i18n/translations';

export function AdminDashboardPage() {
  const { cases, platforms, moderators, auditLogs, uiLanguage, setRoute, setSelectedCaseId } =
    useModeration();
  const t = TRANSLATIONS[uiLanguage];

  const flaggedCount = cases.filter((c) => c.riskLevel !== 'Low').length;
  const highRiskCount = cases.filter((c) => c.riskLevel === 'High').length;
  const pendingCount = cases.filter((c) => c.status === 'pending').length;

  const platformData = useMemo(() => {
    const counts: Record<string, { platform: string; total: number; flagged: number }> = {};
    for (const p of platforms) {
      counts[p.platform] = { platform: p.platform, total: 0, flagged: 0 };
    }
    for (const c of cases) {
      if (!counts[c.platform]) {
        counts[c.platform] = { platform: c.platform, total: 0, flagged: 0 };
      }
      counts[c.platform].total += 1;
      if (c.riskLevel !== 'Low') counts[c.platform].flagged += 1;
    }
    return Object.values(counts);
  }, [cases, platforms]);

  const categoryData = useMemo(() => {
    const map: Record<string, number> = {};
    for (const c of cases) {
      map[c.detectedCategory] = (map[c.detectedCategory] ?? 0) + 1;
    }
    return Object.entries(map).map(([category, count]) => ({
      category: category.replace(' & ', '/'),
      count,
    }));
  }, [cases]);

  const riskBins = useMemo(() => {
    const bins = [
      { range: '0-34 Low', count: 0 },
      { range: '35-69 Med', count: 0 },
      { range: '70-100 High', count: 0 },
    ];
    for (const c of cases) {
      if (c.riskLevel === 'Low') bins[0].count += 1;
      else if (c.riskLevel === 'Medium') bins[1].count += 1;
      else bins[2].count += 1;
    }
    return bins;
  }, [cases]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950 font-display">
            {t.pageTitles.adminDashboard}
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Centralized oversight across connected channels, AI triage volume, and moderator SLAs.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setRoute('inbox')}
          className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap"
        >
          Open Unified Inbox
        </button>
      </div>

      {/* 4 KPI Summary Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
          <p className="text-xs text-slate-500">{t.totalContent}</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-950">{cases.length}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
          <p className="text-xs text-slate-500">{t.flaggedContent}</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-amber-700">
            {flaggedCount}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
          <p className="text-xs text-slate-500">{t.highRiskCases}</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-red-700">{highRiskCount}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
          <p className="text-xs text-slate-500">{t.pendingCases}</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-blue-700">{pendingCount}</p>
        </div>
      </section>

      {/* Charts Row */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">
            Platform-Wise Content & Violations
          </h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={platformData} margin={{ bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="platform"
                  interval={0}
                  angle={-30}
                  textAnchor="end"
                  height={54}
                  tick={{ fontSize: 10 }}
                />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="total" name="Total" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="flagged" name="Flagged" fill="#1d4ed8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">Category-Wise Violation Breakdown</h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryData} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                <YAxis dataKey="category" type="category" width={140} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" name="Cases" fill="#0f172a" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Risk Distribution + Connected Platforms + Moderator Workload */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">Risk Score Distribution</h2>
          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={riskBins}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="range" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" name="Cases" fill="#b91c1c" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">Moderator Workload & Accuracy</h2>
          <div className="divide-y divide-slate-100">
            {moderators.map((m) => (
              <div key={m.uid} className="py-2.5 flex items-center justify-between text-xs">
                <div>
                  <p className="font-semibold text-slate-900">{m.displayName}</p>
                  <p className="text-slate-500">
                    {m.language.toUpperCase()} · {m.casesReviewed} reviewed
                  </p>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <p className="text-slate-900 font-semibold">{m.accuracyScore}% acc</p>
                  <p className="text-slate-500">{m.activeWorkload} active</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">Recent Moderation Activity</h2>
          <div className="divide-y divide-slate-100 max-h-56 overflow-y-auto">
            {auditLogs.slice(0, 6).map((log) => (
              <div key={log.id} className="py-2.5 text-xs space-y-0.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-900">{log.action}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCaseId(log.targetId);
                      setRoute('inbox');
                    }}
                    className="font-mono text-blue-700 hover:underline"
                  >
                    {log.targetId}
                  </button>
                </div>
                <p className="text-slate-600 line-clamp-2">{log.details}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

export function ModeratorDashboardPage() {
  const { cases, moderators, decideCase, setSelectedCaseId, setRoute } = useModeration();
  const [selectedModId, setSelectedModId] = useState(moderators[0]?.uid ?? 'mod-ananya');

  const assignedCases = cases.filter(
    (c) => c.assignedModeratorId === selectedModId || c.status === 'pending',
  );
  const currentMod = moderators.find((m) => m.uid === selectedModId) ?? moderators[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950 font-display">
            Moderator Workspace
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Prioritized queue for {currentMod?.displayName} ({currentMod?.language.toUpperCase()}).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="mod-select" className="text-xs text-slate-500">
            Active Moderator:
          </label>
          <select
            id="mod-select"
            value={selectedModId}
            onChange={(e) => setSelectedModId(e.target.value)}
            className="text-sm px-3 py-1.5 border border-slate-200 rounded-lg bg-white"
          >
            {moderators.map((m) => (
              <option key={m.uid} value={m.uid}>
                {m.displayName} ({m.language.toUpperCase()})
              </option>
            ))}
          </select>
        </div>
      </div>

      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Assigned & Pending Queue</p>
          <p className="text-2xl font-bold font-mono tabular-nums mt-1">{assignedCases.length}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Historical Accuracy</p>
          <p className="text-2xl font-bold font-mono tabular-nums mt-1 text-emerald-700">
            {currentMod?.accuracyScore ?? 96}%
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Median Response Time</p>
          <p className="text-2xl font-bold font-mono tabular-nums mt-1">
            {currentMod?.avgResponseMinutes ?? 4.0}m
          </p>
        </div>
      </section>

      <section className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
              <th className="py-3 px-4 font-medium">Case & Platform</th>
              <th className="py-3 px-4 font-medium">AI Reason</th>
              <th className="py-3 px-4 font-medium text-right">Risk</th>
              <th className="py-3 px-4 font-medium text-right">Quick Decision</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {assignedCases.map((c) => (
              <tr key={c.id} className="hover:bg-slate-50">
                <td className="py-3 px-4">
                  <div className="font-semibold text-slate-900">
                    {c.platform} · {c.authorHandle}
                  </div>
                  <div className="text-xs text-slate-600 line-clamp-1">{c.textContent}</div>
                </td>
                <td className="py-3 px-4 text-xs text-slate-700 max-w-md">{c.explanation}</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">
                  {c.riskScore} ({c.riskLevel})
                </td>
                <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => decideCase(c.id, 'approved')}
                    className="px-2.5 py-1 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md"
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => decideCase(c.id, 'rejected')}
                    className="px-2.5 py-1 text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-md"
                  >
                    Reject
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCaseId(c.id);
                      setRoute('inbox');
                    }}
                    className="px-2.5 py-1 text-xs font-medium text-blue-700 hover:underline"
                  >
                    Inspect
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}

export function UserDashboardPage() {
  const { cases, user, workspaceMode, enterDemoMode, submitReportOrAppeal, setRoute } =
    useModeration();
  const [appealCaseId, setAppealCaseId] = useState<string | null>(null);
  const [appealReason, setAppealReason] = useState('');
  const [submittedNote, setSubmittedNote] = useState<string | null>(null);

  const myCases =
    workspaceMode === 'live' && user
      ? cases.filter((c) => c.submittedByUid === user.uid)
      : cases;

  const handleSubmitAppeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!appealCaseId || appealReason.trim().length < 5) return;
    await submitReportOrAppeal('appeal', appealCaseId, appealReason.trim());
    setAppealReason('');
    setAppealCaseId(null);
    setSubmittedNote('Your appeal has been logged for human moderator review.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950 font-display">
            User Submissions & Appeals
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Track moderation outcomes for your submitted posts and request human review on flagged
            items.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setRoute('submit')}
          className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800"
        >
          Submit New Content
        </button>
      </div>

      {submittedNote && (
        <div className="px-4 py-3 bg-emerald-50 border border-emerald-200 rounded-lg text-sm text-emerald-800">
          {submittedNote}
        </div>
      )}

      {appealCaseId && (
        <form
          onSubmit={handleSubmitAppeal}
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
        >
          <h2 className="text-sm font-semibold text-slate-900">
            Appeal Moderation Decision ({appealCaseId})
          </h2>
          <label htmlFor="appeal-reason" className="block text-xs text-slate-600">
            Provide context explaining why this content should be reinstated:
          </label>
          <textarea
            id="appeal-reason"
            required
            minLength={5}
            rows={3}
            value={appealReason}
            onChange={(e) => setAppealReason(e.target.value)}
            className="w-full text-sm p-3 border border-slate-200 rounded-lg"
            placeholder="Explain context or policy compliance..."
          />
          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg"
            >
              Submit Appeal
            </button>
            <button
              type="button"
              onClick={() => setAppealCaseId(null)}
              className="px-4 py-2 text-xs font-medium text-slate-600 border border-slate-200 rounded-lg"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {myCases.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
          <p className="text-sm font-semibold text-slate-900">
            No moderation submissions in your live account yet
          </p>
          <p className="text-xs text-slate-600 max-w-md mx-auto">
            Submit text, an OCR image, or a video clip to run live AI moderation, or switch to the
            interactive demo to inspect sample multi-platform cases.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => setRoute('submit')}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800"
            >
              Submit Content Now
            </button>
            <button
              type="button"
              onClick={() => enterDemoMode('inbox')}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200"
            >
              Check Interactive Demo
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {myCases.slice(0, 8).map((c) => (
            <div key={c.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>
                  {c.platform} · <span className="font-mono">{c.id}</span>
                </span>
                <span className="font-semibold text-slate-900 uppercase">{c.status}</span>
              </div>
              <p className="text-sm text-slate-800 line-clamp-2">{c.textContent}</p>
              <p className="text-xs text-slate-600">{c.explanation}</p>
              <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                <span className="font-mono tabular-nums text-slate-600">
                  Risk: {c.riskScore}/100 ({c.riskLevel})
                </span>
                {c.status === 'rejected' && (
                  <button
                    type="button"
                    onClick={() => setAppealCaseId(c.id)}
                    className="text-blue-700 font-medium hover:underline"
                  >
                    Appeal Decision
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
