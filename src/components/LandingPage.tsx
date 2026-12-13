import React from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Languages,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { useModeration } from '../context/ModerationContext';
import { LANGUAGE_LABELS, TRANSLATIONS } from '../i18n/translations';
import type { LanguageCode } from '../types/moderation';

export function LandingPage() {
  const {
    setRoute,
    enterDemoMode,
    enterLiveMode,
    user,
    uiLanguage,
    setUiLanguage,
    platforms,
    cases,
  } = useModeration();
  const t = TRANSLATIONS[uiLanguage];

  const flaggedCount = cases.filter((c) => c.riskLevel !== 'Low').length;
  const highRiskCount = cases.filter((c) => c.riskLevel === 'High').length;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setRoute('landing');
            }}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 font-display"
          >
            {t.brandName}
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a
              href="#capabilities"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              {t.navOverview}
            </a>
            <a
              href="#platforms"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              {t.navPlatforms}
            </a>
            <a
              href="#workflow"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              {t.navWorkflow}
            </a>
            <button
              type="button"
              onClick={() => enterLiveMode()}
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              {user ? 'My Live Workspace' : t.signInGoogle}
            </button>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => enterDemoMode('inbox')}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
            >
              Try Interactive Demo
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="max-w-7xl mx-auto px-6 pt-12 pb-20 space-y-20">
        {/* Hero Split Section */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between space-y-8 py-2">
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <p className="text-xs font-medium tracking-wide text-blue-700">
                  {t.landingTagline}
                </p>
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
                  <Languages className="w-3.5 h-3.5 text-slate-500 ml-1.5" />
                  {(['en', 'hi', 'mr'] as LanguageCode[]).map((lang) => (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => setUiLanguage(lang)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        uiLanguage === lang
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {lang.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>

              <h1
                className="font-display font-bold tracking-tight text-slate-950 text-balance leading-[1.1]"
                style={{ fontSize: 'clamp(2.25rem, 3.8vw, 3.5rem)' }}
              >
                {t.landingHeroTitle}
              </h1>

              <p className="text-base text-slate-600 leading-relaxed max-w-xl">
                {t.landingHeroSubtitle}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => enterLiveMode()}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                {user ? 'Open Real Website' : 'Go to Real Website'}
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => enterDemoMode('inbox')}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                Open Interactive Demo
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full min-h-[300px] bg-slate-200 border border-slate-200 rounded-xl overflow-hidden relative">
              <img
                src="/src/assets/images/hero_trust_safety_1796977165399.jpg"
                alt="Trust and safety moderation operations center"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover lg:h-full"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/85 via-slate-950/45 to-transparent p-6 text-white">
                <p className="text-xs text-slate-200">{t.humanAuthorityNotice}</p>
                <p className="text-sm font-semibold mt-1">
                  Supported Languages: {LANGUAGE_LABELS.en} · {LANGUAGE_LABELS.hi} ·{' '}
                  {LANGUAGE_LABELS.mr}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Full-Width 4-Column KPI Strip */}
        <section
          aria-label="Live Queue Summary"
          className="grid grid-cols-2 lg:grid-cols-4 gap-4 bg-white border border-slate-200 rounded-xl p-6"
        >
          <div className="space-y-1">
            <p className="text-xs text-slate-500">Monitored Channels</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-slate-950">
              {platforms.length}
            </p>
            <p className="text-xs text-slate-600">7 Social APIs · 1 Native App</p>
          </div>
          <div className="space-y-1">
            <p className="text-xs text-slate-500">{t.totalContent}</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-slate-950">
              {cases.length}
            </p>
            <p className="text-xs text-slate-600">Normalized cases in queue</p>
          </div>
          <div className="space-y-1">
            <p className="text-xs text-slate-500">{t.flaggedContent}</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-amber-700">
              {flaggedCount}
            </p>
            <p className="text-xs text-slate-600">Medium & High risk items</p>
          </div>
          <div className="space-y-1">
            <p className="text-xs text-slate-500">{t.highRiskCases}</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-red-700">
              {highRiskCount}
            </p>
            <p className="text-xs text-slate-600">Prioritized for human review</p>
          </div>
        </section>

        {/* 20-Module Capabilities Overview */}
        <section id="capabilities" className="space-y-8">
          <div className="max-w-2xl space-y-2">
            <h2 className="text-2xl font-bold tracking-tight text-slate-950 font-display">
              01. Integrated Trust & Safety Capabilities
            </h2>
            <p className="text-sm text-slate-600">
              Every module routes through a normalized database schema, explainable risk scoring,
              and human-in-the-loop auditability.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
              <h3 className="text-base font-semibold text-slate-900">
                Multimodal & Multilingual AI
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Detects toxicity, hate speech, harassment, misinformation, and privacy leaks across
                English, Hindi, and Marathi text, OCR flyers, and video keyframes.
              </p>
              <div className="text-xs text-slate-500 pt-2 border-t border-slate-100">
                Explainable Low / Medium / High scoring · Deepfake provenance
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
              <h3 className="text-base font-semibold text-slate-900">
                Coordinated Abuse Intelligence
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Automatically clusters duplicate spam campaigns across platforms, tracks repeat
                offender multipliers, and smart-assigns cases by language and workload.
              </p>
              <div className="text-xs text-slate-500 pt-2 border-t border-slate-100">
                Repeat offender tracking · Semantic search · Real-time alerts
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
              <h3 className="text-base font-semibold text-slate-900">
                Governance & Model Drift
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Includes formal user reporting and appeals, false-positive retraining feedback,
                append-only audit logs, and continuous drift telemetry.
              </p>
              <div className="text-xs text-slate-500 pt-2 border-t border-slate-100">
                RBAC (Admin / Moderator / User) · AI Moderation Assistant
              </div>
            </div>
          </div>
        </section>

        {/* 8-Platform Official API Matrix */}
        <section id="platforms" className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl space-y-2">
              <h2 className="text-2xl font-bold tracking-tight text-slate-950 font-display">
                02. Official Multi-Platform Integration Boundaries
              </h2>
              <p className="text-sm text-slate-600">
                VeriGuard respects official OAuth scopes, rate limits, and platform policies—never
                scraping or bypassing restricted APIs.
              </p>
            </div>
            <button
              type="button"
              onClick={() => enterDemoMode('platforms')}
              className="text-sm font-medium text-blue-700 hover:underline whitespace-nowrap shrink-0"
            >
              Open Multi-Platform Hub
            </button>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500 bg-slate-50">
                  <th className="py-3 px-4 font-medium">Platform</th>
                  <th className="py-3 px-4 font-medium">Official API / Auth</th>
                  <th className="py-3 px-4 font-medium">Moderation Execution Mode</th>
                  <th className="py-3 px-4 font-medium text-right">Rate Limit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {platforms.map((plat) => (
                  <tr key={plat.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-medium text-slate-900">{plat.platform}</td>
                    <td className="py-3 px-4 text-slate-600">{plat.apiName}</td>
                    <td className="py-3 px-4">
                      {plat.automatedActionsSupported ? (
                        <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          Authorized API Write (Owned Accounts)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-amber-700 font-medium">
                          <ExternalLink className="w-4 h-4 shrink-0" />
                          Manual Review Link (API Read-Only)
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                      {plat.rateLimitRemaining.toLocaleString()} / {plat.rateLimitMax.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 10-Step Workflow */}
        <section id="workflow" className="space-y-6">
          <div className="max-w-2xl space-y-2">
            <h2 className="text-2xl font-bold tracking-tight text-slate-950 font-display">
              03. Ten-Stage Moderation Pipeline
            </h2>
            <p className="text-sm text-slate-600">
              Every submission or authorized webhook payload follows an auditable path from
              collection to final human decision.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {[
              '01. Collect via API, webhook, or form',
              '02. Normalize to unified case schema',
              '03. Detect EN/HI/MR & scan text/OCR/frames',
              '04. Identify toxicity, PII & misinformation',
              '05. Compute explainable 0-100 risk score',
              '06. Generate clear policy reasoning',
              '07. Create tracked moderation case',
              '08. Smart-assign by language & load',
              '09. Human moderator makes final call',
              '10. Log audit trail & update analytics',
            ].map((step) => (
              <div
                key={step}
                className="bg-white border border-slate-200 rounded-lg p-4 text-sm text-slate-800 font-medium"
              >
                {step}
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-slate-700" />
            <span>
              VeriGuard Moderation Platform · Developed by Suraj
            </span>
          </div>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => enterDemoMode('integrations')}
              className="hover:text-slate-900"
            >
              API Setup & Credentials
            </button>
            <button
              type="button"
              onClick={() => enterDemoMode('appeals')}
              className="hover:text-slate-900"
            >
              Reports & Appeals
            </button>
            <span className="inline-flex items-center gap-1 text-slate-600">
              <Lock className="w-3.5 h-3.5" />
              Role-Based Access Control
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
