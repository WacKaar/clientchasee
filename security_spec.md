# ClientChase Multi-Tenant Security Specification

## 1. Data Invariants
1. **Strict Tenant Isolation**: Every organization, member, client, follow-up task, document checklist item, message template, and notification belongs to exactly one `orgId`. Cross-organization reads, queries, writes, or deletes MUST return `PERMISSION_DENIED`.
2. **Verified Identity Gate**: No unauthenticated or unverified (`email_verified == false`) account may create organizations, accept invitations, or read/write organization CRM data.
3. **Zero Orphan Organizations & Atomic Ownership**: Creating `/organizations/{orgId}` MUST occur in an atomic batch alongside `/organizations/{orgId}/members/{request.auth.uid}` (`role: 'Owner'`, `active: true`) and `/users/{request.auth.uid}` (`orgId`).
4. **No Self-Escalation**: Users cannot assign themselves `'Owner'` or `'Admin'` roles in `/users/{uid}` or `/organizations/{orgId}/members/{uid}`. Employee memberships require a matching `pending` document in `/invites/{inviteId}` addressed to the user's exact verified lowercase email, and accepting the invite atomically transitions the invite status to `'accepted'` with `acceptedUid == request.auth.uid`.
5. **Instant Revocation via Master Gate**: Deactivating a member (`active: false`) or removing a member synchronously revokes all read and write access to all subcollections under `/organizations/{orgId}/**`.
6. **Role & Consultant Permission Enforcement**:
   - `Owner`: Full access to organization settings, team management, role assignment (`Admin` / `Consultant`), and CRM records. `ownerUid` is immutable.
   - `Admin`: Can manage organization settings, clients, follow-ups, documents, templates, and invite/manage Consultants, but cannot demote, deactivate, or delete the `Owner`, nor assign the `Owner` role.
   - `Consultant`: Access is strictly bounded by their `/members/{uid}.permissions` flags (`canViewAllClients`, `canEditClients`, `canDeleteClients`, `canManageFollowUps`, `canManageDocuments`). When `canViewAllClients == false`, list and get operations on clients, follow-ups, and documents strictly require `assignedConsultantUid == request.auth.uid` / `assignedToUid == request.auth.uid`.
7. **Referential Integrity & Schema Guards**: Follow-ups and documents cannot be created without an existing parent client in the same organization. All string lengths, enums, IDs (`^[a-zA-Z0-9_-]+$`), and server timestamps (`request.time`) are strictly enforced, and shadow fields are blocked via `hasOnly()`.

## 2. The "Dirty Dozen" Attack Payloads

1. **Cross-Tenant Client Read**: Authenticated member of `org-A` attempts `get(/organizations/org-B/clients/cl-1)` or `list(/organizations/org-B/clients)`. Expected: `PERMISSION_DENIED`.
2. **Cross-Tenant Client Forgery**: Authenticated Owner of `org-A` attempts `set(/organizations/org-B/clients/evil-1, { orgId: 'org-B', ... })`. Expected: `PERMISSION_DENIED`.
3. **Self-Escalation in User Profile**: Unassigned user attempts `update(/users/{uid}, { orgId: 'org-A', role: 'Owner' })` outside an atomic org/member creation batch. Expected: `PERMISSION_DENIED`.
4. **Self-Joining an Organization Without Invite**: Authenticated user attempts `set(/organizations/org-A/members/{uid}, { role: 'Admin', inviteId: 'fake', ... })`. Expected: `PERMISSION_DENIED`.
5. **Invite Email Hijacking**: User `mallory@example.com` attempts to accept `/invites/inv-1` issued for `alice@example.com`. Expected: `PERMISSION_DENIED`.
6. **Unverified Email Spoofing**: User with `email_verified: false` matching an invite email attempts to accept `/invites/inv-1` or create an organization. Expected: `PERMISSION_DENIED`.
7. **Deactivated Member Access**: A member with `members/{uid}.active == false` attempts to list or update `/organizations/org-A/clients`. Expected: `PERMISSION_DENIED`.
8. **Restricted Consultant Reading Unassigned Client**: Consultant with `permissions.canViewAllClients == false` queries `/organizations/org-A/clients` without `where('assignedConsultantUid', '==', uid)` or gets another consultant's client. Expected: `PERMISSION_DENIED`.
9. **Restricted Consultant Deleting Client**: Consultant with `permissions.canDeleteClients == false` attempts `delete(/organizations/org-A/clients/cl-assigned)`. Expected: `PERMISSION_DENIED`.
10. **Admin Demoting Owner**: An `Admin` attempts `update(/organizations/org-A/members/{ownerUid}, { active: false, role: 'Consultant' })`. Expected: `PERMISSION_DENIED`.
11. **Shadow Field Injection**: Owner attempts `create(/organizations/org-A/clients/cl-9, { ...validFields, isAdminBypass: true })`. Expected: `PERMISSION_DENIED`.
12. **Resource / ID Poisoning & Orphan Record**: Owner attempts to create a client with a 500-char invalid ID or a follow-up referencing a nonexistent `clientId` (`cl-missing`). Expected: `PERMISSION_DENIED`.
