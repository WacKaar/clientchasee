export type NavSection =
  | 'dashboard'
  | 'clients'
  | 'followups'
  | 'documents'
  | 'applications'
  | 'templates'
  | 'reports'
  | 'team'
  | 'settings';

export type OrgRole = 'Owner' | 'Admin' | 'Consultant';

export interface MemberPermissions {
  canViewAllClients: boolean;
  canEditClients: boolean;
  canDeleteClients: boolean;
  canManageFollowUps: boolean;
  canManageDocuments: boolean;
}

export interface NotificationPreferences {
  inAppDueToday: boolean;
  inAppOverdue: boolean;
  inAppNewAssignedClient: boolean;
  inAppPendingDocuments: boolean;
  emailEnabled: boolean;
  emailDueToday: boolean;
  emailOverdue: boolean;
  emailNewAssignedClient: boolean;
  emailPendingDocuments: boolean;
  documentReminderAfterDays: number;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  orgId: string;
  role: OrgRole | 'Unassigned';
  notificationPreferences?: NotificationPreferences;
}

export interface Organization {
  id: string;
  name: string;
  businessEmail: string;
  businessPhone: string;
  country: string;
  timeZone: string;
  logoUrl: string;
  ownerUid: string;
  defaultReferenceDate: string;
  defaultReminderDays: number;
  autoAssignFollowUps: boolean;
  emailDigestEnabled: boolean;
  serviceTypes: string[];
}

export interface OrganizationMember {
  id: string;
  uid: string;
  orgId: string;
  name: string;
  email: string;
  role: OrgRole;
  jobTitle: string;
  specialty: string;
  active: boolean;
  permissions: MemberPermissions;
  inviteId: string;
  invitedByUid: string;
}

export type InviteStatus = 'pending' | 'accepted' | 'revoked';

export interface OrganizationInvite {
  id: string;
  orgId: string;
  orgName: string;
  email: string;
  name: string;
  role: 'Admin' | 'Consultant';
  jobTitle: string;
  specialty: string;
  permissions: MemberPermissions;
  status: InviteStatus;
  invitedByUid: string;
  acceptedUid: string;
}

export const PIPELINE_STAGES = [
  'New Lead',
  'Initial Assessment',
  'Assessment Positive',
  'Consultation Scheduled',
  'Agreement Pending',
  'Documents Pending',
  'Documentation in Progress',
  'Application Submitted',
  'Awaiting Decision',
  'Completed',
  'Rejected / Closed',
] as const;

export type PipelineStage = (typeof PIPELINE_STAGES)[number];

export const DOCUMENT_STATUSES = [
  'Not Requested',
  'Requested',
  'Received',
  'Under Review',
  'Approved',
  'Rejected',
] as const;

export type DocumentStatus = (typeof DOCUMENT_STATUSES)[number];

export const DEFAULT_SERVICE_TYPES = [
  'Skilled Migration',
  'Student Visa',
  'Work Permit',
  'Partner / Family Visa',
  'Business Innovation',
  'Permanent Residency',
  'Visitor Visa',
] as const;

export type FollowUpChannel = 'Phone Call' | 'Email' | 'Video Consultation' | 'WhatsApp';

export const FOLLOW_UP_OUTCOMES = [
  'Connected - Positive',
  'Connected - Action Required',
  'Left Voicemail / No Answer',
  'Reschedule Requested',
  'Documents Received',
  'Case Progressed',
  'No Further Action',
] as const;

export type FollowUpOutcome = (typeof FOLLOW_UP_OUTCOMES)[number] | '';

export interface Client {
  id: string;
  orgId?: string;
  fullName: string;
  email: string;
  phone: string;
  serviceType: string;
  assignedConsultant: string;
  assignedConsultantUid?: string;
  status: PipelineStage;
  dateAdded: string; // YYYY-MM-DD
  targetCountry: string;
  notes: string;
  archived?: boolean;
  archivedAt?: string;
  createdByUid?: string;
}

export type ClientActivityActionType =
  | 'client_created'
  | 'client_updated'
  | 'stage_changed'
  | 'client_archived'
  | 'client_restored'
  | 'followup_scheduled'
  | 'followup_rescheduled'
  | 'followup_completed'
  | 'document_added'
  | 'document_updated';

export interface ClientActivity {
  id: string;
  orgId: string;
  clientId: string;
  actorUid: string;
  actorName: string;
  actionType: ClientActivityActionType;
  summary: string;
  details: string;
  createdAt: string;
}

export interface FollowUp {
  id: string;
  orgId?: string;
  clientId: string;
  title: string;
  dueDate: string; // YYYY-MM-DD
  dueTime: string; // HH:mm
  type: FollowUpChannel;
  assignedTo: string;
  assignedToUid?: string;
  completed: boolean;
  completedAt?: string;
  completedTime?: string;
  outcome?: FollowUpOutcome;
  outcomeNotes?: string;
  nextFollowUpId?: string;
  notes: string;
  createdByUid?: string;
}

export interface FollowUpCompletionInput {
  outcome: Exclude<FollowUpOutcome, ''>;
  outcomeNotes: string;
  nextFollowUpId?: string;
}

export interface DocumentItem {
  id: string;
  orgId?: string;
  clientId: string;
  assignedConsultantUid?: string;
  name: string;
  status: DocumentStatus;
  updatedAt: string; // YYYY-MM-DD
  notes?: string;
  createdByUid?: string;
}

export interface MessageTemplate {
  id: string;
  orgId?: string;
  name: string;
  category: 'Initial Follow-up' | 'Document Reminder' | 'Consultation Reminder' | 'Application Update' | 'Custom';
  subject: string;
  body: string;
  updatedAt: string;
}

export interface TeamMember {
  id: string;
  uid?: string;
  orgId?: string;
  name: string;
  role: string;
  orgRole?: OrgRole;
  jobTitle?: string;
  email: string;
  specialty: string;
  active: boolean;
  permissions?: MemberPermissions;
}

export interface AppSettings {
  agencyName: string;
  contactEmail: string;
  businessPhone?: string;
  country?: string;
  timeZone?: string;
  logoUrl?: string;
  defaultReferenceDate: string;
  defaultReminderDays: number;
  autoAssignFollowUps: boolean;
  emailDigestEnabled: boolean;
  serviceTypes: string[];
}

export type NotificationCategory =
  | 'followup_due_today'
  | 'followup_overdue'
  | 'assigned_client'
  | 'pending_document'
  | 'system';

export type EmailDeliveryStatus = '' | 'not_configured' | 'sent' | 'failed' | 'disabled';

export interface NotificationItem {
  id: string;
  orgId?: string;
  title: string;
  description: string;
  targetSection: NavSection;
  read: boolean;
  recipientUid?: string;
  category?: NotificationCategory;
  entityId?: string;
  dedupeKey?: string;
  orgDate?: string;
  emailStatus?: EmailDeliveryStatus;
  createdAt: string;
}

export interface EmailProviderStatus {
  configured: boolean;
  provider: 'smtp' | 'resend' | 'none';
  fromAddress: string;
  message: string;
}

export interface ClientFormInput {
  fullName: string;
  email: string;
  phone: string;
  serviceType: string;
  assignedConsultant: string;
  assignedConsultantUid?: string;
  status: PipelineStage;
  targetCountry: string;
  notes: string;
}

export interface FollowUpFormInput {
  clientId: string;
  title: string;
  dueDate: string;
  dueTime: string;
  type: FollowUpChannel;
  assignedTo: string;
  assignedToUid?: string;
  notes: string;
}

export interface OrganizationFormInput {
  name: string;
  businessEmail: string;
  businessPhone: string;
  country: string;
  timeZone: string;
  logoUrl?: string;
}

export interface InviteFormInput {
  name: string;
  email: string;
  role: 'Admin' | 'Consultant';
  jobTitle: string;
  specialty: string;
  permissions: MemberPermissions;
}

export interface BaselineMetricOffsets {
  totalClientsOffset: number;
  newLeadsOffset: number;
  activeApplicationsOffset: number;
  followUpsDueOffset: number;
  pendingDocumentsOffset: number;
  completedCasesOffset: number;
  lostLeadsOffset: number;
  followUpsCompletedOffset: number;
  monthlyNewLeadsOffset: number;
}
