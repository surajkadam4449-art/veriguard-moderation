import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canAccessRoute,
  classifyRiskLevel,
  computeModelDriftMetrics,
  computeRepeatOffenderScores,
  computeSemanticScore,
  detectDuplicateSimilarity,
  detectPiiPatterns,
  findCoordinatedSpamClusters,
  getDefaultRouteForRole,
  sanitizeExternalUrl,
  smartAssignModerator,
} from './moderationLogic';
import type { ModerationCase, ModelFeedbackItem, ModeratorProfile } from '../types/moderation';

const makeCase = (overrides: Partial<ModerationCase> = {}): ModerationCase => ({
  id: 'case-1',
  platform: 'Website',
  contentType: 'text',
  textContent: 'Normal community message',
  authorHandle: '@user_one',
  originalUrl: 'https://example.com/1',
  language: 'en',
  detectedCategory: 'Safe / Compliant',
  riskScore: 15,
  riskLevel: 'Low',
  explanation: 'No policy violations detected.',
  signals: [],
  piiDetected: [],
  misinformationVerdict: 'Not applicable',
  deepfakeProbability: 0,
  status: 'pending',
  submittedByUid: 'uid-1',
  platformActionSupported: true,
  createdAt: '2026-12-10T10:00:00Z',
  updatedAt: '2026-12-10T10:00:00Z',
  ...overrides,
});

test('classifyRiskLevel respects Low, Medium, High thresholds', () => {
  assert.equal(classifyRiskLevel(10), 'Low');
  assert.equal(classifyRiskLevel(34), 'Low');
  assert.equal(classifyRiskLevel(55), 'Medium');
  assert.equal(classifyRiskLevel(70), 'High');
  assert.equal(classifyRiskLevel(99), 'High');
});

test('detectPiiPatterns identifies email, phone, Aadhaar, and OTP solicitation', () => {
  const text = 'Contact rahul.sharma@example.com or call +91 9876543210 with OTP and Aadhaar 1234 5678 9012';
  const pii = detectPiiPatterns(text);
  assert.ok(pii.includes('Email Address'));
  assert.ok(pii.includes('Phone Number'));
  assert.ok(pii.includes('National ID / Aadhaar Pattern'));
  assert.ok(pii.includes('Financial Credential / OTP'));
});

test('findCoordinatedSpamClusters groups duplicate campaign posts', () => {
  const spamText = 'Claim your urgent Rs 50000 lottery prize now call 9876543210 share OTP';
  const cases = [
    makeCase({ id: 'c1', textContent: spamText, authorHandle: '@bot1', platform: 'Instagram' }),
    makeCase({ id: 'c2', textContent: spamText + ' today', authorHandle: '@bot2', platform: 'X' }),
    makeCase({ id: 'c3', textContent: 'Completely unrelated technical discussion about React hooks', authorHandle: '@dev1' }),
  ];

  const sim = detectDuplicateSimilarity(cases[0].textContent, cases[1].textContent);
  assert.ok(sim >= 0.65);

  const clusters = findCoordinatedSpamClusters(cases);
  const clusterIds = Object.keys(clusters);
  assert.equal(clusterIds.length, 1);
  assert.deepEqual(clusters[clusterIds[0]], ['c1', 'c2']);
});

test('computeRepeatOffenderScores flags repeat offenders accurately', () => {
  const cases = [
    makeCase({ id: 'c1', authorHandle: '@repeat_actor', riskLevel: 'High', status: 'rejected' }),
    makeCase({ id: 'c2', authorHandle: '@repeat_actor', riskLevel: 'Medium', status: 'escalated' }),
    makeCase({ id: 'c3', authorHandle: '@clean_user', riskLevel: 'Low', status: 'approved' }),
  ];
  const scores = computeRepeatOffenderScores(cases);
  assert.equal(scores['@repeat_actor'].isRepeatOffender, true);
  assert.ok(scores['@repeat_actor'].riskMultiplier > 1);
  assert.equal(scores['@clean_user'].isRepeatOffender, false);
});

test('smartAssignModerator prioritizes language match, specialty, and lowest workload', () => {
  const mods: ModeratorProfile[] = [
    {
      uid: 'm1',
      displayName: 'Aarav',
      role: 'moderator',
      language: 'en',
      specialties: ['Misinformation'],
      activeWorkload: 8,
      accuracyScore: 95,
      avgResponseMinutes: 4,
      casesReviewed: 120,
    },
    {
      uid: 'm2',
      displayName: 'Priya',
      role: 'moderator',
      language: 'mr',
      specialties: ['Privacy / PII Exposure', 'Coordinated Spam'],
      activeWorkload: 2,
      accuracyScore: 98,
      avgResponseMinutes: 3,
      casesReviewed: 210,
    },
  ];

  const assigned = smartAssignModerator(
    { language: 'mr', detectedCategory: 'Privacy / PII Exposure', riskLevel: 'High' },
    mods,
  );
  assert.equal(assigned?.uid, 'm2');
});

test('computeSemanticScore matches conceptual terms across languages', () => {
  const target = makeCase({
    textContent: 'आपले बँक खाते अपडेट करण्यासाठी OTP शेअर करा',
    detectedCategory: 'Coordinated Spam & Scam',
  });
  const score = computeSemanticScore('bank scam otp', target);
  assert.ok(score >= 0.6);
});

test('computeModelDriftMetrics signals Drift Alert when errors rise', () => {
  const cases = [
    makeCase({ id: 'c1', riskLevel: 'High' }),
    makeCase({ id: 'c2', riskLevel: 'High' }),
    makeCase({ id: 'c3', riskLevel: 'High' }),
  ];
  const feedback: ModelFeedbackItem[] = [
    { id: 'f1', caseId: 'c1', reviewerUid: 'm1', aiPredictedLevel: 'High', verdict: 'false_positive', createdAt: '2026-12-10T10:00:00Z' },
    { id: 'f2', caseId: 'c2', reviewerUid: 'm1', aiPredictedLevel: 'Low', verdict: 'false_negative', createdAt: '2026-12-10T10:00:00Z' },
    { id: 'f3', caseId: 'c3', reviewerUid: 'm1', aiPredictedLevel: 'High', verdict: 'accurate', createdAt: '2026-12-10T10:00:00Z' },
  ];
  const drift = computeModelDriftMetrics(cases, feedback);
  assert.equal(drift.driftStatus, 'Drift Alert');
  assert.ok(drift.accuracyRate < 50);
});

test('canAccessRoute allows demo exploration while enforcing strict RBAC in live mode', () => {
  assert.equal(canAccessRoute('user', 'admin-dashboard', 'demo', false), true);
  assert.equal(canAccessRoute('user', 'admin-dashboard', 'live', false), false);
  assert.equal(canAccessRoute('user', 'auth', 'live', false), true);
  assert.equal(canAccessRoute('user', 'admin-dashboard', 'live', true), false);
  assert.equal(canAccessRoute('user', 'user-dashboard', 'live', true), true);
  assert.equal(canAccessRoute('user', 'submit', 'live', true), true);
  assert.equal(canAccessRoute('moderator', 'inbox', 'live', true), true);
  assert.equal(canAccessRoute('moderator', 'admin-dashboard', 'live', true), false);
  assert.equal(canAccessRoute('admin', 'admin-dashboard', 'live', true), true);
  assert.equal(getDefaultRouteForRole('admin'), 'admin-dashboard');
  assert.equal(getDefaultRouteForRole('moderator'), 'moderator-dashboard');
  assert.equal(getDefaultRouteForRole('user'), 'user-dashboard');
});

test('sanitizeExternalUrl allows http/https and blocks javascript/data schemes', () => {
  assert.equal(sanitizeExternalUrl('https://instagram.com/p/demo'), 'https://instagram.com/p/demo');
  assert.equal(sanitizeExternalUrl('http://example.com/path'), 'http://example.com/path');
  assert.equal(sanitizeExternalUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeExternalUrl('data:text/html,<script>alert(1)</script>'), null);
  assert.equal(sanitizeExternalUrl('not-a-valid-url'), null);
});


