/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingPage } from './components/LandingPage';
import { WorkspaceShell } from './components/WorkspaceShell';
import { ModerationProvider, useModeration } from './context/ModerationContext';
import {
  AdminDashboardPage,
  ModeratorDashboardPage,
  UserDashboardPage,
} from './pages/DashboardsPages';
import {
  AnalyticsAndReportsPage,
  AuthPage,
  IntegrationsPage,
  ModelMonitoringPage,
  ReportsAndAppealsPage,
  SettingsPage,
} from './pages/GovernanceAndSystemPages';
import { CaseManagementPage, UnifiedInboxPage } from './pages/InboxAndCasesPages';
import { ContentSubmissionPage, MultiPlatformPage } from './pages/SubmissionAndPlatformsPages';

import { canAccessRoute, getDefaultRouteForRole } from './utils/moderationLogic';

function AppRouter() {
  const { route, workspaceMode, user, actualRole, userRole } = useModeration();

  if (route === 'landing') {
    return <LandingPage />;
  }

  if (workspaceMode === 'live' && !user) {
    return (
      <WorkspaceShell>
        <AuthPage />
      </WorkspaceShell>
    );
  }

  const effectiveRole = workspaceMode === 'demo' ? userRole : actualRole;
  const allowed = canAccessRoute(effectiveRole, route, workspaceMode, Boolean(user));
  const resolvedRoute = allowed ? route : getDefaultRouteForRole(effectiveRole);

  return (
    <WorkspaceShell>
      {resolvedRoute === 'inbox' && <UnifiedInboxPage />}
      {resolvedRoute === 'submit' && <ContentSubmissionPage />}
      {resolvedRoute === 'platforms' && <MultiPlatformPage />}
      {resolvedRoute === 'cases' && <CaseManagementPage />}
      {resolvedRoute === 'admin-dashboard' && <AdminDashboardPage />}
      {resolvedRoute === 'moderator-dashboard' && <ModeratorDashboardPage />}
      {resolvedRoute === 'user-dashboard' && <UserDashboardPage />}
      {resolvedRoute === 'appeals' && <ReportsAndAppealsPage />}
      {resolvedRoute === 'analytics' && <AnalyticsAndReportsPage />}
      {resolvedRoute === 'integrations' && <IntegrationsPage />}
      {resolvedRoute === 'monitoring' && <ModelMonitoringPage />}
      {resolvedRoute === 'auth' && <AuthPage />}
      {resolvedRoute === 'settings' && <SettingsPage />}
    </WorkspaceShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ModerationProvider>
        <AppRouter />
      </ModerationProvider>
    </ErrorBoundary>
  );
}
