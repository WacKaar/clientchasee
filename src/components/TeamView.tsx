import { useState } from 'react';
import {
  MailPlus,
  Shield,
  SlidersHorizontal,
  Trash2,
  UserCheck,
  UserMinus,
  X,
} from 'lucide-react';
import {
  Client,
  FollowUp,
  InviteFormInput,
  MemberPermissions,
  OrganizationInvite,
  OrganizationMember,
} from '../types/crm';
import {
  DEFAULT_CONSULTANT_PERMISSIONS,
  FULL_PERMISSIONS,
  validateInviteForm,
} from '../utils/crmLogic';
import { InitialsAvatar } from './StatusLabel';

interface TeamViewProps {
  members: OrganizationMember[];
  invites: OrganizationInvite[];
  currentMember: OrganizationMember;
  clients: Client[];
  followUps: FollowUp[];
  canManageTeam: boolean;
  canAssignRoles: boolean;
  onInviteMember: (input: InviteFormInput) => Promise<void>;
  onRevokeInvite: (inviteId: string) => Promise<void>;
  onDeleteInvite: (inviteId: string) => Promise<void>;
  onUpdateMember: (memberUid: string, patch: Partial<OrganizationMember>) => Promise<void>;
  onRemoveMember: (memberUid: string) => void;
  onValidationError?: (message: string) => void;
}

const PERMISSION_LABELS: Array<{
  key: keyof MemberPermissions;
  label: string;
  description: string;
}> = [
  {
    key: 'canViewAllClients',
    label: 'View all organization clients',
    description: 'Otherwise limited to clients assigned directly to this consultant.',
  },
  {
    key: 'canEditClients',
    label: 'Create & edit client records',
    description: 'Allows creating clients and moving pipeline stages.',
  },
  {
    key: 'canDeleteClients',
    label: 'Delete client records',
    description: 'Allows permanently deleting accessible client files.',
  },
  {
    key: 'canManageFollowUps',
    label: 'Manage follow-up tasks',
    description: 'Schedule, edit, reschedule, and complete follow-ups.',
  },
  {
    key: 'canManageDocuments',
    label: 'Manage document checklists',
    description: 'Add, review, approve, or reject client documents.',
  },
];

export function TeamView({
  members,
  invites,
  currentMember,
  clients,
  followUps,
  canManageTeam,
  canAssignRoles,
  onInviteMember,
  onRevokeInvite,
  onDeleteInvite,
  onUpdateMember,
  onRemoveMember,
  onValidationError,
}: TeamViewProps) {
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<OrganizationMember | null>(null);

  // Invite form state
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'Admin' | 'Consultant'>('Consultant');
  const [jobTitle, setJobTitle] = useState('Migration Consultant');
  const [specialty, setSpecialty] = useState('');
  const [permissions, setPermissions] = useState<MemberPermissions>(
    DEFAULT_CONSULTANT_PERMISSIONS
  );
  const [inviteError, setInviteError] = useState('');
  const [busy, setBusy] = useState(false);

  // Edit member form state
  const [editRole, setEditRole] = useState<'Admin' | 'Consultant'>('Consultant');
  const [editJobTitle, setEditJobTitle] = useState('');
  const [editSpecialty, setEditSpecialty] = useState('');
  const [editPermissions, setEditPermissions] = useState<MemberPermissions>(
    DEFAULT_CONSULTANT_PERMISSIONS
  );

  const openInviteModal = () => {
    setName('');
    setEmail('');
    setRole('Consultant');
    setJobTitle('Migration Consultant');
    setSpecialty('');
    setPermissions({ ...DEFAULT_CONSULTANT_PERMISSIONS });
    setInviteError('');
    setInviteModalOpen(true);
  };

  const openEditPermissions = (member: OrganizationMember) => {
    setEditingMember(member);
    setEditRole(member.role === 'Admin' ? 'Admin' : 'Consultant');
    setEditJobTitle(member.jobTitle || member.role);
    setEditSpecialty(member.specialty || '');
    setEditPermissions({ ...member.permissions });
  };

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateInviteForm({ name, email, role });
    const firstError = Object.values(validation)[0];
    if (firstError) {
      setInviteError(firstError);
      onValidationError?.(firstError);
      return;
    }

    const normalized = email.trim().toLowerCase();
    if (members.some((m) => m.email.toLowerCase() === normalized)) {
      const msg = 'A team member with this email is already part of this organization.';
      setInviteError(msg);
      onValidationError?.(msg);
      return;
    }

    setInviteError('');
    setBusy(true);
    try {
      await onInviteMember({
        name: name.trim(),
        email: normalized,
        role: canAssignRoles ? role : 'Consultant',
        jobTitle: jobTitle.trim() || (role === 'Admin' ? 'Operations Admin' : 'Migration Consultant'),
        specialty: specialty.trim() || 'General Visas',
        permissions: role === 'Admin' ? FULL_PERMISSIONS : permissions,
      });
      setInviteModalOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveMemberEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMember) return;
    setBusy(true);
    try {
      const patch: Partial<OrganizationMember> = {
        jobTitle: editJobTitle.trim() || editingMember.jobTitle,
        specialty: editSpecialty.trim() || editingMember.specialty,
        permissions:
          editingMember.role === 'Owner' || (canAssignRoles && editRole === 'Admin')
            ? FULL_PERMISSIONS
            : editPermissions,
      };
      if (canAssignRoles && editingMember.role !== 'Owner') {
        patch.role = editRole;
      }
      await onUpdateMember(editingMember.uid, patch);
      setEditingMember(null);
    } finally {
      setBusy(false);
    }
  };

  const pendingInvites = invites.filter((inv) => inv.status === 'pending');

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-bold tracking-tight text-slate-900">
            Team Management
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Invite employees with individual logins, assign Admin or Consultant roles, and manage
            access permissions.
          </p>
        </div>

        {canManageTeam ? (
          <button
            type="button"
            onClick={openInviteModal}
            className="h-9 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap self-start sm:self-auto"
          >
            <MailPlus className="w-4 h-4" />
            Invite Team Member
          </button>
        ) : (
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 border border-slate-200 text-xs font-medium text-slate-700 self-start">
            <Shield className="w-3.5 h-3.5 text-slate-500" />
            View-only directory
          </div>
        )}
      </div>

      {/* Team Members Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {members.map((member) => {
          const clientCount = clients.filter(
            (c) =>
              c.assignedConsultantUid === member.uid || c.assignedConsultant === member.name
          ).length;
          const openFollowUps = followUps.filter(
            (f) =>
              (f.assignedToUid === member.uid || f.assignedTo === member.name) && !f.completed
          ).length;

          const canToggleStatus =
            member.role !== 'Owner' &&
            member.uid !== currentMember.uid &&
            (currentMember.role === 'Owner' ||
              (currentMember.role === 'Admin' && member.role === 'Consultant'));

          const canEditThisMember =
            member.uid !== currentMember.uid &&
            member.role !== 'Owner' &&
            (currentMember.role === 'Owner' ||
              (currentMember.role === 'Admin' && member.role === 'Consultant'));

          const canRemoveThisMember =
            currentMember.role === 'Owner' &&
            member.role !== 'Owner' &&
            member.uid !== currentMember.uid;

          return (
            <article
              key={member.uid}
              className={`bg-white border rounded-xl p-5 flex flex-col justify-between gap-4 ${
                member.active ? 'border-slate-200' : 'border-slate-200 bg-slate-50/70 opacity-85'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <InitialsAvatar name={member.name} size="lg" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-base font-display font-semibold text-slate-900 truncate">
                        {member.name}
                      </h2>
                      <span
                        className={`px-2 py-0.5 text-[11px] font-semibold rounded border ${
                          member.role === 'Owner'
                            ? 'bg-slate-900 text-white border-slate-900'
                            : member.role === 'Admin'
                            ? 'bg-blue-50 text-blue-700 border-blue-200'
                            : 'bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                      >
                        {member.role}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 truncate mt-0.5">
                      {member.jobTitle || member.role}
                    </p>
                    <p className="text-xs text-slate-400 truncate mt-0.5">{member.email}</p>
                  </div>
                </div>

                <span
                  className={`px-2.5 py-1 text-xs font-medium rounded-md border whitespace-nowrap ${
                    member.active
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-rose-50 text-rose-700 border-rose-200'
                  }`}
                >
                  {member.active ? 'Active' : 'Deactivated'}
                </span>
              </div>

              {/* Consultant Permissions summary */}
              {member.role === 'Consultant' && (
                <div className="text-[11px] text-slate-600 bg-slate-50 border border-slate-200/80 rounded-lg px-3 py-2 flex flex-wrap gap-x-3 gap-y-1">
                  <span>
                    Scope:{' '}
                    <strong className="text-slate-900">
                      {member.permissions.canViewAllClients ? 'All org clients' : 'Assigned clients only'}
                    </strong>
                  </span>
                  <span>·</span>
                  <span>
                    Edit: <strong className="text-slate-900">{member.permissions.canEditClients ? 'Yes' : 'No'}</strong>
                  </span>
                  <span>·</span>
                  <span>
                    Delete: <strong className="text-slate-900">{member.permissions.canDeleteClients ? 'Yes' : 'No'}</strong>
                  </span>
                </div>
              )}

              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                <div className="flex items-center gap-3 tabular-nums">
                  <span className="truncate max-w-[160px]">Specialty: {member.specialty}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    <strong className="text-slate-900">{clientCount}</strong> clients
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    <strong className="text-slate-900">{openFollowUps}</strong> tasks
                  </span>
                </div>

                {(canEditThisMember || canToggleStatus || canRemoveThisMember) && (
                  <div className="flex items-center gap-1.5">
                    {canEditThisMember && (
                      <button
                        type="button"
                        onClick={() => openEditPermissions(member)}
                        aria-label={`Edit role and permissions for ${member.name}`}
                        className="h-7 px-2.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 inline-flex items-center gap-1"
                      >
                        <SlidersHorizontal className="w-3 h-3" />
                        Permissions
                      </button>
                    )}
                    {canToggleStatus && (
                      <button
                        type="button"
                        onClick={() =>
                          void onUpdateMember(member.uid, { active: !member.active })
                        }
                        className={`h-7 px-2.5 rounded-md border text-xs font-medium inline-flex items-center gap-1 ${
                          member.active
                            ? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                            : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                        }`}
                      >
                        {member.active ? (
                          <>
                            <UserMinus className="w-3 h-3" />
                            Deactivate
                          </>
                        ) : (
                          <>
                            <UserCheck className="w-3 h-3" />
                            Activate
                          </>
                        )}
                      </button>
                    )}
                    {canRemoveThisMember && (
                      <button
                        type="button"
                        onClick={() => onRemoveMember(member.uid)}
                        aria-label={`Remove ${member.name}`}
                        className="h-7 px-2 rounded-md border border-rose-200 bg-white hover:bg-rose-50 text-rose-600 inline-flex items-center"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {/* Invitations Section */}
      {canManageTeam && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-display font-semibold text-slate-900">
                Employee Invitations ({pendingInvites.length} pending)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Invited staff sign in or register with their invited email address to join this
                organization automatically.
              </p>
            </div>
          </div>

          {invites.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              No invitations sent yet. Click &ldquo;Invite Team Member&rdquo; to add an employee.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {invites.map((inv) => (
                <div
                  key={inv.id}
                  className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-medium text-slate-900">{inv.name}</span>
                      <span className="px-2 py-0.5 text-[11px] font-medium rounded border border-slate-200 bg-slate-50 text-slate-700">
                        {inv.role}
                      </span>
                      <span
                        className={`px-2 py-0.5 text-[11px] font-medium rounded border capitalize ${
                          inv.status === 'pending'
                            ? 'bg-blue-50 text-blue-700 border-blue-200'
                            : inv.status === 'accepted'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-slate-100 text-slate-600 border-slate-200'
                        }`}
                      >
                        {inv.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {inv.email} · {inv.jobTitle} ({inv.specialty})
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {inv.status === 'pending' && (
                      <button
                        type="button"
                        onClick={() => void onRevokeInvite(inv.id)}
                        className="h-8 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700"
                      >
                        Revoke
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void onDeleteInvite(inv.id)}
                      aria-label={`Delete invite for ${inv.email}`}
                      className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Invite Employee Modal */}
      {inviteModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="invite-team-title"
        >
          <div className="bg-white border border-slate-200 rounded-xl shadow-xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 id="invite-team-title" className="text-base font-display font-semibold text-slate-900">
                Invite Team Member
              </h2>
              <button
                type="button"
                onClick={() => setInviteModalOpen(false)}
                aria-label="Close invite modal"
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleInviteSubmit} noValidate className="p-6 space-y-4 overflow-y-auto">
              {inviteError && <p className="text-xs text-rose-600">{inviteError}</p>}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="inv-name" className="block text-xs font-medium text-slate-700 mb-1">
                    Full Name *
                  </label>
                  <input
                    id="inv-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Samuel Cho"
                    className="w-full h-9 px-3 text-sm rounded-lg border border-slate-200"
                  />
                </div>
                <div>
                  <label htmlFor="inv-email" className="block text-xs font-medium text-slate-700 mb-1">
                    Employee Login Email *
                  </label>
                  <input
                    id="inv-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="samuel.cho@company.com"
                    className="w-full h-9 px-3 text-sm rounded-lg border border-slate-200"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="inv-role" className="block text-xs font-medium text-slate-700 mb-1">
                    Access Role *
                  </label>
                  <select
                    id="inv-role"
                    value={role}
                    disabled={!canAssignRoles}
                    onChange={(e) => {
                      const next = e.target.value as 'Admin' | 'Consultant';
                      setRole(next);
                      setPermissions(
                        next === 'Admin'
                          ? { ...FULL_PERMISSIONS }
                          : { ...DEFAULT_CONSULTANT_PERMISSIONS }
                      );
                    }}
                    className="w-full h-9 px-3 text-sm rounded-lg border border-slate-200 bg-white disabled:bg-slate-50"
                  >
                    <option value="Consultant">Consultant</option>
                    {canAssignRoles && <option value="Admin">Admin</option>}
                  </select>
                </div>

                <div>
                  <label htmlFor="inv-title" className="block text-xs font-medium text-slate-700 mb-1">
                    Job Title
                  </label>
                  <input
                    id="inv-title"
                    type="text"
                    value={jobTitle}
                    onChange={(e) => setJobTitle(e.target.value)}
                    placeholder="Migration Consultant"
                    className="w-full h-9 px-3 text-sm rounded-lg border border-slate-200"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="inv-specialty" className="block text-xs font-medium text-slate-700 mb-1">
                  Visa / Service Specialty
                </label>
                <input
                  id="inv-specialty"
                  type="text"
                  value={specialty}
                  onChange={(e) => setSpecialty(e.target.value)}
                  placeholder="e.g. Study Permits & Scholarships"
                  className="w-full h-9 px-3 text-sm rounded-lg border border-slate-200"
                />
              </div>

              {role === 'Consultant' && (
                <div className="border border-slate-200 rounded-lg p-3.5 space-y-2.5 bg-slate-50/70">
                  <div className="text-xs font-semibold text-slate-900">
                    Consultant Permissions
                  </div>
                  {PERMISSION_LABELS.map((item) => (
                    <label key={item.key} className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={permissions[item.key]}
                        onChange={(e) =>
                          setPermissions({ ...permissions, [item.key]: e.target.checked })
                        }
                        className="w-4 h-4 mt-0.5 accent-blue-600 rounded"
                      />
                      <div>
                        <div className="text-xs font-medium text-slate-800">{item.label}</div>
                        <div className="text-[11px] text-slate-500">{item.description}</div>
                      </div>
                    </label>
                  ))}
                </div>
              )}

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setInviteModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-lg"
                >
                  {busy ? 'Sending Invite...' : 'Send Invitation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Member Role & Permissions Modal */}
      {editingMember && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-member-title"
        >
          <div className="bg-white border border-slate-200 rounded-xl shadow-xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 id="edit-member-title" className="text-base font-display font-semibold text-slate-900">
                Manage {editingMember.name}
              </h2>
              <button
                type="button"
                onClick={() => setEditingMember(null)}
                aria-label="Close member permissions modal"
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveMemberEdit} className="p-6 space-y-4 overflow-y-auto">
              {canAssignRoles && (
                <div>
                  <label htmlFor="edit-role" className="block text-xs font-medium text-slate-700 mb-1">
                    Organization Role
                  </label>
                  <select
                    id="edit-role"
                    value={editRole}
                    onChange={(e) => setEditRole(e.target.value as 'Admin' | 'Consultant')}
                    className="w-full h-9 px-3 text-sm rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="Consultant">Consultant</option>
                    <option value="Admin">Admin</option>
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="edit-job" className="block text-xs font-medium text-slate-700 mb-1">
                    Job Title
                  </label>
                  <input
                    id="edit-job"
                    type="text"
                    value={editJobTitle}
                    onChange={(e) => setEditJobTitle(e.target.value)}
                    className="w-full h-9 px-3 text-sm rounded-lg border border-slate-200"
                  />
                </div>
                <div>
                  <label htmlFor="edit-spec" className="block text-xs font-medium text-slate-700 mb-1">
                    Specialty
                  </label>
                  <input
                    id="edit-spec"
                    type="text"
                    value={editSpecialty}
                    onChange={(e) => setEditSpecialty(e.target.value)}
                    className="w-full h-9 px-3 text-sm rounded-lg border border-slate-200"
                  />
                </div>
              </div>

              {(editRole === 'Consultant' || !canAssignRoles) && (
                <div className="border border-slate-200 rounded-lg p-3.5 space-y-2.5 bg-slate-50/70">
                  <div className="text-xs font-semibold text-slate-900">
                    Consultant Permissions
                  </div>
                  {PERMISSION_LABELS.map((item) => (
                    <label key={item.key} className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editPermissions[item.key]}
                        onChange={(e) =>
                          setEditPermissions({ ...editPermissions, [item.key]: e.target.checked })
                        }
                        className="w-4 h-4 mt-0.5 accent-blue-600 rounded"
                      />
                      <div>
                        <div className="text-xs font-medium text-slate-800">{item.label}</div>
                        <div className="text-[11px] text-slate-500">{item.description}</div>
                      </div>
                    </label>
                  ))}
                </div>
              )}

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingMember(null)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-lg"
                >
                  {busy ? 'Saving...' : 'Save Permissions'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
