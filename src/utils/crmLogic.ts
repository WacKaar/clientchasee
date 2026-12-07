import {
  BaselineMetricOffsets,
  Client,
  ClientFormInput,
  DOCUMENT_STATUSES,
  DocumentItem,
  DocumentStatus,
  FOLLOW_UP_OUTCOMES,
  FollowUp,
  FollowUpFormInput,
  NotificationCategory,
  NotificationItem,
  NotificationPreferences,
  PIPELINE_STAGES,
  PipelineStage,
  TeamMember,
} from '../types/crm';

export const ACTIVE_APPLICATION_STAGES: ReadonlySet<PipelineStage> = new Set([
  'Initial Assessment',
  'Assessment Positive',
  'Consultation Scheduled',
  'Agreement Pending',
  'Documents Pending',
  'Documentation in Progress',
  'Application Submitted',
  'Awaiting Decision',
]);

export const PENDING_DOCUMENT_STATUSES: ReadonlySet<DocumentStatus> = new Set([
  'Not Requested',
  'Requested',
  'Rejected',
]);

export const RECEIVED_OR_DONE_DOCUMENT_STATUSES: ReadonlySet<DocumentStatus> = new Set([
  'Received',
  'Under Review',
  'Approved',
]);

export interface ClientFormErrors {
  fullName?: string;
  email?: string;
  phone?: string;
  serviceType?: string;
  assignedConsultant?: string;
  targetCountry?: string;
}

export interface FollowUpFormErrors {
  clientId?: string;
  title?: string;
  dueDate?: string;
  dueTime?: string;
  assignedTo?: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateClientForm(input: ClientFormInput): ClientFormErrors {
  const errors: ClientFormErrors = {};

  if (!input.fullName.trim() || input.fullName.trim().length < 2) {
    errors.fullName = 'Full name must be at least 2 characters.';
  }

  if (!input.email.trim()) {
    errors.email = 'Email address is required.';
  } else if (!EMAIL_REGEX.test(input.email.trim())) {
    errors.email = 'Enter a valid email address.';
  }

  const digits = input.phone.replace(/\D/g, '');
  if (!input.phone.trim()) {
    errors.phone = 'Phone number is required.';
  } else if (digits.length < 7) {
    errors.phone = 'Enter a valid phone number (at least 7 digits).';
  }

  if (!input.serviceType.trim()) {
    errors.serviceType = 'Select a service type.';
  }

  if (!input.assignedConsultant.trim()) {
    errors.assignedConsultant = 'Assign a consultant.';
  }

  if (!input.targetCountry.trim()) {
    errors.targetCountry = 'Specify a destination country.';
  }

  return errors;
}

export function validateFollowUpForm(input: FollowUpFormInput): FollowUpFormErrors {
  const errors: FollowUpFormErrors = {};

  if (!input.clientId.trim()) {
    errors.clientId = 'Select a client.';
  }

  if (!input.title.trim() || input.title.trim().length < 3) {
    errors.title = 'Follow-up title must be at least 3 characters.';
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.dueDate.trim())) {
    errors.dueDate = 'Choose a valid due date.';
  }

  if (!/^\d{2}:\d{2}$/.test(input.dueTime.trim())) {
    errors.dueTime = 'Choose a valid time.';
  }

  if (!input.assignedTo.trim()) {
    errors.assignedTo = 'Assign a team member.';
  }

  return errors;
}

export interface ClientFilterOptions {
  search: string;
  status: string;
  consultant: string;
  archived?: 'active' | 'archived' | 'all';
}

export function filterClients(clients: Client[], options: ClientFilterOptions): Client[] {
  const query = options.search.trim().toLowerCase();
  const archiveMode = options.archived ?? 'active';

  return clients.filter((client) => {
    const isArchived = Boolean(client.archived);
    if (archiveMode === 'active' && isArchived) return false;
    if (archiveMode === 'archived' && !isArchived) return false;

    const matchesSearch =
      query.length === 0 ||
      client.fullName.toLowerCase().includes(query) ||
      client.email.toLowerCase().includes(query) ||
      client.phone.toLowerCase().includes(query) ||
      client.serviceType.toLowerCase().includes(query) ||
      client.targetCountry.toLowerCase().includes(query);

    const matchesStatus =
      options.status === 'All' || options.status === '' || client.status === options.status;

    const matchesConsultant =
      options.consultant === 'All' ||
      options.consultant === '' ||
      client.assignedConsultant === options.consultant;

    return matchesSearch && matchesStatus && matchesConsultant;
  });
}

export interface CategorizedFollowUps {
  today: FollowUp[];
  upcoming: FollowUp[];
  overdue: FollowUp[];
  completed: FollowUp[];
}

export function categorizeFollowUps(
  followUps: FollowUp[],
  referenceDate: string
): CategorizedFollowUps {
  const today: FollowUp[] = [];
  const upcoming: FollowUp[] = [];
  const overdue: FollowUp[] = [];
  const completed: FollowUp[] = [];

  const sorted = [...followUps].sort((a, b) => {
    const dateCompare = a.dueDate.localeCompare(b.dueDate);
    if (dateCompare !== 0) return dateCompare;
    return a.dueTime.localeCompare(b.dueTime);
  });

  for (const item of sorted) {
    if (item.completed) {
      completed.push(item);
    } else if (item.dueDate < referenceDate) {
      overdue.push(item);
    } else if (item.dueDate === referenceDate) {
      today.push(item);
    } else {
      upcoming.push(item);
    }
  }

  completed.sort((a, b) => (b.completedAt ?? b.dueDate).localeCompare(a.completedAt ?? a.dueDate));

  return { today, upcoming, overdue, completed };
}

export interface ClientDocumentSummary {
  clientId: string;
  requiredDocuments: DocumentItem[];
  receivedDocuments: DocumentItem[];
  missingDocuments: DocumentItem[];
  overallStatus: DocumentStatus;
}

export function deriveOverallDocumentStatus(docs: DocumentItem[]): DocumentStatus {
  if (docs.length === 0) return 'Not Requested';

  const statuses = docs.map((d) => d.status);
  if (statuses.every((s) => s === 'Approved')) return 'Approved';
  if (statuses.some((s) => s === 'Rejected')) return 'Rejected';
  if (statuses.some((s) => s === 'Under Review')) return 'Under Review';
  if (statuses.every((s) => s === 'Not Requested')) return 'Not Requested';
  if (statuses.some((s) => s === 'Requested' || s === 'Not Requested')) {
    return 'Requested';
  }
  return 'Received';
}

export function summarizeClientDocuments(
  clientId: string,
  allDocuments: DocumentItem[]
): ClientDocumentSummary {
  const requiredDocuments = allDocuments.filter((d) => d.clientId === clientId);
  const receivedDocuments = requiredDocuments.filter((d) =>
    RECEIVED_OR_DONE_DOCUMENT_STATUSES.has(d.status)
  );
  const missingDocuments = requiredDocuments.filter((d) =>
    PENDING_DOCUMENT_STATUSES.has(d.status)
  );

  return {
    clientId,
    requiredDocuments,
    receivedDocuments,
    missingDocuments,
    overallStatus: deriveOverallDocumentStatus(requiredDocuments),
  };
}

export interface DashboardMetrics {
  totalClients: number;
  newLeads: number;
  activeApplications: number;
  followUpsDue: number;
  pendingDocuments: number;
  completedCases: number;
}

export function computeDashboardMetrics(
  clients: Client[],
  followUps: FollowUp[],
  documents: DocumentItem[],
  referenceDate: string,
  offsets: BaselineMetricOffsets
): DashboardMetrics {
  const archivedClientIds = new Set(clients.filter((c) => c.archived).map((c) => c.id));
  const activeClients = clients.filter((c) => !c.archived);
  const activeFollowUps = followUps.filter((f) => !archivedClientIds.has(f.clientId));
  const activeDocuments = documents.filter((d) => !archivedClientIds.has(d.clientId));

  const newLeadsLive = activeClients.filter((c) => c.status === 'New Lead').length;
  const activeAppsLive = activeClients.filter((c) => ACTIVE_APPLICATION_STAGES.has(c.status)).length;
  const completedLive = activeClients.filter((c) => c.status === 'Completed').length;

  const categorized = categorizeFollowUps(activeFollowUps, referenceDate);
  const followUpsDueLive = categorized.today.length + categorized.overdue.length;
  const pendingDocsLive = activeDocuments.filter((d) => PENDING_DOCUMENT_STATUSES.has(d.status)).length;

  return {
    totalClients: Math.max(0, activeClients.length + offsets.totalClientsOffset),
    newLeads: Math.max(0, newLeadsLive + offsets.newLeadsOffset),
    activeApplications: Math.max(0, activeAppsLive + offsets.activeApplicationsOffset),
    followUpsDue: Math.max(0, followUpsDueLive + offsets.followUpsDueOffset),
    pendingDocuments: Math.max(0, pendingDocsLive + offsets.pendingDocumentsOffset),
    completedCases: Math.max(0, completedLive + offsets.completedCasesOffset),
  };
}

export function interpolateTemplate(
  text: string,
  client: Client | undefined,
  followUps: FollowUp[],
  documents: DocumentItem[]
): string {
  if (!client) return text;

  const firstName = client.fullName.trim().split(/\s+/)[0] ?? client.fullName;
  const docSummary = summarizeClientDocuments(client.id, documents);
  const missingList =
    docSummary.missingDocuments.length > 0
      ? docSummary.missingDocuments.map((d) => d.name).join(', ')
      : 'None (all documents received)';

  const nextFollowUp = followUps
    .filter((f) => f.clientId === client.id && !f.completed)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];

  const nextFollowUpLabel = nextFollowUp
    ? `${nextFollowUp.dueDate} at ${nextFollowUp.dueTime}`
    : 'to be confirmed';

  const replacements: Record<string, string> = {
    '{{client_name}}': client.fullName,
    '{{first_name}}': firstName,
    '{{email}}': client.email,
    '{{phone}}': client.phone,
    '{{service_type}}': client.serviceType,
    '{{consultant_name}}': client.assignedConsultant,
    '{{stage}}': client.status,
    '{{target_country}}': client.targetCountry,
    '{{missing_documents}}': missingList,
    '{{consultation_date}}': nextFollowUpLabel,
  };

  let output = text;
  for (const [token, value] of Object.entries(replacements)) {
    output = output.split(token).join(value);
  }
  return output;
}

export interface ReportSummary {
  totalClients: number;
  monthlyNewLeads: number;
  completedApplications: number;
  lostLeads: number;
  followUpsCompleted: number;
  pendingDocuments: number;
  stageBreakdown: Array<{ stage: PipelineStage; count: number; percentage: number }>;
  consultantBreakdown: Array<{
    consultant: string;
    role: string;
    totalClients: number;
    activeCases: number;
    completedCases: number;
    openFollowUps: number;
  }>;
  documentStatusBreakdown: Array<{ status: DocumentStatus; count: number }>;
}

export function computeReportSummary(
  clients: Client[],
  followUps: FollowUp[],
  documents: DocumentItem[],
  team: TeamMember[],
  referenceDate: string,
  offsets: BaselineMetricOffsets
): ReportSummary {
  const archivedClientIds = new Set(clients.filter((c) => c.archived).map((c) => c.id));
  const activeClients = clients.filter((c) => !c.archived);
  const activeFollowUps = followUps.filter((f) => !archivedClientIds.has(f.clientId));
  const activeDocuments = documents.filter((d) => !archivedClientIds.has(d.clientId));

  const dashboard = computeDashboardMetrics(
    activeClients,
    activeFollowUps,
    activeDocuments,
    referenceDate,
    offsets
  );
  const lostLive = activeClients.filter((c) => c.status === 'Rejected / Closed').length;
  const completedFollowUpsLive = activeFollowUps.filter((f) => f.completed).length;

  const currentMonthPrefix = referenceDate.slice(0, 7);
  const thisMonthClientsLive = activeClients.filter((c) =>
    c.dateAdded.startsWith(currentMonthPrefix)
  ).length;

  const totalLiveClients = activeClients.length || 1;
  const stageBreakdown = PIPELINE_STAGES.map((stage) => {
    const count = activeClients.filter((c) => c.status === stage).length;
    return {
      stage,
      count,
      percentage: Math.round((count / totalLiveClients) * 100),
    };
  });

  const consultantNames = Array.from(
    new Set([
      ...team.map((t) => t.name),
      ...activeClients.map((c) => c.assignedConsultant),
    ])
  );

  const consultantBreakdown = consultantNames.map((name) => {
    const member = team.find((t) => t.name === name);
    const assigned = activeClients.filter((c) => c.assignedConsultant === name);
    const activeCases = assigned.filter((c) => ACTIVE_APPLICATION_STAGES.has(c.status)).length;
    const completedCases = assigned.filter((c) => c.status === 'Completed').length;
    const openFollowUps = activeFollowUps.filter(
      (f) => f.assignedTo === name && !f.completed
    ).length;

    return {
      consultant: name,
      role: member?.role ?? 'Migration Consultant',
      totalClients: assigned.length,
      activeCases,
      completedCases,
      openFollowUps,
    };
  });

  const documentStatusBreakdown = DOCUMENT_STATUSES.map((status) => ({
    status,
    count: activeDocuments.filter((d) => d.status === status).length,
  }));

  return {
    totalClients: dashboard.totalClients,
    monthlyNewLeads: Math.max(0, thisMonthClientsLive + offsets.monthlyNewLeadsOffset),
    completedApplications: dashboard.completedCases,
    lostLeads: Math.max(0, lostLive + offsets.lostLeadsOffset),
    followUpsCompleted: Math.max(0, completedFollowUpsLive + offsets.followUpsCompletedOffset),
    pendingDocuments: dashboard.pendingDocuments,
    stageBreakdown,
    consultantBreakdown,
    documentStatusBreakdown,
  };
}

export function buildClientsCsv(clients: Client[]): string {
  const headers = [
    'Full Name',
    'Email',
    'Phone',
    'Service Type',
    'Target Country',
    'Assigned Consultant',
    'Application Status',
    'Date Added',
  ];

  const escapeCell = (value: string) => {
    const safe = value.replace(/"/g, '""');
    return `"${safe}"`;
  };

  const rows = clients.map((c) =>
    [
      c.fullName,
      c.email,
      c.phone,
      c.serviceType,
      c.targetCountry,
      c.assignedConsultant,
      c.status,
      c.dateAdded,
    ]
      .map(escapeCell)
      .join(',')
  );

  return [headers.map(escapeCell).join(','), ...rows].join('\n');
}

export const BLUEPRINT_LIMITS = {
  id: 128,
  displayName: 100,
  email: 200,
  orgName: 120,
  phone: 40,
  country: 80,
  timeZone: 80,
  logoUrl: 150000,
  serviceType: 80,
  jobTitle: 100,
  specialty: 120,
  clientNotes: 2000,
  followUpTitle: 160,
  followUpNotes: 1500,
  outcomeNotes: 1500,
  docName: 140,
  docNotes: 1000,
  templateName: 120,
  templateSubject: 200,
  templateBody: 5000,
  notificationTitle: 160,
  notificationDescription: 400,
  activitySummary: 200,
  activityDetails: 500,
} as const;

export function clampText(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

const SAFE_DATA_IMAGE_REGEX = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/i;
const SAFE_HTTPS_IMAGE_REGEX = /^https:\/\/[^\s"'<>]+$/i;

export function sanitizeSafeImageUrl(url?: string): string {
  const trimmed = (url ?? '').trim();
  if (!trimmed || trimmed.length > BLUEPRINT_LIMITS.logoUrl) return '';
  if (SAFE_DATA_IMAGE_REGEX.test(trimmed) || SAFE_HTTPS_IMAGE_REGEX.test(trimmed)) {
    return trimmed;
  }
  return '';
}

export const ZERO_BASELINE_OFFSETS: BaselineMetricOffsets = {
  totalClientsOffset: 0,
  newLeadsOffset: 0,
  activeApplicationsOffset: 0,
  followUpsDueOffset: 0,
  pendingDocumentsOffset: 0,
  completedCasesOffset: 0,
  lostLeadsOffset: 0,
  followUpsCompletedOffset: 0,
  monthlyNewLeadsOffset: 0,
};

export const FULL_PERMISSIONS = {
  canViewAllClients: true,
  canEditClients: true,
  canDeleteClients: true,
  canManageFollowUps: true,
  canManageDocuments: true,
};

export const DEFAULT_CONSULTANT_PERMISSIONS = {
  canViewAllClients: false,
  canEditClients: true,
  canDeleteClients: false,
  canManageFollowUps: true,
  canManageDocuments: true,
};

export interface RbacActor {
  uid: string;
  orgId: string;
  role: 'Owner' | 'Admin' | 'Consultant';
  active: boolean;
  permissions: {
    canViewAllClients: boolean;
    canEditClients: boolean;
    canDeleteClients: boolean;
    canManageFollowUps: boolean;
    canManageDocuments: boolean;
  };
}

export function canManageOrganization(actor: RbacActor | null): boolean {
  if (!actor || !actor.active) return false;
  return actor.role === 'Owner' || actor.role === 'Admin';
}

export function canManageTeam(actor: RbacActor | null): boolean {
  if (!actor || !actor.active) return false;
  return actor.role === 'Owner' || actor.role === 'Admin';
}

export function canAssignMemberRoles(actor: RbacActor | null): boolean {
  if (!actor || !actor.active) return false;
  return actor.role === 'Owner';
}

export function canManageTemplates(actor: RbacActor | null): boolean {
  if (!actor || !actor.active) return false;
  return actor.role === 'Owner' || actor.role === 'Admin';
}

export function canViewAllOrgClients(actor: RbacActor | null): boolean {
  if (!actor || !actor.active) return false;
  return actor.role === 'Owner' || actor.role === 'Admin' || actor.permissions.canViewAllClients;
}

export function canAccessClientRecord(actor: RbacActor | null, client: Client): boolean {
  if (!actor || !actor.active) return false;
  if (client.orgId && client.orgId !== actor.orgId) return false;
  if (canViewAllOrgClients(actor)) return true;
  return client.assignedConsultantUid === actor.uid;
}

export function canEditClientRecord(actor: RbacActor | null, client?: Client): boolean {
  if (!actor || !actor.active) return false;
  if (client?.orgId && client.orgId !== actor.orgId) return false;
  if (actor.role === 'Owner' || actor.role === 'Admin') return true;
  if (!actor.permissions.canEditClients) return false;
  if (!client) return true;
  return actor.permissions.canViewAllClients || client.assignedConsultantUid === actor.uid;
}

export function canDeleteClientRecord(actor: RbacActor | null, client: Client): boolean {
  if (!actor || !actor.active) return false;
  if (client.orgId && client.orgId !== actor.orgId) return false;
  if (actor.role === 'Owner' || actor.role === 'Admin') return true;
  if (!actor.permissions.canDeleteClients) return false;
  return actor.permissions.canViewAllClients || client.assignedConsultantUid === actor.uid;
}

export function canManageFollowUpRecord(actor: RbacActor | null, followUp?: FollowUp): boolean {
  if (!actor || !actor.active) return false;
  if (followUp?.orgId && followUp.orgId !== actor.orgId) return false;
  if (actor.role === 'Owner' || actor.role === 'Admin') return true;
  if (!actor.permissions.canManageFollowUps) return false;
  if (!followUp) return true;
  return actor.permissions.canViewAllClients || followUp.assignedToUid === actor.uid;
}

export function canManageDocumentRecord(actor: RbacActor | null, docItem?: DocumentItem): boolean {
  if (!actor || !actor.active) return false;
  if (docItem?.orgId && docItem.orgId !== actor.orgId) return false;
  if (actor.role === 'Owner' || actor.role === 'Admin') return true;
  if (!actor.permissions.canManageDocuments) return false;
  if (!docItem) return true;
  return actor.permissions.canViewAllClients || docItem.assignedConsultantUid === actor.uid;
}

export interface OrganizationFormErrors {
  name?: string;
  businessEmail?: string;
  businessPhone?: string;
  country?: string;
  timeZone?: string;
}

export function validateOrganizationForm(input: {
  name: string;
  businessEmail: string;
  businessPhone: string;
  country: string;
  timeZone: string;
}): OrganizationFormErrors {
  const errors: OrganizationFormErrors = {};

  if (!input.name.trim() || input.name.trim().length < 2) {
    errors.name = 'Organization name must be at least 2 characters.';
  } else if (input.name.trim().length > BLUEPRINT_LIMITS.orgName) {
    errors.name = `Organization name must be ${BLUEPRINT_LIMITS.orgName} characters or fewer.`;
  }

  if (!input.businessEmail.trim() || !EMAIL_REGEX.test(input.businessEmail.trim())) {
    errors.businessEmail = 'Enter a valid business email address.';
  }

  if (input.businessPhone.trim()) {
    const digits = input.businessPhone.replace(/\D/g, '');
    if (digits.length < 7) {
      errors.businessPhone = 'Enter a valid business phone number or leave blank.';
    }
  }

  if (!input.country.trim() || input.country.trim().length < 2) {
    errors.country = 'Select or enter a country.';
  }

  if (!input.timeZone.trim() || input.timeZone.trim().length < 2) {
    errors.timeZone = 'Select a time zone.';
  }

  return errors;
}

export interface InviteFormErrors {
  name?: string;
  email?: string;
  role?: string;
}

export function validateInviteForm(input: {
  name: string;
  email: string;
  role: string;
}): InviteFormErrors {
  const errors: InviteFormErrors = {};

  if (!input.name.trim() || input.name.trim().length < 2) {
    errors.name = 'Employee name must be at least 2 characters.';
  }

  if (!input.email.trim() || !EMAIL_REGEX.test(input.email.trim())) {
    errors.email = 'Enter a valid employee email address.';
  }

  if (input.role !== 'Admin' && input.role !== 'Consultant') {
    errors.role = 'Role must be Admin or Consultant.';
  }

  return errors;
}

export function computeMonthlyGrowthData(
  clients: Client[],
  referenceDate: string
): Array<{ month: string; newClients: number; completed: number }> {
  const refParts = referenceDate.split('-').map(Number);
  const baseYear = refParts[0] || new Date().getFullYear();
  const baseMonthIndex = (refParts[1] ? refParts[1] - 1 : new Date().getMonth());
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  const buckets: Array<{ key: string; month: string; newClients: number; completed: number }> = [];
  for (let offset = -5; offset <= 0; offset += 1) {
    const dt = new Date(Date.UTC(baseYear, baseMonthIndex + offset, 1));
    const ym = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
    buckets.push({
      key: ym,
      month: monthNames[dt.getUTCMonth()],
      newClients: 0,
      completed: 0,
    });
  }

  for (const client of clients) {
    if (client.archived) continue;
    const ym = client.dateAdded.slice(0, 7);
    const bucket = buckets.find((b) => b.key === ym);
    if (bucket) {
      bucket.newClients += 1;
      if (client.status === 'Completed') {
        bucket.completed += 1;
      }
    }
  }

  return buckets.map(({ month, newClients, completed }) => ({
    month,
    newClients,
    completed,
  }));
}

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  inAppDueToday: true,
  inAppOverdue: true,
  inAppNewAssignedClient: true,
  inAppPendingDocuments: true,
  emailEnabled: false,
  emailDueToday: true,
  emailOverdue: true,
  emailNewAssignedClient: true,
  emailPendingDocuments: true,
  documentReminderAfterDays: 0,
};

export function mergeNotificationPreferences(
  raw?: Partial<NotificationPreferences> | null
): NotificationPreferences {
  const days = Number(raw?.documentReminderAfterDays);
  return {
    inAppDueToday: raw?.inAppDueToday ?? DEFAULT_NOTIFICATION_PREFERENCES.inAppDueToday,
    inAppOverdue: raw?.inAppOverdue ?? DEFAULT_NOTIFICATION_PREFERENCES.inAppOverdue,
    inAppNewAssignedClient:
      raw?.inAppNewAssignedClient ?? DEFAULT_NOTIFICATION_PREFERENCES.inAppNewAssignedClient,
    inAppPendingDocuments:
      raw?.inAppPendingDocuments ?? DEFAULT_NOTIFICATION_PREFERENCES.inAppPendingDocuments,
    emailEnabled: raw?.emailEnabled ?? DEFAULT_NOTIFICATION_PREFERENCES.emailEnabled,
    emailDueToday: raw?.emailDueToday ?? DEFAULT_NOTIFICATION_PREFERENCES.emailDueToday,
    emailOverdue: raw?.emailOverdue ?? DEFAULT_NOTIFICATION_PREFERENCES.emailOverdue,
    emailNewAssignedClient:
      raw?.emailNewAssignedClient ?? DEFAULT_NOTIFICATION_PREFERENCES.emailNewAssignedClient,
    emailPendingDocuments:
      raw?.emailPendingDocuments ?? DEFAULT_NOTIFICATION_PREFERENCES.emailPendingDocuments,
    documentReminderAfterDays: Number.isFinite(days)
      ? Math.max(0, Math.min(30, Math.round(days)))
      : DEFAULT_NOTIFICATION_PREFERENCES.documentReminderAfterDays,
  };
}

export function normalizeTimeZone(timeZone?: string): string {
  const candidate = timeZone?.trim() || 'UTC';
  try {
    new Intl.DateTimeFormat('en-CA', { timeZone: candidate }).format(new Date());
    return candidate;
  } catch {
    return 'UTC';
  }
}

export function getOrgTodayDate(timeZone?: string, now: Date = new Date()): string {
  const tz = normalizeTimeZone(timeZone);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

export function getOrgNowTime(timeZone?: string, now: Date = new Date()): string {
  const tz = normalizeTimeZone(timeZone);
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: tz,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const hour = parts.find((p) => p.type === 'hour')?.value ?? '00';
  const minute = parts.find((p) => p.type === 'minute')?.value ?? '00';
  return `${hour}:${minute}`;
}

export function getOrgTimestampLabel(timeZone?: string, now: Date = new Date()): string {
  return `${getOrgTodayDate(timeZone, now)} ${getOrgNowTime(timeZone, now)}`;
}

export function addDaysToIsoDate(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

export function daysBetweenIsoDates(fromIsoDate: string, toIsoDate: string): number {
  const [y1, m1, d1] = fromIsoDate.split('-').map(Number);
  const [y2, m2, d2] = toIsoDate.split('-').map(Number);
  if (!y1 || !m1 || !d1 || !y2 || !m2 || !d2) return 0;
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((t2 - t1) / 86400000);
}

export interface FollowUpCompletionErrors {
  outcome?: string;
  outcomeNotes?: string;
}

export function validateFollowUpCompletion(input: {
  outcome: string;
  outcomeNotes: string;
}): FollowUpCompletionErrors {
  const errors: FollowUpCompletionErrors = {};
  if (
    !input.outcome ||
    !(FOLLOW_UP_OUTCOMES as readonly string[]).includes(input.outcome)
  ) {
    errors.outcome = 'Select a follow-up outcome before completing.';
  }
  if (input.outcomeNotes.trim().length > BLUEPRINT_LIMITS.outcomeNotes) {
    errors.outcomeNotes = `Outcome notes must be ${BLUEPRINT_LIMITS.outcomeNotes} characters or fewer.`;
  }
  return errors;
}

function stableShortHash(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

export function buildNotificationDedupeId(
  category: NotificationCategory,
  recipientUid: string,
  entityId: string,
  orgDate: string
): string {
  const prefixMap: Record<NotificationCategory, string> = {
    followup_due_today: 'ntf_due',
    followup_overdue: 'ntf_ovr',
    assigned_client: 'ntf_asg',
    pending_document: 'ntf_doc',
    system: 'ntf_sys',
  };
  const raw = `${recipientUid}|${entityId}|${orgDate}`;
  const cleanEntity = entityId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24);
  const cleanDate = orgDate.replace(/[^a-zA-Z0-9_-]/g, '');
  return `${prefixMap[category]}_${cleanEntity}_${cleanDate}_${stableShortHash(raw)}`.slice(0, 120);
}

export interface NotificationCandidate {
  id: string;
  dedupeKey: string;
  recipientUid: string;
  category: NotificationCategory;
  entityId: string;
  orgDate: string;
  title: string;
  description: string;
  targetSection: NotificationItem['targetSection'];
  createdAt: string;
  emailEligible: boolean;
}

export function buildAssignedClientNotificationCandidate(params: {
  recipientUid: string;
  clientId: string;
  clientName: string;
  serviceType: string;
  targetCountry: string;
  orgTimeZone?: string;
  isReassignment?: boolean;
  preferences?: NotificationPreferences;
  now?: Date;
}): NotificationCandidate {
  const now = params.now ?? new Date();
  const orgDate = getOrgTodayDate(params.orgTimeZone, now);
  const createdAt = getOrgTimestampLabel(params.orgTimeZone, now);
  const dedupeKey = buildNotificationDedupeId(
    'assigned_client',
    params.recipientUid,
    params.clientId,
    orgDate
  );
  const prefs = params.preferences ?? DEFAULT_NOTIFICATION_PREFERENCES;

  return {
    id: dedupeKey,
    dedupeKey,
    recipientUid: params.recipientUid,
    category: 'assigned_client',
    entityId: params.clientId,
    orgDate,
    title: clampText(
      params.isReassignment
        ? `Client reassigned to you: ${params.clientName}`
        : `New client assigned: ${params.clientName}`,
      BLUEPRINT_LIMITS.notificationTitle
    ),
    description: clampText(
      `${params.serviceType} · ${params.targetCountry}. Review intake details and schedule an initial follow-up.`,
      BLUEPRINT_LIMITS.notificationDescription
    ),
    targetSection: 'clients',
    createdAt,
    emailEligible: prefs.emailEnabled && prefs.emailNewAssignedClient,
  };
}

export function buildNotificationCandidates(params: {
  orgTimeZone?: string;
  recipientUid: string;
  clients: Client[];
  followUps: FollowUp[];
  documents: DocumentItem[];
  preferences: NotificationPreferences;
  existingNotifications: NotificationItem[];
  now?: Date;
}): NotificationCandidate[] {
  const now = params.now ?? new Date();
  const orgDate = getOrgTodayDate(params.orgTimeZone, now);
  const createdAt = getOrgTimestampLabel(params.orgTimeZone, now);
  const clientMap = new Map(params.clients.map((c) => [c.id, c]));

  const existingKeys = new Set<string>();
  for (const n of params.existingNotifications) {
    existingKeys.add(n.id);
    if (n.dedupeKey) existingKeys.add(n.dedupeKey);
  }

  const candidates: NotificationCandidate[] = [];
  const pushUnique = (cand: NotificationCandidate) => {
    if (existingKeys.has(cand.id) || existingKeys.has(cand.dedupeKey)) return;
    existingKeys.add(cand.id);
    candidates.push(cand);
  };

  // 1. Follow-ups due today & 2. Overdue follow-ups
  for (const fu of params.followUps) {
    if (fu.completed) continue;
    if (fu.assignedToUid !== params.recipientUid) continue;
    const client = clientMap.get(fu.clientId);
    if (client?.archived) continue;
    const clientName = client?.fullName ?? 'Client';

    if (fu.dueDate === orgDate && params.preferences.inAppDueToday) {
      const id = buildNotificationDedupeId(
        'followup_due_today',
        params.recipientUid,
        fu.id,
        orgDate
      );
      pushUnique({
        id,
        dedupeKey: id,
        recipientUid: params.recipientUid,
        category: 'followup_due_today',
        entityId: fu.id,
        orgDate,
        title: clampText(`Follow-up due today: ${fu.title}`, BLUEPRINT_LIMITS.notificationTitle),
        description: clampText(
          `${clientName} · ${fu.dueTime} (${fu.type})`,
          BLUEPRINT_LIMITS.notificationDescription
        ),
        targetSection: 'followups',
        createdAt,
        emailEligible: params.preferences.emailEnabled && params.preferences.emailDueToday,
      });
    } else if (fu.dueDate < orgDate && params.preferences.inAppOverdue) {
      const overdueDays = Math.max(1, daysBetweenIsoDates(fu.dueDate, orgDate));
      const id = buildNotificationDedupeId(
        'followup_overdue',
        params.recipientUid,
        fu.id,
        orgDate
      );
      pushUnique({
        id,
        dedupeKey: id,
        recipientUid: params.recipientUid,
        category: 'followup_overdue',
        entityId: fu.id,
        orgDate,
        title: clampText(`Overdue follow-up: ${fu.title}`, BLUEPRINT_LIMITS.notificationTitle),
        description: clampText(
          `${clientName} · Due ${fu.dueDate} (${overdueDays}d overdue). Reschedule or complete with outcome.`,
          BLUEPRINT_LIMITS.notificationDescription
        ),
        targetSection: 'followups',
        createdAt,
        emailEligible: params.preferences.emailEnabled && params.preferences.emailOverdue,
      });
    }
  }

  // 3. Pending document reminders (grouped per assigned client to avoid spam)
  if (params.preferences.inAppPendingDocuments) {
    const threshold = params.preferences.documentReminderAfterDays;
    for (const client of params.clients) {
      if (client.archived) continue;
      if (client.assignedConsultantUid !== params.recipientUid) continue;
      if (client.status === 'Completed' || client.status === 'Rejected / Closed') continue;
      const summary = summarizeClientDocuments(client.id, params.documents);
      const actionableDocs = summary.missingDocuments.filter((d) => {
        const ageDays = daysBetweenIsoDates(d.updatedAt, orgDate);
        return ageDays >= threshold || d.status === 'Rejected';
      });
      if (actionableDocs.length === 0) continue;

      const id = buildNotificationDedupeId(
        'pending_document',
        params.recipientUid,
        client.id,
        orgDate
      );
      const previewNames = actionableDocs
        .slice(0, 2)
        .map((d) => `${d.name} (${d.status})`)
        .join(', ');
      const extraCount = actionableDocs.length > 2 ? ` +${actionableDocs.length - 2} more` : '';

      pushUnique({
        id,
        dedupeKey: id,
        recipientUid: params.recipientUid,
        category: 'pending_document',
        entityId: client.id,
        orgDate,
        title: clampText(
          `Pending documents for ${client.fullName}`,
          BLUEPRINT_LIMITS.notificationTitle
        ),
        description: clampText(
          `${actionableDocs.length} item${actionableDocs.length === 1 ? '' : 's'} pending: ${previewNames}${extraCount}.`,
          BLUEPRINT_LIMITS.notificationDescription
        ),
        targetSection: 'documents',
        createdAt,
        emailEligible: params.preferences.emailEnabled && params.preferences.emailPendingDocuments,
      });
    }
  }

  return candidates;
}


