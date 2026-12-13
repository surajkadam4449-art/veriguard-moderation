import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Flag,
  Search,
  ShieldAlert,
  Sparkles,
  UserPlus,
  XCircle,
} from 'lucide-react';
import { useModeration } from '../context/ModerationContext';
import { TRANSLATIONS } from '../i18n/translations';
import { computeSemanticScore, sanitizeExternalUrl } from '../utils/moderationLogic';
import type { ModerationCase, ModerationStatus, PlatformName, RiskLevel } from '../types/moderation';

function riskTextStyle(level: RiskLevel): string {
  if (level === 'High') return 'text-red-700 font-semibold';
  if (level === 'Medium') return 'text-amber-700 font-semibold';
  return 'text-emerald-700 font-semibold';
}

function statusLabel(status: ModerationStatus): { text: string; cls: string } {
  switch (status) {
    case 'approved':
      return { text: 'Approved', cls: 'text-emerald-700 font-medium' };
    case 'rejected':
      return { text: 'Rejected', cls: 'text-red-700 font-medium' };
    case 'escalated':
      return { text: 'Escalated', cls: 'text-amber-700 font-medium' };
    case 'appealed':
      return { text: 'Appealed', cls: 'text-blue-700 font-medium' };
    default:
      return { text: 'Pending Review', cls: 'text-slate-700 font-medium' };
  }
}

export function UnifiedInboxPage() {
  const {
    cases,
    selectedCaseId,
    setSelectedCaseId,
    decideCase,
    repeatOffenders,
    submitReportOrAppeal,
    submitModelFeedback,
    uiLanguage,
  } = useModeration();

  const t = TRANSLATIONS[uiLanguage];
  const [platformFilter, setPlatformFilter] = useState<'All' | PlatformName>('All');
  const [riskFilter, setRiskFilter] = useState<'All' | RiskLevel>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | ModerationStatus>('All');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [dateFilter, setDateFilter] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [aiSearchScores, setAiSearchScores] = useState<Record<string, { score: number; reason: string }> | null>(null);
  const [searchingAi, setSearchingAi] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [feedbackNotice, setFeedbackNotice] = useState<string | null>(null);

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(cases.map((c) => c.detectedCategory)))],
    [cases],
  );

  const filteredCases = useMemo(() => {
    const q = searchQuery.trim();
    const list = cases.filter((c) => {
      if (platformFilter !== 'All' && c.platform !== platformFilter) return false;
      if (riskFilter !== 'All' && c.riskLevel !== riskFilter) return false;
      if (statusFilter !== 'All' && c.status !== statusFilter) return false;
      if (categoryFilter !== 'All' && c.detectedCategory !== categoryFilter) return false;
      if (dateFilter && !c.createdAt.startsWith(dateFilter)) return false;

      if (q) {
        if (aiSearchScores) {
          return Boolean(aiSearchScores[c.id]);
        }
        return computeSemanticScore(q, c) >= 0.35;
      }
      return true;
    });

    if (q && aiSearchScores) {
      return [...list].sort(
        (a, b) => (aiSearchScores[b.id]?.score ?? 0) - (aiSearchScores[a.id]?.score ?? 0),
      );
    }
    return list;
  }, [
    cases,
    platformFilter,
    riskFilter,
    statusFilter,
    categoryFilter,
    dateFilter,
    searchQuery,
    aiSearchScores,
  ]);

  const activeCase: ModerationCase | null =
    filteredCases.find((c) => c.id === selectedCaseId) ?? filteredCases[0] ?? null;

  const runDeepSemanticSearch = async () => {
    if (!searchQuery.trim()) {
      setAiSearchScores(null);
      return;
    }
    setSearchingAi(true);
    setSearchError(null);
    try {
      const res = await fetch('/api/ai/semantic-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: searchQuery.trim(),
          candidates: cases.map((c) => ({
            id: c.id,
            summary: `[${c.platform} | ${c.detectedCategory} | ${c.language}] ${c.textContent} ${c.ocrText ?? ''} ${c.explanation}`,
          })),
        }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(err.error || 'Semantic search failed');
      }
      const data = (await res.json()) as {
        matches: Array<{ id: string; score: number; reason: string }>;
      };
      const map: Record<string, { score: number; reason: string }> = {};
      for (const m of data.matches) {
        if (m.score >= 0.35) {
          map[m.id] = { score: m.score, reason: m.reason };
        }
      }
      setAiSearchScores(map);
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : 'Semantic search failed');
    } finally {
      setSearchingAi(false);
    }
  };

  const activeOffender = activeCase
    ? repeatOffenders[activeCase.authorHandle.toLowerCase()]
    : undefined;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950 font-display">
            {t.pageTitles.inbox}
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">{t.humanAuthorityNotice}</p>
        </div>
        <div className="text-xs font-mono tabular-nums text-slate-600">
          Showing {filteredCases.length} of {cases.length} cases
        </div>
      </div>

      {/* Filter & Semantic Search Bar */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <label htmlFor="semantic-search-input" className="sr-only">
              Semantic Search
            </label>
            <input
              id="semantic-search-input"
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (!e.target.value.trim()) setAiSearchScores(null);
              }}
              placeholder={t.searchPlaceholder}
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
          <button
            type="button"
            onClick={runDeepSemanticSearch}
            disabled={searchingAi || !searchQuery.trim()}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {searchingAi ? 'Ranking...' : 'AI Semantic Search'}
          </button>
          {aiSearchScores && (
            <button
              type="button"
              onClick={() => {
                setAiSearchScores(null);
                setSearchQuery('');
              }}
              className="px-3 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
            >
              Reset Search
            </button>
          )}
        </div>

        {searchError && <p className="text-xs text-red-700">{searchError}</p>}

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div>
            <label htmlFor="filter-platform" className="block text-xs text-slate-500 mb-1">
              Platform
            </label>
            <select
              id="filter-platform"
              value={platformFilter}
              onChange={(e) => setPlatformFilter(e.target.value as 'All' | PlatformName)}
              className="w-full text-sm px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
            >
              {['All', 'Website', 'Instagram', 'Facebook', 'YouTube', 'TikTok', 'X', 'Reddit', 'Discord'].map(
                (p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ),
              )}
            </select>
          </div>

          <div>
            <label htmlFor="filter-risk" className="block text-xs text-slate-500 mb-1">
              Risk Level
            </label>
            <select
              id="filter-risk"
              value={riskFilter}
              onChange={(e) => setRiskFilter(e.target.value as 'All' | RiskLevel)}
              className="w-full text-sm px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
            >
              <option value="All">All Levels</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>

          <div>
            <label htmlFor="filter-status" className="block text-xs text-slate-500 mb-1">
              Status
            </label>
            <select
              id="filter-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'All' | ModerationStatus)}
              className="w-full text-sm px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
            >
              <option value="All">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="escalated">Escalated</option>
              <option value="appealed">Appealed</option>
            </select>
          </div>

          <div>
            <label htmlFor="filter-category" className="block text-xs text-slate-500 mb-1">
              Category
            </label>
            <select
              id="filter-category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full text-sm px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-date" className="block text-xs text-slate-500 mb-1">
              Date
            </label>
            <input
              id="filter-date"
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="w-full text-sm px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
            />
          </div>
        </div>
      </section>

      {/* Split Workspace: Table + Case Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-xl overflow-x-auto">
          {filteredCases.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <p className="text-sm font-medium text-slate-900">No matching moderation cases</p>
              <p className="text-xs text-slate-500">
                Adjust filters or submit new content to run the AI moderation pipeline.
              </p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                  <th className="py-3 px-4 font-medium">Channel & Content</th>
                  <th className="py-3 px-3 font-medium">Category</th>
                  <th className="py-3 px-3 font-medium text-right">Risk</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredCases.map((item) => {
                  const selected = activeCase?.id === item.id;
                  const st = statusLabel(item.status);
                  return (
                    <tr
                      key={item.id}
                      className={`cursor-pointer transition-colors ${
                        selected ? 'bg-blue-50/60' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => setSelectedCaseId(item.id)}
                          className="text-left w-full space-y-1"
                        >
                          <div className="text-xs text-slate-500 flex items-center gap-1.5">
                            <span className="font-semibold text-slate-900">{item.platform}</span>
                            <span aria-hidden="true">·</span>
                            <span>{item.authorHandle}</span>
                            <span aria-hidden="true">·</span>
                            <span className="uppercase font-mono">{item.language}</span>
                          </div>
                          <p className="text-sm text-slate-800 line-clamp-2">
                            {item.textContent || item.ocrText || 'Media asset submission'}
                          </p>
                          {aiSearchScores?.[item.id] && (
                            <p className="text-xs text-blue-700">
                              Match: {aiSearchScores[item.id].reason}
                            </p>
                          )}
                        </button>
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-700 align-top">
                        {item.detectedCategory}
                      </td>
                      <td className="py-3 px-3 text-right align-top font-mono tabular-nums whitespace-nowrap">
                        <span className={riskTextStyle(item.riskLevel)}>
                          {item.riskScore} · {item.riskLevel}
                        </span>
                      </td>
                      <td className={`py-3 px-4 text-xs align-top whitespace-nowrap ${st.cls}`}>{st.text}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Right Split Inspector */}
        <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-5">
          {!activeCase ? (
            <p className="text-sm text-slate-500">Select a case from the inbox to inspect details.</p>
          ) : (
            <>
              <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
                <div className="space-y-1">
                  <div className="text-xs text-slate-500 flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold text-slate-900">{activeCase.platform}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{activeCase.id}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeCase.authorHandle}</span>
                  </div>
                  <h2 className="text-lg font-bold text-slate-950 font-display">
                    {activeCase.detectedCategory}
                  </h2>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <div className={`text-xl font-bold ${riskTextStyle(activeCase.riskLevel)}`}>
                    {activeCase.riskScore}/100
                  </div>
                  <div className="text-xs text-slate-500">{activeCase.riskLevel} Risk</div>
                </div>
              </div>

              {activeOffender?.isRepeatOffender && (
                <div className="px-3.5 py-2.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800 flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>
                    Repeat Offender Alert: {activeOffender.flaggedCount} flagged incidents (
                    {activeOffender.riskMultiplier}x risk multiplier).
                  </span>
                </div>
              )}

              {activeCase.mediaPreviewUrl && (
                <div className="border border-slate-200 rounded-lg overflow-hidden bg-slate-100 max-h-52">
                  <img
                    src={activeCase.mediaPreviewUrl}
                    alt={`Submitted media for ${activeCase.id}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-48 object-contain bg-slate-900/5"
                  />
                </div>
              )}

              <div className="space-y-2">
                <p className="text-xs font-medium text-slate-500">Content & Metadata</p>
                <p className="text-sm text-slate-800 bg-slate-50 border border-slate-200 rounded-lg p-3 leading-relaxed">
                  {activeCase.textContent || 'No text body attached.'}
                </p>
                {activeCase.ocrText && (
                  <p className="text-xs font-mono text-slate-700 bg-amber-50 border border-amber-200 rounded-lg p-2.5">
                    OCR Extracted: {activeCase.ocrText}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-slate-500">{t.explainableAiTitle}</p>
                <p className="text-sm text-slate-700 leading-relaxed">{activeCase.explanation}</p>
                <div className="text-xs text-slate-600 space-y-1 pt-1">
                  <div>
                    <span className="font-medium text-slate-800">Signals:</span>{' '}
                    {activeCase.signals.length > 0 ? activeCase.signals.join(' · ') : 'None'}
                  </div>
                  <div>
                    <span className="font-medium text-slate-800">PII Detected:</span>{' '}
                    {activeCase.piiDetected.length > 0
                      ? activeCase.piiDetected.join(', ')
                      : 'None detected'}
                  </div>
                  <div>
                    <span className="font-medium text-slate-800">Misinformation Check:</span>{' '}
                    {activeCase.misinformationVerdict}
                  </div>
                  <div>
                    <span className="font-medium text-slate-800">Synthetic / Deepfake Prob:</span>{' '}
                    <span className="font-mono tabular-nums">{activeCase.deepfakeProbability}%</span>
                  </div>
                  <div>
                    <span className="font-medium text-slate-800">Assigned Moderator:</span>{' '}
                    {activeCase.assignedModeratorName ?? 'Unassigned'}
                  </div>
                </div>
              </div>

              {/* Official Platform Action Boundary */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-1.5">
                <div className="font-semibold text-slate-900">
                  Platform Execution Capability ({activeCase.platform})
                </div>
                {activeCase.platformActionSupported ? (
                  <p className="text-slate-600">
                    Official API write action supported for owned/authorized accounts. Rejecting can
                    trigger authorized hide/remove execution.
                  </p>
                ) : (
                  <p className="text-amber-800">
                    Direct third-party removal unavailable via {activeCase.platform} API. Use the
                    direct link below for manual moderation on the native platform.
                  </p>
                )}
                {(() => {
                  const safeOriginalUrl = sanitizeExternalUrl(activeCase.originalUrl);
                  if (!safeOriginalUrl) return null;
                  return (
                    <a
                      href={safeOriginalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-blue-700 font-medium hover:underline"
                    >
                      Open Original {activeCase.platform} Content
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  );
                })()}
              </div>

              {/* Human Moderator Final Decision Buttons */}
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => decideCase(activeCase.id, 'approved')}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      decideCase(
                        activeCase.id,
                        'rejected',
                        activeCase.platformActionSupported
                          ? `Executed ${activeCase.platform} hide/remove`
                          : 'Manual platform review logged',
                      )
                    }
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-red-800 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    Reject
                  </button>
                  <button
                    type="button"
                    onClick={() => decideCase(activeCase.id, 'escalated')}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg hover:bg-amber-100"
                  >
                    <AlertCircle className="w-3.5 h-3.5" />
                    Escalate
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-xs">
                  <button
                    type="button"
                    onClick={() =>
                      submitReportOrAppeal('report', activeCase.id, 'Flagged from inbox review')
                    }
                    className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900"
                  >
                    <Flag className="w-3.5 h-3.5" />
                    Create Abuse Report
                  </button>

                  <div className="flex items-center gap-2">
                    <span className="text-slate-500">AI Feedback:</span>
                    <button
                      type="button"
                      onClick={() => {
                        void submitModelFeedback(activeCase.id, 'accurate', 'Verified accurate');
                        setFeedbackNotice('Logged as accurate prediction');
                      }}
                      className="text-emerald-700 hover:underline font-medium"
                    >
                      Accurate
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void submitModelFeedback(
                          activeCase.id,
                          'false_positive',
                          'Flagged benign content',
                        );
                        setFeedbackNotice('Logged as false positive for retraining');
                      }}
                      className="text-amber-700 hover:underline font-medium"
                    >
                      False Positive
                    </button>
                  </div>
                </div>
                {feedbackNotice && <p className="text-xs text-blue-700">{feedbackNotice}</p>}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export function CaseManagementPage() {
  const {
    cases,
    moderators,
    assignCaseModerator,
    spamClusters,
    repeatOffenders,
    setSelectedCaseId,
    setRoute,
  } = useModeration();

  const clusterEntries = Object.entries(spamClusters);
  const offenderList = Object.values(repeatOffenders).filter((o) => o.isRepeatOffender);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950 font-display">
          Case Management & Smart Assignment
        </h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Balance moderator workload by EN/HI/MR language capability, track repeat offenders, and
          quarantine coordinated spam clusters.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Coordinated Spam Clusters */}
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h2 className="text-base font-semibold text-slate-950">
            Coordinated Spam & Duplicate Clusters ({clusterEntries.length})
          </h2>
          {clusterEntries.length === 0 ? (
            <p className="text-sm text-slate-500">No duplicate spam clusters detected.</p>
          ) : (
            <div className="space-y-2.5">
              {clusterEntries.map(([clusterId, memberIds]) => (
                <div
                  key={clusterId}
                  className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-sm flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="font-mono font-semibold text-slate-900">{clusterId}</p>
                    <p className="text-xs text-slate-600">
                      {memberIds.length} near-identical posts across channels ({memberIds.join(', ')})
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCaseId(memberIds[0]);
                      setRoute('inbox');
                    }}
                    className="text-xs font-medium text-blue-700 hover:underline shrink-0"
                  >
                    Inspect Cluster
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Repeat Offenders */}
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h2 className="text-base font-semibold text-slate-950">
            Repeat Offender Detection ({offenderList.length})
          </h2>
          {offenderList.length === 0 ? (
            <p className="text-sm text-slate-500">No repeat offenders currently flagged.</p>
          ) : (
            <div className="space-y-2.5">
              {offenderList.map((offender) => (
                <div
                  key={offender.authorHandle}
                  className="p-3 bg-red-50/50 border border-red-200 rounded-lg text-sm flex items-center justify-between"
                >
                  <div>
                    <p className="font-semibold text-slate-900">{offender.authorHandle}</p>
                    <p className="text-xs text-slate-600">
                      {offender.flaggedCount} violations · {offender.highRiskCount} high-risk
                    </p>
                  </div>
                  <span className="font-mono tabular-nums text-xs font-semibold text-red-700">
                    {offender.riskMultiplier}x multiplier
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Case Assignment Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-950">Active Case Routing Table</h2>
          <span className="text-xs text-slate-500">Matches language & category specialties</span>
        </div>
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
              <th className="py-3 px-4 font-medium">Case</th>
              <th className="py-3 px-4 font-medium">Language</th>
              <th className="py-3 px-4 font-medium">Category</th>
              <th className="py-3 px-4 font-medium">Assigned Moderator</th>
              <th className="py-3 px-4 font-medium text-right">Routing Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {cases.map((c) => (
              <tr key={c.id} className="hover:bg-slate-50">
                <td className="py-3 px-4">
                  <div className="font-mono text-xs text-slate-900">{c.id}</div>
                  <div className="text-xs text-slate-500">
                    {c.platform} · {c.authorHandle}
                  </div>
                </td>
                <td className="py-3 px-4 uppercase font-mono text-xs">{c.language}</td>
                <td className="py-3 px-4 text-xs text-slate-700">{c.detectedCategory}</td>
                <td className="py-3 px-4">
                  <select
                    aria-label={`Assign moderator for ${c.id}`}
                    value={c.assignedModeratorId ?? ''}
                    onChange={(e) => assignCaseModerator(c.id, e.target.value)}
                    className="text-xs px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="">Unassigned</option>
                    {moderators.map((m) => (
                      <option key={m.uid} value={m.uid}>
                        {m.displayName} ({m.language.toUpperCase()} · Load {m.activeWorkload})
                      </option>
                    ))}
                  </select>
                </td>
                <td className="py-3 px-4 text-right">
                  <button
                    type="button"
                    onClick={() => assignCaseModerator(c.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    Smart Assign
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
