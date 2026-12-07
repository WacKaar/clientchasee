import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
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
  canViewAllOrgClients,
  DEFAULT_CONSULTANT_PERMISSIONS,
  FULL_PERMISSIONS,
  RbacActor,
} from './src/utils/crmLogic';
import { Client, DocumentItem, FollowUp } from './src/types/crm';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const rulesText = fs.readFileSync(rulesPath, 'utf8');

test('firestore.rules implements default-deny, email verification gate, and atomic org/invite checks', () => {
  assert.match(rulesText, /match \/\{document=\*\*\} \{\s*allow read, write: if false;\s*\}/);
  assert.match(rulesText, /request\.auth\.token\.email_verified == true/);
  assert.match(rulesText, /function hasActiveMemberDoc\(orgId\)/);
  assert.match(rulesText, /get\(memberPath\(orgId, request\.auth\.uid\)\)\.data\.active == true/);
  assert.match(rulesText, /getAfter\(memberPath\(orgId, request\.auth\.uid\)\)\.data\.role == 'Owner'/);
  assert.match(rulesText, /getAfter\(\/databases\/\$\(database\)\/documents\/invites\/\$\(incoming\(\)\.inviteId\)\)\.data\.status == 'accepted'/);
  assert.match(rulesText, /existsAfter\(\/databases\/\$\(database\)\/documents\/organizations\/\$\(orgId\)\/clients\/\$\(incoming\(\)\.clientId\)\)/);
  assert.match(rulesText, /incoming\(\)\.ownerUid == existing\(\)\.ownerUid/);
  assert.match(rulesText, /incoming\(\)\.createdAt == existing\(\)\.createdAt/);
  assert.match(rulesText, /incoming\(\)\.updatedAt == request\.time/);
});

test('multi-organization isolation and multi-account role matrix across Org A and Org B', () => {
  const orgAOwner: RbacActor = {
    uid: 'owner-a',
    orgId: 'org-a',
    role: 'Owner',
    active: true,
    permissions: FULL_PERMISSIONS,
  };
  const orgAAdmin: RbacActor = {
    uid: 'admin-a',
    orgId: 'org-a',
    role: 'Admin',
    active: true,
    permissions: FULL_PERMISSIONS,
  };
  const orgAConsultantOwnOnly: RbacActor = {
    uid: 'cons-a1',
    orgId: 'org-a',
    role: 'Consultant',
    active: true,
    permissions: DEFAULT_CONSULTANT_PERMISSIONS,
  };
  const orgAConsultantReadOnlyAll: RbacActor = {
    uid: 'cons-a2',
    orgId: 'org-a',
    role: 'Consultant',
    active: true,
    permissions: {
      canViewAllClients: true,
      canEditClients: false,
      canDeleteClients: false,
      canManageFollowUps: false,
      canManageDocuments: false,
    },
  };
  const orgBOwner: RbacActor = {
    uid: 'owner-b',
    orgId: 'org-b',
    role: 'Owner',
    active: true,
    permissions: FULL_PERMISSIONS,
  };

  const orgAClient1: Client = {
    id: 'cl-a1',
    orgId: 'org-a',
    fullName: 'Alice Applicant',
    email: 'alice@example.com',
    phone: '+1 555 111 2222',
    serviceType: 'Student Visa',
    assignedConsultant: 'Consultant One',
    assignedConsultantUid: 'cons-a1',
    status: 'New Lead',
    dateAdded: '2026-12-01',
    targetCountry: 'Canada',
    notes: '',
  };
  const orgAClient2: Client = {
    ...orgAClient1,
    id: 'cl-a2',
    assignedConsultantUid: 'cons-a2',
  };
  const orgBClient1: Client = {
    ...orgAClient1,
    id: 'cl-b1',
    orgId: 'org-b',
    assignedConsultantUid: 'owner-b',
  };

  const orgAFollowUp2: FollowUp = {
    id: 'fu-a2',
    orgId: 'org-a',
    clientId: 'cl-a2',
    title: 'Call client',
    dueDate: '2026-12-04',
    dueTime: '10:00',
    type: 'Phone Call',
    assignedTo: 'Consultant Two',
    assignedToUid: 'cons-a2',
    completed: false,
    notes: '',
  };
  const orgADoc1: DocumentItem = {
    id: 'doc-a1',
    orgId: 'org-a',
    clientId: 'cl-a1',
    assignedConsultantUid: 'cons-a1',
    name: 'Passport',
    status: 'Requested',
    updatedAt: '2026-12-04',
    notes: '',
  };

  // Cross-org denial even for Owner of Org B
  assert.equal(canAccessClientRecord(orgBOwner, orgAClient1), false);
  assert.equal(canEditClientRecord(orgBOwner, orgAClient1), false);
  assert.equal(canDeleteClientRecord(orgBOwner, orgAClient1), false);
  assert.equal(canManageFollowUpRecord(orgBOwner, orgAFollowUp2), false);
  assert.equal(canManageDocumentRecord(orgBOwner, orgADoc1), false);

  // Org A Owner vs Admin vs Consultants
  assert.equal(canAccessClientRecord(orgAOwner, orgAClient1), true);
  assert.equal(canAccessClientRecord(orgAAdmin, orgAClient2), true);
  assert.equal(canAccessClientRecord(orgAOwner, orgBClient1), false);

  assert.equal(canAssignMemberRoles(orgAOwner), true);
  assert.equal(canAssignMemberRoles(orgAAdmin), false);
  assert.equal(canManageTeam(orgAAdmin), true);
  assert.equal(canManageOrganization(orgAAdmin), true);
  assert.equal(canManageOrganization(orgAConsultantOwnOnly), false);
  assert.equal(canManageTemplates(orgAConsultantOwnOnly), false);

  // Consultant own-only scope
  assert.equal(canViewAllOrgClients(orgAConsultantOwnOnly), false);
  assert.equal(canAccessClientRecord(orgAConsultantOwnOnly, orgAClient1), true);
  assert.equal(canAccessClientRecord(orgAConsultantOwnOnly, orgAClient2), false);
  assert.equal(canDeleteClientRecord(orgAConsultantOwnOnly, orgAClient1), false);
  assert.equal(canManageDocumentRecord(orgAConsultantOwnOnly, orgADoc1), true);
  assert.equal(canManageFollowUpRecord(orgAConsultantOwnOnly, orgAFollowUp2), false);

  // Read-only consultant viewing all org clients cannot mutate
  assert.equal(canViewAllOrgClients(orgAConsultantReadOnlyAll), true);
  assert.equal(canAccessClientRecord(orgAConsultantReadOnlyAll, orgAClient1), true);
  assert.equal(canEditClientRecord(orgAConsultantReadOnlyAll, orgAClient1), false);
  assert.equal(canManageFollowUpRecord(orgAConsultantReadOnlyAll, orgAFollowUp2), false);
  assert.equal(canManageDocumentRecord(orgAConsultantReadOnlyAll, orgADoc1), false);
});

test('firestore.rules enforces client activity immutability, safe logoUrl, archive fields, and recipient notification rules', () => {
  // Activity subcollection rules
  assert.match(rulesText, /function canLogClientActivity\(orgId, assignedUid\)/);
  assert.match(rulesText, /match \/activities\/\{activityId\}/);
  assert.match(rulesText, /allow update: if false;/);
  assert.match(rulesText, /function isValidClientActivity\(data\)/);
  assert.match(rulesText, /existsAfter\(clientPath\(orgId, clientId\)\)/);

  // Archive fields on client updates
  assert.match(rulesText, /'archived'/);
  assert.match(rulesText, /'archivedAt'/);

  // Safe image URL validation for logoUrl
  assert.match(rulesText, /data\.logoUrl\.matches\('\^data:image\/\(png\|jpeg\|webp\);base64/);

  // Recipient validation on notification creation
  assert.match(rulesText, /exists\(memberPath\(orgId, incoming\(\)\.recipientUid\)\)/);
  assert.match(rulesText, /incoming\(\)\.recipientUid == request\.auth\.uid\s+\|\|\s+canCreateOrgClient\(orgId, incoming\(\)\.recipientUid\)/);
});

