import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BASELINE_METRIC_OFFSETS,
  DEMO_REFERENCE_DATE,
  INITIAL_CLIENTS,
  INITIAL_DOCUMENTS,
  INITIAL_FOLLOWUPS,
  INITIAL_TEAM,
  INITIAL_TEMPLATES,
} from '../data/seedData';
import {
  buildClientsCsv,
  categorizeFollowUps,
  computeDashboardMetrics,
  computeReportSummary,
  filterClients,
  interpolateTemplate,
  summarizeClientDocuments,
  validateClientForm,
  validateFollowUpForm,
} from './crmLogic';

test('seed data produces exact requested dashboard KPI numbers', () => {
  const metrics = computeDashboardMetrics(
    INITIAL_CLIENTS,
    INITIAL_FOLLOWUPS,
    INITIAL_DOCUMENTS,
    DEMO_REFERENCE_DATE,
    BASELINE_METRIC_OFFSETS
  );

  assert.equal(metrics.totalClients, 128);
  assert.equal(metrics.newLeads, 24);
  assert.equal(metrics.activeApplications, 36);
  assert.equal(metrics.followUpsDue, 8);
  assert.equal(metrics.pendingDocuments, 16);
  assert.equal(metrics.completedCases, 42);
});

test('dashboard KPIs update dynamically when clients, follow-ups, and documents change', () => {
  const updatedClients = [
    ...INITIAL_CLIENTS,
    {
      id: 'cl-new',
      fullName: 'Test Applicant',
      email: 'test@example.com',
      phone: '+1 555 234 5678',
      serviceType: 'Student Visa',
      assignedConsultant: 'Elena Vance',
      status: 'New Lead' as const,
      dateAdded: DEMO_REFERENCE_DATE,
      targetCountry: 'Canada',
      notes: '',
    },
  ];
  const updatedFollowUps = INITIAL_FOLLOWUPS.map((f, idx) =>
    idx === 0 ? { ...f, completed: true, completedAt: DEMO_REFERENCE_DATE } : f
  );
  const updatedDocs = INITIAL_DOCUMENTS.map((d) =>
    d.id === 'doc-303' ? { ...d, status: 'Received' as const } : d
  );

  const metrics = computeDashboardMetrics(
    updatedClients,
    updatedFollowUps,
    updatedDocs,
    DEMO_REFERENCE_DATE,
    BASELINE_METRIC_OFFSETS
  );

  assert.equal(metrics.totalClients, 129);
  assert.equal(metrics.newLeads, 25);
  assert.equal(metrics.followUpsDue, 7);
  assert.equal(metrics.pendingDocuments, 15);
});

test('validateClientForm enforces required fields and email/phone formats', () => {
  const invalidErrors = validateClientForm({
    fullName: 'A',
    email: 'not-an-email',
    phone: '123',
    serviceType: '',
    assignedConsultant: '',
    status: 'New Lead',
    targetCountry: '',
    notes: '',
  });

  assert.ok(invalidErrors.fullName);
  assert.ok(invalidErrors.email);
  assert.ok(invalidErrors.phone);
  assert.ok(invalidErrors.serviceType);
  assert.ok(invalidErrors.assignedConsultant);
  assert.ok(invalidErrors.targetCountry);

  const validErrors = validateClientForm({
    fullName: 'Clara Jensen',
    email: 'clara.jensen@example.com',
    phone: '+45 22 44 66 88',
    serviceType: 'Work Permit',
    assignedConsultant: 'Priya Nair',
    status: 'New Lead',
    targetCountry: 'Germany',
    notes: 'Ready for intake',
  });

  assert.deepEqual(validErrors, {});
});

test('validateFollowUpForm catches missing fields', () => {
  const errors = validateFollowUpForm({
    clientId: '',
    title: 'Hi',
    dueDate: '',
    dueTime: '',
    type: 'Email',
    assignedTo: '',
    notes: '',
  });
  assert.ok(errors.clientId);
  assert.ok(errors.title);
  assert.ok(errors.dueDate);
  assert.ok(errors.dueTime);
  assert.ok(errors.assignedTo);
});

test('filterClients filters by search query, status, and consultant', () => {
  const bySearch = filterClients(INITIAL_CLIENTS, {
    search: 'aarav',
    status: 'All',
    consultant: 'All',
  });
  assert.equal(bySearch.length, 1);
  assert.equal(bySearch[0].id, 'cl-101');

  const byConsultantAndStatus = filterClients(INITIAL_CLIENTS, {
    search: '',
    status: 'New Lead',
    consultant: 'Marcus Thorne',
  });
  assert.equal(byConsultantAndStatus.length, 1);
  assert.equal(byConsultantAndStatus[0].fullName, 'Nadia Al-Mansoor');
});

test('categorizeFollowUps splits into overdue, today, upcoming, and completed', () => {
  const grouped = categorizeFollowUps(INITIAL_FOLLOWUPS, DEMO_REFERENCE_DATE);
  assert.equal(grouped.overdue.length, 3);
  assert.equal(grouped.today.length, 5);
  assert.equal(grouped.upcoming.length, 4);
  assert.equal(grouped.completed.length, 4);
});

test('summarizeClientDocuments accurately computes received, missing, and overall status', () => {
  const summary = summarizeClientDocuments('cl-101', INITIAL_DOCUMENTS);
  assert.equal(summary.requiredDocuments.length, 4);
  assert.equal(summary.receivedDocuments.length, 2);
  assert.equal(summary.missingDocuments.length, 2);
  assert.equal(summary.overallStatus, 'Requested');

  const rejectedSummary = summarizeClientDocuments('cl-102', INITIAL_DOCUMENTS);
  assert.equal(rejectedSummary.overallStatus, 'Rejected');

  const approvedSummary = summarizeClientDocuments('cl-103', INITIAL_DOCUMENTS);
  assert.equal(approvedSummary.overallStatus, 'Approved');
});

test('interpolateTemplate injects client details and missing documents', () => {
  const docReminder = INITIAL_TEMPLATES.find((t) => t.id === 'tpl-2')!;
  const aarav = INITIAL_CLIENTS.find((c) => c.id === 'cl-101')!;
  const rendered = interpolateTemplate(
    docReminder.body,
    aarav,
    INITIAL_FOLLOWUPS,
    INITIAL_DOCUMENTS
  );

  assert.match(rendered, /Hi Aarav,/);
  assert.match(rendered, /Skilled Migration/);
  assert.match(rendered, /Employment Reference Letter/);
  assert.match(rendered, /Elena Vance/);
});

test('computeReportSummary and buildClientsCsv generate consistent outputs', () => {
  const report = computeReportSummary(
    INITIAL_CLIENTS,
    INITIAL_FOLLOWUPS,
    INITIAL_DOCUMENTS,
    INITIAL_TEAM,
    DEMO_REFERENCE_DATE,
    BASELINE_METRIC_OFFSETS
  );

  assert.equal(report.totalClients, 128);
  assert.equal(report.completedApplications, 42);
  assert.equal(report.pendingDocuments, 16);
  assert.equal(report.stageBreakdown.length, 11);
  assert.equal(report.consultantBreakdown.length, 4);

  const csv = buildClientsCsv(INITIAL_CLIENTS.slice(0, 2));
  assert.match(csv, /^"Full Name","Email"/);
  assert.match(csv, /Aarav Mehta/);
});

import {
  canAccessClientRecord,
  canAssignMemberRoles,
  canDeleteClientRecord,
  canEditClientRecord,
  canManageDocumentRecord,
  canManageFollowUpRecord,
  canManageOrganization,
  canManageTeam,
  canManageTemplates,
  computeMonthlyGrowthData,
  DEFAULT_CONSULTANT_PERMISSIONS,
  FULL_PERMISSIONS,
  RbacActor,
  validateInviteForm,
  validateOrganizationForm,
} from './crmLogic';

test('RBAC enforces Owner, Admin, and Consultant permissions and org isolation', () => {
  const owner: RbacActor = {
    uid: 'u-owner',
    orgId: 'org-alpha',
    role: 'Owner',
    active: true,
    permissions: FULL_PERMISSIONS,
  };
  const admin: RbacActor = {
    uid: 'u-admin',
    orgId: 'org-alpha',
    role: 'Admin',
    active: true,
    permissions: FULL_PERMISSIONS,
  };
  const restrictedConsultant: RbacActor = {
    uid: 'u-cons-1',
    orgId: 'org-alpha',
    role: 'Consultant',
    active: true,
    permissions: DEFAULT_CONSULTANT_PERMISSIONS,
  };
  const deactivatedMember: RbacActor = {
    ...admin,
    active: false,
  };

  const assignedClient = {
    ...INITIAL_CLIENTS[0],
    orgId: 'org-alpha',
    assignedConsultantUid: 'u-cons-1',
  };
  const otherConsultantClient = {
    ...INITIAL_CLIENTS[1],
    orgId: 'org-alpha',
    assignedConsultantUid: 'u-cons-2',
  };
  const otherOrgClient = {
    ...INITIAL_CLIENTS[2],
    orgId: 'org-beta',
    assignedConsultantUid: 'u-cons-1',
  };

  // Organization & team management privileges
  assert.equal(canManageOrganization(owner), true);
  assert.equal(canManageOrganization(admin), true);
  assert.equal(canManageOrganization(restrictedConsultant), false);
  assert.equal(canManageTeam(admin), true);
  assert.equal(canAssignMemberRoles(owner), true);
  assert.equal(canAssignMemberRoles(admin), false);
  assert.equal(canManageTemplates(admin), true);
  assert.equal(canManageTemplates(restrictedConsultant), false);

  // Tenant isolation
  assert.equal(canAccessClientRecord(owner, otherOrgClient), false);
  assert.equal(canEditClientRecord(owner, otherOrgClient), false);
  assert.equal(canDeleteClientRecord(owner, otherOrgClient), false);

  // Deactivated user lockout
  assert.equal(canManageOrganization(deactivatedMember), false);
  assert.equal(canAccessClientRecord(deactivatedMember, assignedClient), false);

  // Consultant permissions
  assert.equal(canAccessClientRecord(restrictedConsultant, assignedClient), true);
  assert.equal(canAccessClientRecord(restrictedConsultant, otherConsultantClient), false);
  assert.equal(canEditClientRecord(restrictedConsultant, assignedClient), true);
  assert.equal(canEditClientRecord(restrictedConsultant, otherConsultantClient), false);
  assert.equal(canDeleteClientRecord(restrictedConsultant, assignedClient), false);
  assert.equal(canDeleteClientRecord(admin, assignedClient), true);

  const assignedFollowUp = { ...INITIAL_FOLLOWUPS[0], orgId: 'org-alpha', assignedToUid: 'u-cons-1' };
  const otherFollowUp = { ...INITIAL_FOLLOWUPS[1], orgId: 'org-alpha', assignedToUid: 'u-cons-2' };
  assert.equal(canManageFollowUpRecord(restrictedConsultant, assignedFollowUp), true);
  assert.equal(canManageFollowUpRecord(restrictedConsultant, otherFollowUp), false);

  const assignedDoc = { ...INITIAL_DOCUMENTS[0], orgId: 'org-alpha', assignedConsultantUid: 'u-cons-1' };
  const otherDoc = { ...INITIAL_DOCUMENTS[1], orgId: 'org-alpha', assignedConsultantUid: 'u-cons-2' };
  assert.equal(canManageDocumentRecord(restrictedConsultant, assignedDoc), true);
  assert.equal(canManageDocumentRecord(restrictedConsultant, otherDoc), false);
});

test('validateOrganizationForm and validateInviteForm catch invalid inputs', () => {
  const orgErrors = validateOrganizationForm({
    name: 'A',
    businessEmail: 'bad-email',
    businessPhone: '12',
    country: '',
    timeZone: '',
  });
  assert.ok(orgErrors.name);
  assert.ok(orgErrors.businessEmail);
  assert.ok(orgErrors.businessPhone);
  assert.ok(orgErrors.country);
  assert.ok(orgErrors.timeZone);

  const validOrgErrors = validateOrganizationForm({
    name: 'Northstar Immigration',
    businessEmail: 'contact@northstar.example',
    businessPhone: '+1 416 555 0199',
    country: 'Canada',
    timeZone: 'America/Toronto',
  });
  assert.deepEqual(validOrgErrors, {});

  const inviteErrors = validateInviteForm({
    name: 'J',
    email: 'invalid',
    role: 'Owner',
  });
  assert.ok(inviteErrors.name);
  assert.ok(inviteErrors.email);
  assert.ok(inviteErrors.role);

  assert.deepEqual(
    validateInviteForm({
      name: 'Jordan Lee',
      email: 'jordan@northstar.example',
      role: 'Consultant',
    }),
    {}
  );
});

test('computeMonthlyGrowthData buckets clients over trailing 6 months', () => {
  const buckets = computeMonthlyGrowthData(INITIAL_CLIENTS, DEMO_REFERENCE_DATE);
  assert.equal(buckets.length, 6);
  assert.equal(buckets[5].month, 'Dec');
  assert.ok(buckets[5].newClients > 0);
});

import {
  addDaysToIsoDate,
  buildAssignedClientNotificationCandidate,
  buildNotificationCandidates,
  buildNotificationDedupeId,
  daysBetweenIsoDates,
  DEFAULT_NOTIFICATION_PREFERENCES,
  getOrgNowTime,
  getOrgTodayDate,
  mergeNotificationPreferences,
  normalizeTimeZone,
  validateFollowUpCompletion,
} from './crmLogic';

test('organization timezone helpers compute local date/time and day deltas accurately', () => {
  assert.equal(normalizeTimeZone('America/Toronto'), 'America/Toronto');
  assert.equal(normalizeTimeZone('Invalid/Timezone_XYZ'), 'UTC');

  // 2026-06-15T02:30:00Z is still 2026-06-14 22:30 in America/Toronto (EDT = UTC-4),
  // and already 2026-06-15 11:30 in Asia/Tokyo (JST = UTC+9)
  const utcInstant = new Date('2026-06-15T02:30:00.000Z');
  assert.equal(getOrgTodayDate('America/Toronto', utcInstant), '2026-06-14');
  assert.equal(getOrgNowTime('America/Toronto', utcInstant), '22:30');
  assert.equal(getOrgTodayDate('Asia/Tokyo', utcInstant), '2026-06-15');
  assert.equal(getOrgNowTime('Asia/Tokyo', utcInstant), '11:30');

  assert.equal(addDaysToIsoDate('2026-06-29', 3), '2026-07-02');
  assert.equal(daysBetweenIsoDates('2026-06-10', '2026-06-15'), 5);
  assert.equal(daysBetweenIsoDates('2026-06-15', '2026-06-10'), -5);
});

test('validateFollowUpCompletion requires valid outcome and enforces notes length', () => {
  const invalid = validateFollowUpCompletion({ outcome: '', outcomeNotes: 'Done' });
  assert.ok(invalid.outcome);

  const invalidChoice = validateFollowUpCompletion({
    outcome: 'Made Up Outcome',
    outcomeNotes: '',
  });
  assert.ok(invalidChoice.outcome);

  const tooLong = validateFollowUpCompletion({
    outcome: 'Connected - Positive',
    outcomeNotes: 'x'.repeat(1501),
  });
  assert.ok(tooLong.outcomeNotes);

  const valid = validateFollowUpCompletion({
    outcome: 'Connected - Positive',
    outcomeNotes: 'Client confirmed passport renewal appointment.',
  });
  assert.deepEqual(valid, {});
});

test('mergeNotificationPreferences applies defaults and clamps documentReminderAfterDays', () => {
  const defaults = mergeNotificationPreferences();
  assert.deepEqual(defaults, DEFAULT_NOTIFICATION_PREFERENCES);

  const merged = mergeNotificationPreferences({
    emailEnabled: true,
    inAppDueToday: false,
    documentReminderAfterDays: 99,
  });
  assert.equal(merged.emailEnabled, true);
  assert.equal(merged.inAppDueToday, false);
  assert.equal(merged.inAppOverdue, true);
  assert.equal(merged.documentReminderAfterDays, 30);

  const negativeDays = mergeNotificationPreferences({ documentReminderAfterDays: -5 });
  assert.equal(negativeDays.documentReminderAfterDays, 0);
});

test('buildNotificationCandidates generates deduplicated timezone-aware notifications per preference', () => {
  const instant = new Date('2026-06-15T14:00:00.000Z'); // 2026-06-15 in America/Toronto
  const orgDate = getOrgTodayDate('America/Toronto', instant);
  assert.equal(orgDate, '2026-06-15');

  const clients = [
    {
      ...INITIAL_CLIENTS[0],
      id: 'cl-a',
      fullName: 'Maya Patel',
      assignedConsultantUid: 'u-1',
      status: 'Documents Pending' as const,
    },
    {
      ...INITIAL_CLIENTS[1],
      id: 'cl-closed',
      fullName: 'Closed Case Client',
      assignedConsultantUid: 'u-1',
      status: 'Completed' as const,
    },
    {
      ...INITIAL_CLIENTS[2],
      id: 'cl-other',
      fullName: 'Other User Client',
      assignedConsultantUid: 'u-2',
      status: 'Documents Pending' as const,
    },
  ];

  const followUps = [
    {
      ...INITIAL_FOLLOWUPS[0],
      id: 'fu-due',
      clientId: 'cl-a',
      title: 'Check IELTS score',
      dueDate: '2026-06-15',
      dueTime: '11:00',
      assignedToUid: 'u-1',
      completed: false,
    },
    {
      ...INITIAL_FOLLOWUPS[1],
      id: 'fu-ovr',
      clientId: 'cl-a',
      title: 'Verify police clearance',
      dueDate: '2026-06-12',
      dueTime: '09:00',
      assignedToUid: 'u-1',
      completed: false,
    },
    {
      ...INITIAL_FOLLOWUPS[2],
      id: 'fu-done',
      clientId: 'cl-a',
      title: 'Already completed',
      dueDate: '2026-06-15',
      dueTime: '08:00',
      assignedToUid: 'u-1',
      completed: true,
    },
    {
      ...INITIAL_FOLLOWUPS[3],
      id: 'fu-other-user',
      clientId: 'cl-other',
      title: 'Not my follow-up',
      dueDate: '2026-06-15',
      dueTime: '10:00',
      assignedToUid: 'u-2',
      completed: false,
    },
  ];

  const documents = [
    {
      id: 'doc-1',
      clientId: 'cl-a',
      assignedConsultantUid: 'u-1',
      name: 'Passport',
      status: 'Requested' as const,
      updatedAt: '2026-06-10', // 5 days old
    },
    {
      id: 'doc-2',
      clientId: 'cl-closed',
      assignedConsultantUid: 'u-1',
      name: 'Transcript',
      status: 'Requested' as const,
      updatedAt: '2026-06-10',
    },
  ];

  const prefs = mergeNotificationPreferences({
    emailEnabled: true,
    emailDueToday: true,
    emailOverdue: false,
    documentReminderAfterDays: 2,
  });

  const candidates = buildNotificationCandidates({
    orgTimeZone: 'America/Toronto',
    recipientUid: 'u-1',
    clients,
    followUps,
    documents,
    preferences: prefs,
    existingNotifications: [],
    now: instant,
  });

  assert.equal(candidates.length, 3);
  const dueToday = candidates.find((c) => c.category === 'followup_due_today');
  const overdue = candidates.find((c) => c.category === 'followup_overdue');
  const pendingDoc = candidates.find((c) => c.category === 'pending_document');

  assert.ok(dueToday);
  assert.equal(dueToday.emailEligible, true);
  assert.ok(overdue);
  assert.equal(overdue.emailEligible, false);
  assert.match(overdue.description, /3d overdue/);
  assert.ok(pendingDoc);
  assert.equal(pendingDoc.entityId, 'cl-a');

  // Re-running with existing notifications prevents duplicates
  const existingNotifications = candidates.map((c) => ({
    id: c.id,
    dedupeKey: c.dedupeKey,
    recipientUid: c.recipientUid,
    category: c.category,
    entityId: c.entityId,
    orgDate: c.orgDate,
    title: c.title,
    description: c.description,
    targetSection: c.targetSection,
    read: false,
    createdAt: c.createdAt,
  }));

  const secondPass = buildNotificationCandidates({
    orgTimeZone: 'America/Toronto',
    recipientUid: 'u-1',
    clients,
    followUps,
    documents,
    preferences: prefs,
    existingNotifications,
    now: instant,
  });
  assert.equal(secondPass.length, 0);

  // Assigned client candidate honors preferences and reassignment wording
  const assigned = buildAssignedClientNotificationCandidate({
    recipientUid: 'u-1',
    clientId: 'cl-a',
    clientName: 'Maya Patel',
    serviceType: 'Student Visa',
    targetCountry: 'Canada',
    orgTimeZone: 'America/Toronto',
    isReassignment: true,
    preferences: prefs,
    now: instant,
  });
  assert.match(assigned.title, /reassigned/i);
  assert.equal(assigned.emailEligible, true);
  assert.equal(
    assigned.dedupeKey,
    buildNotificationDedupeId('assigned_client', 'u-1', 'cl-a', '2026-06-15')
  );
});

import { sanitizeSafeImageUrl } from './crmLogic';

test('filterClients archive modes and metrics/reports/notifications exclude archived clients', () => {
  const archivedClient = {
    ...INITIAL_CLIENTS[0],
    id: 'cl-arch-1',
    fullName: 'Archived Person',
    assignedConsultantUid: 'u-1',
    status: 'New Lead' as const,
    archived: true,
    archivedAt: '2026-06-14',
  };
  const activeClient = {
    ...INITIAL_CLIENTS[1],
    id: 'cl-act-1',
    fullName: 'Active Person',
    assignedConsultantUid: 'u-1',
    status: 'New Lead' as const,
    archived: false,
  };
  const list = [archivedClient, activeClient];

  // Default ('active') hides archived clients
  assert.deepEqual(
    filterClients(list, { search: '', status: 'All', consultant: 'All' }).map((c) => c.id),
    ['cl-act-1']
  );
  // Explicit 'archived' shows only archived clients
  assert.deepEqual(
    filterClients(list, { search: '', status: 'All', consultant: 'All', archived: 'archived' }).map((c) => c.id),
    ['cl-arch-1']
  );
  // Explicit 'all' includes both
  assert.equal(
    filterClients(list, { search: '', status: 'All', consultant: 'All', archived: 'all' }).length,
    2
  );

  const followUps = [
    {
      ...INITIAL_FOLLOWUPS[0],
      id: 'fu-arch',
      clientId: 'cl-arch-1',
      dueDate: '2026-06-15',
      assignedToUid: 'u-1',
      completed: false,
    },
    {
      ...INITIAL_FOLLOWUPS[1],
      id: 'fu-act',
      clientId: 'cl-act-1',
      dueDate: '2026-06-15',
      assignedToUid: 'u-1',
      completed: false,
    },
  ];
  const docs = [
    {
      id: 'doc-arch',
      clientId: 'cl-arch-1',
      assignedConsultantUid: 'u-1',
      name: 'Passport',
      status: 'Requested' as const,
      updatedAt: '2026-06-10',
    },
  ];

  const metrics = computeDashboardMetrics(list, followUps, docs, '2026-06-15', {
    totalClientsOffset: 0,
    newLeadsOffset: 0,
    activeApplicationsOffset: 0,
    followUpsDueOffset: 0,
    pendingDocumentsOffset: 0,
    completedCasesOffset: 0,
    lostLeadsOffset: 0,
    followUpsCompletedOffset: 0,
    monthlyNewLeadsOffset: 0,
  });
  assert.equal(metrics.totalClients, 1);
  assert.equal(metrics.newLeads, 1);
  assert.equal(metrics.followUpsDue, 1);
  assert.equal(metrics.pendingDocuments, 0);

  const growth = computeMonthlyGrowthData(list, DEMO_REFERENCE_DATE);
  assert.equal(growth.reduce((sum, b) => sum + b.newClients, 0), 1);

  const report = computeReportSummary(list, followUps, docs, INITIAL_TEAM, '2026-06-15', {
    totalClientsOffset: 0,
    newLeadsOffset: 0,
    activeApplicationsOffset: 0,
    followUpsDueOffset: 0,
    pendingDocumentsOffset: 0,
    completedCasesOffset: 0,
    lostLeadsOffset: 0,
    followUpsCompletedOffset: 0,
    monthlyNewLeadsOffset: 0,
  });
  assert.equal(report.totalClients, 1);

  const notifs = buildNotificationCandidates({
    orgTimeZone: 'UTC',
    recipientUid: 'u-1',
    clients: list,
    followUps,
    documents: docs,
    preferences: mergeNotificationPreferences(),
    existingNotifications: [],
    now: new Date('2026-06-15T12:00:00Z'),
  });
  assert.equal(notifs.length, 1);
  assert.equal(notifs[0].entityId, 'fu-act');
});

test('sanitizeSafeImageUrl allows safe raster data URIs and HTTPS URLs while blocking XSS schemes', () => {
  assert.equal(
    sanitizeSafeImageUrl('data:image/png;base64,iVBORw0KGgo='),
    'data:image/png;base64,iVBORw0KGgo='
  );
  assert.equal(
    sanitizeSafeImageUrl('data:image/jpeg;base64,/9j/4AAQ='),
    'data:image/jpeg;base64,/9j/4AAQ='
  );
  assert.equal(
    sanitizeSafeImageUrl('https://cdn.example.com/logo.png'),
    'https://cdn.example.com/logo.png'
  );

  // Blocked schemes and malformed inputs
  assert.equal(sanitizeSafeImageUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeSafeImageUrl('data:image/svg+xml;base64,PHN2Zz4='), '');
  assert.equal(sanitizeSafeImageUrl('data:text/html,<script>alert(1)</script>'), '');
  assert.equal(sanitizeSafeImageUrl('http://insecure.example.com/logo.png'), '');
  assert.equal(sanitizeSafeImageUrl('https://evil.example.com/a"onerror="alert(1)'), '');
  assert.equal(sanitizeSafeImageUrl(''), '');
});



