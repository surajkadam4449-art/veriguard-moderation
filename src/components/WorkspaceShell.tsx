import React, { useState } from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  Bot,
  FileWarning,
  FolderKanban,
  Globe,
  Inbox,
  KeyRound,
  LayoutDashboard,
  Link2,
  Menu,
  PlusSquare,
  Settings,
  Shield,
  UserCheck,
  X,
} from 'lucide-react';
import { useModeration, type PageRoute } from '../context/ModerationContext';
import { TRANSLATIONS } from '../i18n/translations';
import type { LanguageCode } from '../types/moderation';
import { canAccessRoute } from '../utils/moderationLogic';
import { ChatbotDrawer } from './ChatbotDrawer';

interface NavItem {
  id: PageRoute;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  group: 'Operations' | 'Governance' | 'System';
}

export function WorkspaceShell({ children }: { children: React.ReactNode }) {
  const {
    route,
    setRoute,
    workspaceMode,
    enterDemoMode,
    enterLiveMode,
    uiLanguage,
    setUiLanguage,
    userRole,
    actualRole,
    setPreviewRole,
    user,
    displayName,
    notifications,
    markNotificationRead,
    aiError,
    clearAiError,
  } = useModeration();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const t = TRANSLATIONS[uiLanguage];

  const unreadCount = notifications.filter((n) => !n.read).length;

  const navItems: NavItem[] = [
    { id: 'inbox', label: t.pageTitles.inbox, icon: Inbox, group: 'Operations' },
    { id: 'submit', label: t.pageTitles.submit, icon: PlusSquare, group: 'Operations' },
    { id: 'platforms', label: t.pageTitles.platforms, icon: Globe, group: 'Operations' },
    { id: 'cases', label: t.pageTitles.cases, icon: FolderKanban, group: 'Operations' },
    { id: 'admin-dashboard', label: t.pageTitles.adminDashboard, icon: Shield, group: 'Governance' },
    { id: 'moderator-dashboard', label: t.pageTitles.moderatorDashboard, icon: UserCheck, group: 'Governance' },
    { id: 'user-dashboard', label: t.pageTitles.userDashboard, icon: LayoutDashboard, group: 'Governance' },
    { id: 'appeals', label: t.pageTitles.appeals, icon: FileWarning, group: 'Governance' },
    { id: 'analytics', label: t.pageTitles.analytics, icon: BarChart3, group: 'System' },
    { id: 'integrations', label: t.pageTitles.integrations, icon: Link2, group: 'System' },
    { id: 'monitoring', label: t.pageTitles.monitoring, icon: Activity, group: 'System' },
    { id: 'auth', label: t.pageTitles.auth, icon: KeyRound, group: 'System' },
    { id: 'settings', label: t.pageTitles.settings, icon: Settings, group: 'System' },
  ];

  const effectiveRole = workspaceMode === 'demo' ? userRole : actualRole;
  const visibleNavItems = navItems.filter((item) =>
    canAccessRoute(effectiveRole, item.id, workspaceMode, Boolean(user)),
  );

  const activeTitle =
    visibleNavItems.find((item) => item.id === route)?.label ??
    navItems.find((item) => item.id === route)?.label ??
    t.pageTitles.auth;

  const handleNavClick = (id: PageRoute) => {
    setRoute(id);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 z-20">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setRoute('landing')}
            className="text-lg font-bold tracking-tight text-slate-950 font-display whitespace-nowrap"
          >
            {t.brandName}
          </button>
          <span className="text-[11px] font-mono text-slate-500 uppercase">
            {workspaceMode === 'demo' ? `DEMO · ${effectiveRole}` : effectiveRole}
          </span>
        </div>

        <nav aria-label="Workspace Navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {(['Operations', 'Governance', 'System'] as const).map((group) => {
            const itemsInGroup = visibleNavItems.filter((i) => i.group === group);
            if (itemsInGroup.length === 0) return null;
            return (
              <div key={group} className="space-y-1">
                <p className="px-3 text-xs font-medium text-slate-400">{group}</p>
                {itemsInGroup.map((item) => {
                  const Icon = item.icon;
                  const active = route === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavClick(item.id)}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm rounded-lg transition-colors text-left ${
                        active
                          ? 'bg-blue-50 text-blue-800 font-semibold'
                          : 'text-slate-600 hover:text-slate-950 hover:bg-slate-100'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-2.5">
          {workspaceMode === 'demo' ? (
            <>
              <p className="text-xs text-slate-500">Preview Role View (Demo)</p>
              <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
                {(['admin', 'moderator', 'user'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setPreviewRole(r)}
                    className={`py-1 text-xs font-medium rounded-md capitalize transition-colors ${
                      userRole === r
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {r === 'moderator' ? 'Mod' : r}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => enterLiveMode()}
                className="w-full py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors"
              >
                {user ? 'Back to Real Website' : 'Go to Real Website'}
              </button>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500">Live Role</span>
                <span className="font-mono font-semibold text-slate-900 uppercase">
                  {actualRole}
                </span>
              </div>
              <button
                type="button"
                onClick={() => enterDemoMode('inbox')}
                className="w-full py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
              >
                Explore Interactive Demo
              </button>
            </>
          )}
          <p className="text-[11px] font-medium text-slate-600 pt-1 border-t border-slate-100">
            Developed by Suraj
          </p>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white h-full border-r border-slate-200 flex flex-col z-50">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <span className="text-lg font-bold font-display">{t.brandName}</span>
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-slate-600 hover:text-slate-950"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-1">
              {visibleNavItems.map((item) => {
                const Icon = item.icon;
                const active = route === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-sm rounded-lg text-left ${
                      active ? 'bg-blue-50 text-blue-800 font-semibold' : 'text-slate-700'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-200 space-y-2">
              {workspaceMode === 'demo' ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    enterLiveMode();
                  }}
                  className="w-full py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg"
                >
                  {user ? 'Back to Real Website' : 'Go to Real Website'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    enterDemoMode('inbox');
                  }}
                  className="w-full py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg"
                >
                  Explore Interactive Demo
                </button>
              )}
              <p className="text-[11px] text-slate-500">Developed by Suraj</p>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 bg-white border-b border-slate-200 px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 text-slate-600 hover:text-slate-950 border border-slate-200 rounded-lg"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <p className="text-xs text-slate-500 truncate">
                <span className="hidden sm:inline">Workspace / </span>
                <span className="text-slate-900 font-medium">{activeTitle}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="hidden sm:flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
              {(['en', 'hi', 'mr'] as LanguageCode[]).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setUiLanguage(lang)}
                  className={`px-2 py-1 text-xs font-medium rounded-md transition-colors ${
                    uiLanguage === lang
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {lang.toUpperCase()}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setChatOpen((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Bot className="w-3.5 h-3.5 text-blue-700" />
              <span>AI Assistant</span>
            </button>

            <div className="relative">
              <button
                type="button"
                aria-label="Toggle notifications"
                onClick={() => setNotifOpen((prev) => !prev)}
                className="relative p-2 text-slate-600 hover:text-slate-950 border border-slate-200 rounded-lg bg-white"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 px-1 min-w-[16px] h-4 bg-red-700 text-white text-[10px] font-mono rounded-full flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white border border-slate-200 rounded-xl shadow-lg p-3 z-40 space-y-2">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <span className="text-xs font-semibold text-slate-900">Alerts & Notifications</span>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-xs text-slate-500 hover:text-slate-800"
                    >
                      Close
                    </button>
                  </div>
                  <div className="max-h-64 overflow-y-auto space-y-2">
                    {notifications.map((n) => (
                      <div
                        key={n.id}
                        className={`p-2.5 rounded-lg border text-xs space-y-1 ${
                          n.read ? 'bg-slate-50 border-slate-100' : 'bg-blue-50/40 border-blue-200'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-semibold text-slate-900">{n.title}</span>
                          {!n.read && (
                            <button
                              type="button"
                              onClick={() => markNotificationRead(n.id)}
                              className="text-[11px] text-blue-700 hover:underline shrink-0"
                            >
                              Mark read
                            </button>
                          )}
                        </div>
                        <p className="text-slate-600">{n.message}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setRoute('auth')}
              className="px-3 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              {user ? displayName : 'Sign In'}
            </button>
          </div>
        </header>

        {workspaceMode === 'demo' ? (
          <div className="bg-amber-50 border-b border-amber-200 px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
            <span>
              Interactive Demo Mode: exploring sample cases with role preview. Changes are not
              written to production.
            </span>
            <button
              type="button"
              onClick={() => enterLiveMode()}
              className="font-semibold text-blue-800 hover:underline whitespace-nowrap"
            >
              {user ? 'Return to Real Website' : 'Go to Real Website'}
            </button>
          </div>
        ) : (
          <div className="bg-emerald-50 border-b border-emerald-200 px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-900">
            <span>
              {user
                ? `Live Website Mode (${actualRole.toUpperCase()}): connected to verified authentication and Firestore persistence.`
                : 'Live Website Mode (Sign In Required): sign in with Google to enter your verified role workspace.'}
            </span>
            <button
              type="button"
              onClick={() => enterDemoMode('inbox')}
              className="font-semibold text-emerald-800 hover:underline whitespace-nowrap"
            >
              Check Interactive Demo
            </button>
          </div>
        )}

        {aiError && (
          <div className="mx-6 mt-4 px-4 py-3 bg-red-50 border border-red-200 rounded-lg flex items-center justify-between gap-4 text-sm text-red-800">
            <span>{aiError}</span>
            <button
              type="button"
              onClick={clearAiError}
              className="text-xs font-medium underline shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">{children}</main>
      </div>

      <ChatbotDrawer open={chatOpen} onClose={() => setChatOpen(false)} />
    </div>
  );
}
