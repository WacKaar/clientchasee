import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AuthView } from './components/AuthView';
import { ClientDetailDrawer } from './components/ClientDetailDrawer';
import { ClientModal } from './components/ClientModal';
import { ClientsView } from './components/ClientsView';
import { ConfirmDialog } from './components/ConfirmDialog';
import { DashboardView } from './components/DashboardView';
import { DocumentsView } from './components/DocumentsView';
import { FollowUpOutcomeModal } from './components/FollowUpOutcomeModal';
import { FollowUpScheduleModal } from './components/FollowUpScheduleModal';
import { FollowUpsView } from './components/FollowUpsView';
import { OnboardingView } from './components/OnboardingView';
import { PipelineView } from './components/PipelineView';
import { ReportsView } from './components/ReportsView';
import { SettingsView } from './components/SettingsView';
import { Sidebar } from './components/Sidebar';
import { TeamView } from './components/TeamView';
import { TemplatesView } from './components/TemplatesView';
import { ToastContainer, ToastMessage } from './components/ToastContainer';
import { TopBar } from './components/TopBar';
import { useTenantCrm } from './hooks/useTenantCrm';
import {
  AppSettings,
  Client,
  ClientFormInput,
  DocumentStatus,
  FollowUp,
  FollowUpCompletionInput,
  FollowUpFormInput,
  InviteFormInput,
  MessageTemplate,
  NavSection,
  OrganizationMember,
  PipelineStage,
} from './types/crm';
import {
  canAssignMemberRoles,
  canDeleteClientRecord,
  canEditClientRecord,
  canManageDocumentRecord,
  canManageFollowUpRecord,
  canManageOrganization,
  canManageTeam,
  canManageTemplates,
  canViewAllOrgClients,
  categorizeFollowUps,
  computeDashboardMetrics,
  computeReportSummary,
  ZERO_BASELINE_OFFSETS,
} from './utils/crmLogic';

interface PendingConfirmation {
  title: string;
  message: string;
  confirmLabel: string;
  tone?: 'danger' | 'primary';
  onConfirm: () => void | Promise<void>;
}

function extractReadableError(err: unknown, fallback: string): string {
  if (!(err instanceof Error)) return fallback;
  try {
    const parsed = JSON.parse(err.message) as { error?: string; operationType?: string };
    if (parsed?.error) {
      if (parsed.error.includes('Missing or insufficient permissions')) {
        return `Permission denied: your role does not allow this ${parsed.operationType ?? 'action'}.`;
      }
      return parsed.error;
    }
  } catch {
    // Plain message
  }
  return err.message || fallback;
}

export default function App() {
  const store = useTenantCrm();
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');

  const [clientModalOpen, setClientModalOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);

  const [followUpModal, setFollowUpModal] = useState<{
    open: boolean;
    editing: FollowUp | null;
    presetClientId?: string;
    contextLabel?: string;
  }>({ open: false, editing: null });
  const [outcomeTarget, setOutcomeTarget] = useState<FollowUp | null>(null);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [confirmDialog, setConfirmDialog] = useState<PendingConfirmation | null>(null);
  const toastTimersRef = useRef<Record<string, number>>({});

  useEffect(() => {
    const timers = toastTimersRef.current;
    return () => {
      Object.values(timers).forEach((timerId) => window.clearTimeout(timerId));
    };
  }, []);

  const dismissToast = useCallback((id: string) => {
    const timerId = toastTimersRef.current[id];
    if (timerId) {
      window.clearTimeout(timerId);
      delete toastTimersRef.current[id];
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (variant: 'success' | 'error', message: string) => {
      const id = `toast-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, variant, message }]);
      toastTimersRef.current[id] = window.setTimeout(() => {
        dismissToast(id);
      }, 3800);
    },
    [dismissToast]
  );

  const notifySuccess = useCallback(
    (message: string) => pushToast('success', message),
    [pushToast]
  );

  const notifyError = useCallback(
    (message: string) => pushToast('error', message),
    [pushToast]
  );

  useEffect(() => {
    store.setObservedClientId(selectedClientId);
  }, [selectedClientId, store.setObservedClientId]);

  const referenceDate = store.settings.defaultReferenceDate;

  const activeClients = useMemo(
    () => store.clients.filter((c) => !c.archived),
    [store.clients]
  );

  const activeClientIds = useMemo(
    () => new Set(activeClients.map((c) => c.id)),
    [activeClients]
  );

  const categorizedFollowUps = useMemo(
    () => categorizeFollowUps(store.followUps, referenceDate),
    [store.followUps, referenceDate]
  );

  const activeCategorizedFollowUps = useMemo(
    () =>
      categorizeFollowUps(
        store.followUps.filter((f) => activeClientIds.has(f.clientId)),
        referenceDate
      ),
    [store.followUps, activeClientIds, referenceDate]
  );

  const dashboardMetrics = useMemo(
    () =>
      computeDashboardMetrics(
        store.clients,
        store.followUps,
        store.documents,
        referenceDate,
        ZERO_BASELINE_OFFSETS
      ),
    [store.clients, store.followUps, store.documents, referenceDate]
  );

  const reportSummary = useMemo(
    () =>
      computeReportSummary(
        store.clients,
        store.followUps,
        store.documents,
        store.team,
        referenceDate,
        ZERO_BASELINE_OFFSETS
      ),
    [store.clients, store.followUps, store.documents, store.team, referenceDate]
  );

  const selectedClient = store.clients.find((c) => c.id === selectedClientId) ?? null;

  const canCreateClients = canEditClientRecord(store.actor);
  const canEditAnyClient = canEditClientRecord(store.actor);
  const canDeleteAnyClient = Boolean(
    store.actor?.active &&
      (store.actor.role === 'Owner' ||
        store.actor.role === 'Admin' ||
        store.actor.permissions.canDeleteClients)
  );
  const canManageFollowUps = canManageFollowUpRecord(store.actor);
  const canManageDocuments = canManageDocumentRecord(store.actor);
  const canManageTpl = canManageTemplates(store.actor);
  const canManageTeamNow = canManageTeam(store.actor);
  const canAssignRolesNow = canAssignMemberRoles(store.actor);
  const canManageOrgNow = canManageOrganization(store.actor);
  const canAssignOtherConsultants = canViewAllOrgClients(store.actor);

  // Loading gate while auth / user profile / org membership are resolving
  if (!store.authReady || !store.profileReady || !store.orgDataReady) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <div className="bg-white border border-slate-200 rounded-xl px-6 py-5 shadow-xs flex items-center gap-3">
          <div className="w-5 h-5 rounded-full border-2 border-blue-600 border-t-transparent animate-spin" />
          <span className="text-sm font-medium text-slate-700">Loading ClientChase workspace...</span>
        </div>
      </div>
    );
  }

  // Auth gate (unauthenticated or unverified email)
  if (!store.authUser || !store.authUser.emailVerified) {
    return (
      <>
        <AuthView
          unverifiedUser={store.authUser}
          onRefreshVerification={store.refreshAuthToken}
        />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  // Onboarding / Invite acceptance gate (no active org membership yet)
  if (!store.organization || !store.currentMember || !store.currentMember.active) {
    return (
      <>
        <OnboardingView
          userEmail={store.authUser.email ?? ''}
          displayName={
            store.userProfile?.displayName ||
            store.authUser.displayName ||
            store.authUser.email?.split('@')[0] ||
            'Member'
          }
          deactivatedNotice={store.deactivatedNotice}
          pendingInvites={store.pendingInvitesForUser}
          onCreateOrganization={async (input, includeSampleData) => {
            await store.createOrganization(input, includeSampleData);
            notifySuccess(`Created organization "${input.name.trim()}".`);
          }}
          onAcceptInvite={async (invite) => {
            await store.acceptInvite(invite);
            notifySuccess(`Joined ${invite.orgName} as ${invite.role}.`);
          }}
          onLogout={store.logout}
        />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  const activeOrg = store.organization;
  const activeMember = store.currentMember;

  const handleOpenAddClient = () => {
    if (!canCreateClients) {
      notifyError('Your role does not have permission to create client records.');
      return;
    }
    setEditingClient(null);
    setClientModalOpen(true);
  };

  const handleOpenEditClient = (client: Client) => {
    if (!canEditClientRecord(store.actor, client)) {
      notifyError('Your role does not have permission to edit this client record.');
      return;
    }
    setEditingClient(client);
    setClientModalOpen(true);
  };

  const handleSaveClient = async (input: ClientFormInput, existingId?: string) => {
    try {
      if (existingId) {
        await store.updateClient(existingId, input);
        notifySuccess(`Updated client profile for ${input.fullName.trim()}.`);
      } else {
        const created = await store.addClient(input);
        notifySuccess(`Added new client ${created.fullName}.`);
      }
    } catch (err) {
      notifyError(extractReadableError(err, 'Unable to save client record.'));
    }
  };

  const requestArchiveClient = (client: Client) => {
    if (!canEditClientRecord(store.actor, client)) {
      notifyError('Your role does not have permission to archive this client record.');
      return;
    }
    setConfirmDialog({
      title: 'Archive Client Record',
      message: `Archive ${client.fullName}? They will be hidden from the active pipeline and dashboard metrics while preserving their follow-ups, documents, and activity history.`,
      confirmLabel: 'Archive Client',
      tone: 'primary',
      onConfirm: async () => {
        try {
          await store.archiveClient(client.id);
          setConfirmDialog(null);
          notifySuccess(`Archived client record for ${client.fullName}.`);
        } catch (err) {
          setConfirmDialog(null);
          notifyError(extractReadableError(err, 'Unable to archive client record.'));
        }
      },
    });
  };

  const handleRestoreClient = async (client: Client) => {
    if (!canEditClientRecord(store.actor, client)) {
      notifyError('Your role does not have permission to restore this client record.');
      return;
    }
    try {
      await store.restoreClient(client.id);
      notifySuccess(`Restored ${client.fullName} to active clients.`);
    } catch (err) {
      notifyError(extractReadableError(err, 'Unable to restore client record.'));
    }
  };

  const requestDeleteClient = (clientId: string) => {
    const client = store.clients.find((c) => c.id === clientId);
    if (client && !canDeleteClientRecord(store.actor, client)) {
      notifyError('Your role does not have permission to delete this client record.');
      return;
    }
    const displayName = client?.fullName ?? 'this client';
    setConfirmDialog({
      title: 'Delete Client Record',
      message: `Delete ${displayName} along with their follow-up tasks and tracked documents? This action cannot be undone.`,
      confirmLabel: 'Delete Client',
      tone: 'danger',
      onConfirm: async () => {
        try {
          await store.deleteClient(clientId);
          if (selectedClientId === clientId) {
            setSelectedClientId(null);
          }
          setConfirmDialog(null);
          notifySuccess(`Deleted client record for ${displayName}.`);
        } catch (err) {
          setConfirmDialog(null);
          notifyError(extractReadableError(err, 'Unable to delete client record.'));
        }
      },
    });
  };

  const handleMoveStage = async (clientId: string, newStage: PipelineStage) => {
    const client = store.clients.find((c) => c.id === clientId);
    if (client && client.status === newStage) return;
    if (client && !canEditClientRecord(store.actor, client)) {
      notifyError('Your role does not allow updating this client stage.');
      return;
    }
    try {
      await store.updateClientStage(clientId, newStage);
      notifySuccess(`Moved ${client?.fullName ?? 'client'} to "${newStage}".`);
    } catch (err) {
      notifyError(extractReadableError(err, 'Unable to update application stage.'));
    }
  };

  const handleOpenCreateFollowUp = (presetClientId?: string) => {
    if (!canManageFollowUps) {
      notifyError('Your role does not allow scheduling follow-ups.');
      return;
    }
    setFollowUpModal({
      open: true,
      editing: null,
      presetClientId,
    });
  };

  const handleOpenEditFollowUp = (item: FollowUp) => {
    if (!canManageFollowUpRecord(store.actor, item)) {
      notifyError('Your role does not allow editing this follow-up.');
      return;
    }
    setFollowUpModal({
      open: true,
      editing: item,
      presetClientId: item.clientId,
    });
  };

  const handleScheduleNextAfterCompleted = (item: FollowUp) => {
    if (!canManageFollowUps) {
      notifyError('Your role does not allow scheduling follow-ups.');
      return;
    }
    setFollowUpModal({
      open: true,
      editing: null,
      presetClientId: item.clientId,
      contextLabel: item.title,
    });
  };

  const handleSaveFollowUp = async (input: FollowUpFormInput, existingId?: string) => {
    if (existingId) {
      const item = store.followUps.find((f) => f.id === existingId);
      if (item && !canManageFollowUpRecord(store.actor, item)) {
        notifyError('Your role does not allow editing this follow-up.');
        return;
      }
      try {
        await store.updateFollowUp(existingId, input);
        notifySuccess(`Updated follow-up "${input.title.trim()}".`);
      } catch (err) {
        notifyError(extractReadableError(err, 'Unable to update follow-up.'));
      }
    } else {
      if (!canManageFollowUps) {
        notifyError('Your role does not allow managing follow-ups.');
        return;
      }
      try {
        await store.addFollowUp(input);
        notifySuccess(`Scheduled follow-up "${input.title.trim()}".`);
      } catch (err) {
        notifyError(extractReadableError(err, 'Unable to schedule follow-up.'));
      }
    }
  };

  const handleRequestCompleteFollowUp = (item: FollowUp) => {
    if (!canManageFollowUpRecord(store.actor, item)) {
      notifyError('Your role does not allow completing this follow-up.');
      return;
    }
    setOutcomeTarget(item);
  };

  const handleCompleteFollowUpWithOutcome = async (
    item: FollowUp,
    completion: FollowUpCompletionInput,
    scheduleNextAfter: boolean
  ) => {
    if (!canManageFollowUpRecord(store.actor, item)) {
      notifyError('Your role does not allow updating this follow-up.');
      return;
    }
    try {
      await store.completeFollowUpWithOutcome(item.id, completion);
      notifySuccess(`Completed follow-up "${item.title}" (${completion.outcome}).`);
      if (scheduleNextAfter) {
        setFollowUpModal({
          open: true,
          editing: null,
          presetClientId: item.clientId,
          contextLabel: item.title,
        });
      }
    } catch (err) {
      notifyError(extractReadableError(err, 'Unable to complete follow-up.'));
    }
  };

  const handleReopenFollowUp = async (id: string) => {
    const item = store.followUps.find((f) => f.id === id);
    if (item && !canManageFollowUpRecord(store.actor, item)) {
      notifyError('Your role does not allow updating this follow-up.');
      return;
    }
    try {
      await store.toggleFollowUpComplete(id);
      if (item) {
        notifySuccess(`Reopened follow-up "${item.title}".`);
      }
    } catch (err) {
      notifyError(extractReadableError(err, 'Unable to reopen follow-up.'));
    }
  };

  const handleRescheduleFollowUp = async (id: string, newDate: string, newTime?: string) => {
    const item = store.followUps.find((f) => f.id === id);
    if (item && !canManageFollowUpRecord(store.actor, item)) {
      notifyError('Your role does not allow rescheduling this follow-up.');
      return;
    }
    try {
      await store.rescheduleFollowUp(id, newDate, newTime);
      notifySuccess(`Rescheduled "${item?.title ?? 'follow-up'}" to ${newDate}.`);
    } catch (err) {
      notifyError(extractReadableError(err, 'Unable to reschedule follow-up.'));
    }
  };

  const requestDeleteFollowUp = (id: string) => {
    const item = store.followUps.find((f) => f.id === id);
    if (item && !canManageFollowUpRecord(store.actor, item)) {
      notifyError('Your role does not allow deleting this follow-up.');
      return;
    }
    const title = item?.title ?? 'this follow-up task';
    setConfirmDialog({
      title: 'Delete Follow-up Task',
      message: `Delete "${title}"? This action cannot be undone.`,
      confirmLabel: 'Delete Task',
      onConfirm: async () => {
        try {
          await store.deleteFollowUp(id);
          setConfirmDialog(null);
          notifySuccess(`Deleted follow-up "${title}".`);
        } catch (err) {
          setConfirmDialog(null);
          notifyError(extractReadableError(err, 'Unable to delete follow-up.'));
        }
      },
    });
  };

  const handleUpdateDocumentStatus = async (docId: string, status: DocumentStatus) => {
    const docItem = store.documents.find((d) => d.id === docId);
    if (docItem && !canManageDocumentRecord(store.actor, docItem)) {
      notifyError('Your role does not allow updating document statuses.');
      return;
    }
    try {
      await store.updateDocumentStatus(docId, status);
      notifySuccess(`Updated "${docItem?.name ?? 'document'}" status to ${status}.`);
    } catch (err) {
      notifyError(extractReadableError(err, 'Unable to update document status.'));
    }
  };

  const handleAddClientDocument = async (
    clientId: string,
    name: string,
    status: DocumentStatus
  ) => {
    if (!canManageDocuments) {
      notifyError('Your role does not allow adding client documents.');
      return;
    }
    try {
      await store.addClientDocument(clientId, name, status);
      notifySuccess(`Added document "${name.trim()}" (${status}).`);
    } catch (err) {
      notifyError(extractReadableError(err, 'Unable to add document.'));
    }
  };

  const requestDeleteDocument = (docId: string) => {
    const docItem = store.documents.find((d) => d.id === docId);
    if (docItem && !canManageDocumentRecord(store.actor, docItem)) {
      notifyError('Your role does not allow removing documents.');
      return;
    }
    const docName = docItem?.name ?? 'this document';
    setConfirmDialog({
      title: 'Delete Document Item',
      message: `Remove "${docName}" from the client's document checklist?`,
      confirmLabel: 'Delete Document',
      onConfirm: async () => {
        try {
          await store.deleteClientDocument(docId);
          setConfirmDialog(null);
          notifySuccess(`Removed document "${docName}".`);
        } catch (err) {
          setConfirmDialog(null);
          notifyError(extractReadableError(err, 'Unable to remove document.'));
        }
      },
    });
  };

  const handleSaveTemplate = async (template: Omit<MessageTemplate, 'updatedAt'>) => {
    if (!canManageTpl) {
      notifyError('Only Owners and Admins can edit message templates.');
      return;
    }
    const exists = store.templates.some((t) => t.id === template.id);
    try {
      await store.saveTemplate(template);
      notifySuccess(
        exists ? `Saved template "${template.name}".` : `Created template "${template.name}".`
      );
    } catch (err) {
      notifyError(extractReadableError(err, 'Unable to save template.'));
    }
  };

  const requestDeleteTemplate = (id: string) => {
    if (!canManageTpl) {
      notifyError('Only Owners and Admins can delete message templates.');
      return;
    }
    if (store.templates.length <= 1) {
      notifyError('Keep at least one message template in the workspace.');
      return;
    }
    const tpl = store.templates.find((t) => t.id === id);
    const tplName = tpl?.name ?? 'this template';
    setConfirmDialog({
      title: 'Delete Message Template',
      message: `Delete template "${tplName}"? This action cannot be undone.`,
      confirmLabel: 'Delete Template',
      onConfirm: async () => {
        try {
          await store.deleteTemplate(id);
          setConfirmDialog(null);
          notifySuccess(`Deleted template "${tplName}".`);
        } catch (err) {
          setConfirmDialog(null);
          notifyError(extractReadableError(err, 'Unable to delete template.'));
        }
      },
    });
  };

  const handleInviteMember = async (input: InviteFormInput) => {
    try {
      await store.inviteTeamMember(input);
      notifySuccess(`Invitation created for ${input.email.trim().toLowerCase()} (${input.role}).`);
    } catch (err) {
      notifyError(extractReadableError(err, 'Unable to send invitation.'));
      throw err;
    }
  };

  const handleRevokeInvite = async (inviteId: string) => {
    try {
      await store.revokeInvite(inviteId);
      notifySuccess('Invitation revoked.');
    } catch (err) {
      notifyError(extractReadableError(err, 'Unable to revoke invitation.'));
    }
  };

  const handleDeleteInvite = async (inviteId: string) => {
    try {
      await store.deleteInvite(inviteId);
      notifySuccess('Invitation record deleted.');
    } catch (err) {
      notifyError(extractReadableError(err, 'Unable to delete invitation.'));
    }
  };

  const handleUpdateMember = async (memberUid: string, patch: Partial<OrganizationMember>) => {
    const member = store.members.find((m) => m.uid === memberUid);
    try {
      await store.updateTeamMember(memberUid, patch);
      notifySuccess(`Updated team access for ${member?.name ?? 'member'}.`);
    } catch (err) {
      notifyError(extractReadableError(err, 'Unable to update team member.'));
    }
  };

  const requestRemoveMember = (memberUid: string) => {
    const member = store.members.find((m) => m.uid === memberUid);
    if (!member) return;
    setConfirmDialog({
      title: 'Remove Team Member',
      message: `Remove ${member.name} (${member.email}) from ${activeOrg.name}? They will immediately lose access to all organization records.`,
      confirmLabel: 'Remove Member',
      onConfirm: async () => {
        try {
          await store.removeTeamMember(memberUid);
          setConfirmDialog(null);
          notifySuccess(`Removed ${member.name} from the organization.`);
        } catch (err) {
          setConfirmDialog(null);
          notifyError(extractReadableError(err, 'Unable to remove team member.'));
        }
      },
    });
  };

  const handleUpdateOrganization = async (
    patch: Partial<
      AppSettings & {
        name: string;
        businessEmail: string;
        businessPhone: string;
        country: string;
        timeZone: string;
        logoUrl: string;
      }
    >
  ) => {
    try {
      await store.updateOrganization(patch);
      notifySuccess('Saved organization settings.');
    } catch (err) {
      notifyError(extractReadableError(err, 'Unable to update organization settings.'));
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex">
      <Sidebar
        activeSection={activeSection}
        onNavigate={setActiveSection}
        dueFollowUpsCount={dashboardMetrics.followUpsDue}
        pendingDocumentsCount={dashboardMetrics.pendingDocuments}
        agencyName={activeOrg.name}
        logoUrl={activeOrg.logoUrl}
        userRole={activeMember.role}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          activeSection={activeSection}
          searchQuery={globalSearch}
          onSearchChange={setGlobalSearch}
          clients={activeClients}
          notifications={store.notifications}
          organizationName={activeOrg.name}
          currentMember={activeMember}
          canCreateClients={canCreateClients}
          onNavigate={setActiveSection}
          onSelectClient={(clientId) => setSelectedClientId(clientId)}
          onAddClientClick={handleOpenAddClient}
          onMarkNotificationRead={(id) => void store.markNotificationRead(id)}
          onMarkAllRead={() => void store.markAllNotificationsRead()}
          onSignOut={() => void store.logout()}
          onOpenMobileNav={() => setMobileNavOpen(true)}
        />

        <main className="flex-1 min-w-0 overflow-x-hidden p-4 sm:p-6 lg:p-8 max-w-[1600px] w-full mx-auto">
          {activeSection === 'dashboard' && (
            <DashboardView
              metrics={dashboardMetrics}
              clients={activeClients}
              categorizedFollowUps={activeCategorizedFollowUps}
              referenceDate={referenceDate}
              orgTimeZone={store.orgTimeZone}
              onNavigate={setActiveSection}
              onSelectClient={(clientId) => setSelectedClientId(clientId)}
              onRequestCompleteFollowUp={handleRequestCompleteFollowUp}
              onRescheduleToToday={(id) => void handleRescheduleFollowUp(id, referenceDate)}
            />
          )}

          {activeSection === 'clients' && (
            <ClientsView
              clients={store.clients}
              team={store.team}
              searchQuery={globalSearch}
              canCreate={canCreateClients}
              canEdit={canEditAnyClient}
              canDelete={canDeleteAnyClient}
              onSearchChange={setGlobalSearch}
              onAddClient={handleOpenAddClient}
              onEditClient={handleOpenEditClient}
              onArchiveClient={requestArchiveClient}
              onRestoreClient={(client) => void handleRestoreClient(client)}
              onViewClient={(clientId) => setSelectedClientId(clientId)}
              onDeleteClient={requestDeleteClient}
            />
          )}

          {activeSection === 'followups' && (
            <FollowUpsView
              clients={store.clients}
              team={store.team}
              categorized={categorizedFollowUps}
              referenceDate={referenceDate}
              orgTimeZone={store.orgTimeZone}
              orgNowTime={store.orgNowTime}
              canManage={canManageFollowUps}
              onOpenCreateModal={(clientId) => handleOpenCreateFollowUp(clientId)}
              onOpenEditModal={handleOpenEditFollowUp}
              onRequestComplete={handleRequestCompleteFollowUp}
              onReopenFollowUp={(id) => void handleReopenFollowUp(id)}
              onScheduleNextFollowUp={handleScheduleNextAfterCompleted}
              onReschedule={(id, date, time) => void handleRescheduleFollowUp(id, date, time)}
              onDelete={requestDeleteFollowUp}
              onSelectClient={(clientId) => setSelectedClientId(clientId)}
              onValidationError={notifyError}
            />
          )}

          {activeSection === 'documents' && (
            <DocumentsView
              clients={activeClients}
              documents={store.documents}
              canManage={canManageDocuments}
              onUpdateDocumentStatus={(docId, status) =>
                void handleUpdateDocumentStatus(docId, status)
              }
              onAddClientDocument={(clientId, name, status) =>
                void handleAddClientDocument(clientId, name, status)
              }
              onDeleteClientDocument={requestDeleteDocument}
              onSelectClient={(clientId) => setSelectedClientId(clientId)}
              onValidationError={notifyError}
            />
          )}

          {activeSection === 'applications' && (
            <PipelineView
              clients={activeClients}
              team={store.team}
              canEdit={canEditAnyClient}
              onMoveStage={(clientId, newStage) => void handleMoveStage(clientId, newStage)}
              onSelectClient={(clientId) => setSelectedClientId(clientId)}
            />
          )}

          {activeSection === 'templates' && (
            <TemplatesView
              templates={store.templates}
              clients={activeClients}
              followUps={store.followUps}
              documents={store.documents}
              canManage={canManageTpl}
              onSaveTemplate={(tpl) => void handleSaveTemplate(tpl)}
              onDeleteTemplate={requestDeleteTemplate}
              onNotifySuccess={notifySuccess}
              onValidationError={notifyError}
            />
          )}

          {activeSection === 'reports' && (
            <ReportsView
              clients={activeClients}
              report={reportSummary}
              onExportSuccess={notifySuccess}
            />
          )}

          {activeSection === 'team' && (
            <TeamView
              members={store.members}
              invites={store.orgInvites}
              currentMember={activeMember}
              clients={store.clients}
              followUps={store.followUps}
              canManageTeam={canManageTeamNow}
              canAssignRoles={canAssignRolesNow}
              onInviteMember={handleInviteMember}
              onRevokeInvite={handleRevokeInvite}
              onDeleteInvite={handleDeleteInvite}
              onUpdateMember={handleUpdateMember}
              onRemoveMember={requestRemoveMember}
              onValidationError={notifyError}
            />
          )}

          {activeSection === 'settings' && (
            <SettingsView
              organization={activeOrg}
              settings={store.settings}
              members={store.members}
              canManageOrg={canManageOrgNow}
              orgTimeZone={store.orgTimeZone}
              orgToday={store.orgToday}
              notificationPreferences={store.notificationPreferences}
              emailProviderStatus={store.emailProviderStatus}
              onUpdateOrganization={handleUpdateOrganization}
              onUpdateNotificationPreferences={store.updateNotificationPreferences}
              onRefreshEmailProviderStatus={store.refreshEmailProviderStatus}
              onSendTestEmail={store.sendTestNotificationEmail}
              onNavigate={setActiveSection}
              onNotifySuccess={notifySuccess}
              onValidationError={notifyError}
            />
          )}
        </main>
      </div>

      <ClientModal
        isOpen={clientModalOpen}
        editingClient={editingClient}
        serviceTypes={store.settings.serviceTypes}
        team={store.team}
        currentUserUid={activeMember.uid}
        currentUserName={activeMember.name}
        canAssignOtherConsultants={canAssignOtherConsultants}
        onClose={() => setClientModalOpen(false)}
        onSave={(input, existingId) => void handleSaveClient(input, existingId)}
        onValidationError={notifyError}
      />

      <FollowUpScheduleModal
        isOpen={followUpModal.open}
        editingFollowUp={followUpModal.editing}
        presetClientId={followUpModal.presetClientId}
        followUpContextLabel={followUpModal.contextLabel}
        clients={activeClients}
        team={store.team}
        referenceDate={referenceDate}
        orgTimeZone={store.orgTimeZone}
        defaultReminderDays={store.settings.defaultReminderDays}
        autoAssignFollowUps={store.settings.autoAssignFollowUps}
        canAssignOtherConsultants={canAssignOtherConsultants}
        currentUserUid={activeMember.uid}
        currentUserName={activeMember.name}
        onClose={() => setFollowUpModal({ open: false, editing: null })}
        onSave={(input, existingId) => handleSaveFollowUp(input, existingId)}
        onValidationError={notifyError}
      />

      <FollowUpOutcomeModal
        followUp={outcomeTarget}
        clientName={
          outcomeTarget
            ? store.clients.find((c) => c.id === outcomeTarget.clientId)?.fullName
            : undefined
        }
        onClose={() => setOutcomeTarget(null)}
        onComplete={handleCompleteFollowUpWithOutcome}
        onValidationError={notifyError}
      />

      <ClientDetailDrawer
        client={selectedClient}
        followUps={store.followUps}
        documents={store.documents}
        activities={store.clientActivities}
        canEditClient={selectedClient ? canEditClientRecord(store.actor, selectedClient) : false}
        canDeleteClient={selectedClient ? canDeleteClientRecord(store.actor, selectedClient) : false}
        canManageFollowUps={canManageFollowUps}
        canManageDocuments={canManageDocuments}
        onClose={() => setSelectedClientId(null)}
        onEdit={handleOpenEditClient}
        onArchive={requestArchiveClient}
        onRestore={(client) => void handleRestoreClient(client)}
        onDelete={requestDeleteClient}
        onStageChange={(clientId, stage) => void handleMoveStage(clientId, stage)}
        onScheduleFollowUp={(clientId) => handleOpenCreateFollowUp(clientId)}
        onRequestCompleteFollowUp={handleRequestCompleteFollowUp}
        onReopenFollowUp={(id) => void handleReopenFollowUp(id)}
        onScheduleNextFollowUp={handleScheduleNextAfterCompleted}
        onUpdateDocumentStatus={(docId, status) => void handleUpdateDocumentStatus(docId, status)}
      />

      <ConfirmDialog
        isOpen={confirmDialog !== null}
        title={confirmDialog?.title ?? ''}
        message={confirmDialog?.message ?? ''}
        confirmLabel={confirmDialog?.confirmLabel ?? 'Delete'}
        tone={confirmDialog?.tone}
        onConfirm={() => void confirmDialog?.onConfirm()}
        onCancel={() => setConfirmDialog(null)}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
