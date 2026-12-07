import { useCallback, useEffect, useState } from 'react';
import {
  BASELINE_METRIC_OFFSETS,
  INITIAL_CLIENTS,
  INITIAL_DOCUMENTS,
  INITIAL_FOLLOWUPS,
  INITIAL_NOTIFICATIONS,
  INITIAL_SETTINGS,
  INITIAL_TEAM,
  INITIAL_TEMPLATES,
} from '../data/seedData';
import {
  AppSettings,
  Client,
  ClientFormInput,
  DocumentItem,
  DocumentStatus,
  FollowUp,
  FollowUpFormInput,
  MessageTemplate,
  NotificationItem,
  PipelineStage,
  TeamMember,
} from '../types/crm';

const STORAGE_KEY = 'clientchase_crm_state_v1';

interface PersistedState {
  clients: Client[];
  followUps: FollowUp[];
  documents: DocumentItem[];
  templates: MessageTemplate[];
  team: TeamMember[];
  settings: AppSettings;
  notifications: NotificationItem[];
  activeUserEmail: string;
}

function getDefaultState(): PersistedState {
  return {
    clients: INITIAL_CLIENTS,
    followUps: INITIAL_FOLLOWUPS,
    documents: INITIAL_DOCUMENTS,
    templates: INITIAL_TEMPLATES,
    team: INITIAL_TEAM,
    settings: INITIAL_SETTINGS,
    notifications: INITIAL_NOTIFICATIONS,
    activeUserEmail: INITIAL_TEAM[0].email,
  };
}

function loadState(): PersistedState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultState();
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    const defaults = getDefaultState();
    return {
      clients: Array.isArray(parsed.clients) ? parsed.clients : defaults.clients,
      followUps: Array.isArray(parsed.followUps) ? parsed.followUps : defaults.followUps,
      documents: Array.isArray(parsed.documents) ? parsed.documents : defaults.documents,
      templates: Array.isArray(parsed.templates) ? parsed.templates : defaults.templates,
      team: Array.isArray(parsed.team) ? parsed.team : defaults.team,
      settings: parsed.settings ? { ...defaults.settings, ...parsed.settings } : defaults.settings,
      notifications: Array.isArray(parsed.notifications)
        ? parsed.notifications
        : defaults.notifications,
      activeUserEmail:
        typeof parsed.activeUserEmail === 'string'
          ? parsed.activeUserEmail
          : defaults.activeUserEmail,
    };
  } catch {
    return getDefaultState();
  }
}

export function useCrmStore() {
  const [state, setState] = useState<PersistedState>(() => loadState());

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors in restricted environments
    }
  }, [state]);

  const addClient = useCallback((input: ClientFormInput): Client => {
    const today = state.settings.defaultReferenceDate;
    const newClient: Client = {
      id: `cl-${Date.now().toString(36)}`,
      fullName: input.fullName.trim(),
      email: input.email.trim(),
      phone: input.phone.trim(),
      serviceType: input.serviceType,
      assignedConsultant: input.assignedConsultant,
      status: input.status,
      dateAdded: today,
      targetCountry: input.targetCountry.trim(),
      notes: input.notes.trim(),
    };

    const starterDocs: DocumentItem[] = [
      {
        id: `doc-${Date.now().toString(36)}-1`,
        clientId: newClient.id,
        name: 'Valid Passport Copy',
        status: 'Requested',
        updatedAt: today,
      },
      {
        id: `doc-${Date.now().toString(36)}-2`,
        clientId: newClient.id,
        name: 'Qualification / Resume',
        status: 'Not Requested',
        updatedAt: today,
      },
    ];

    setState((prev) => ({
      ...prev,
      clients: [newClient, ...prev.clients],
      documents: [...prev.documents, ...starterDocs],
      notifications: [
        {
          id: `not-${Date.now().toString(36)}`,
          title: `New client added: ${newClient.fullName}`,
          description: `${newClient.serviceType} (${newClient.targetCountry}) assigned to ${newClient.assignedConsultant}.`,
          targetSection: 'clients',
          read: false,
          createdAt: `${today} Now`,
        },
        ...prev.notifications,
      ],
    }));

    return newClient;
  }, [state.settings.defaultReferenceDate]);

  const updateClient = useCallback((id: string, input: ClientFormInput) => {
    setState((prev) => ({
      ...prev,
      clients: prev.clients.map((c) =>
        c.id === id
          ? {
              ...c,
              fullName: input.fullName.trim(),
              email: input.email.trim(),
              phone: input.phone.trim(),
              serviceType: input.serviceType,
              assignedConsultant: input.assignedConsultant,
              status: input.status,
              targetCountry: input.targetCountry.trim(),
              notes: input.notes.trim(),
            }
          : c
      ),
    }));
  }, []);

  const updateClientStage = useCallback((id: string, status: PipelineStage) => {
    setState((prev) => ({
      ...prev,
      clients: prev.clients.map((c) => (c.id === id ? { ...c, status } : c)),
    }));
  }, []);

  const deleteClient = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      clients: prev.clients.filter((c) => c.id !== id),
      followUps: prev.followUps.filter((f) => f.clientId !== id),
      documents: prev.documents.filter((d) => d.clientId !== id),
    }));
  }, []);

  const addFollowUp = useCallback((input: FollowUpFormInput) => {
    const newItem: FollowUp = {
      id: `fu-${Date.now().toString(36)}`,
      clientId: input.clientId,
      title: input.title.trim(),
      dueDate: input.dueDate,
      dueTime: input.dueTime,
      type: input.type,
      assignedTo: input.assignedTo,
      completed: false,
      notes: input.notes.trim(),
    };
    setState((prev) => ({
      ...prev,
      followUps: [newItem, ...prev.followUps],
    }));
  }, []);

  const updateFollowUp = useCallback((id: string, input: FollowUpFormInput) => {
    setState((prev) => ({
      ...prev,
      followUps: prev.followUps.map((f) =>
        f.id === id
          ? {
              ...f,
              clientId: input.clientId,
              title: input.title.trim(),
              dueDate: input.dueDate,
              dueTime: input.dueTime,
              type: input.type,
              assignedTo: input.assignedTo,
              notes: input.notes.trim(),
            }
          : f
      ),
    }));
  }, []);

  const toggleFollowUpComplete = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      followUps: prev.followUps.map((f) =>
        f.id === id
          ? {
              ...f,
              completed: !f.completed,
              completedAt: !f.completed ? prev.settings.defaultReferenceDate : undefined,
            }
          : f
      ),
    }));
  }, []);

  const rescheduleFollowUp = useCallback((id: string, dueDate: string, dueTime?: string) => {
    setState((prev) => ({
      ...prev,
      followUps: prev.followUps.map((f) =>
        f.id === id
          ? {
              ...f,
              dueDate,
              dueTime: dueTime ?? f.dueTime,
              completed: false,
              completedAt: undefined,
            }
          : f
      ),
    }));
  }, []);

  const deleteFollowUp = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      followUps: prev.followUps.filter((f) => f.id !== id),
    }));
  }, []);

  const updateDocumentStatus = useCallback((docId: string, status: DocumentStatus) => {
    setState((prev) => ({
      ...prev,
      documents: prev.documents.map((d) =>
        d.id === docId
          ? { ...d, status, updatedAt: prev.settings.defaultReferenceDate }
          : d
      ),
    }));
  }, []);

  const addClientDocument = useCallback(
    (clientId: string, name: string, status: DocumentStatus = 'Requested') => {
      const trimmed = name.trim();
      if (!trimmed) return;
      setState((prev) => ({
        ...prev,
        documents: [
          ...prev.documents,
          {
            id: `doc-${Date.now().toString(36)}`,
            clientId,
            name: trimmed,
            status,
            updatedAt: prev.settings.defaultReferenceDate,
          },
        ],
      }));
    },
    []
  );

  const deleteClientDocument = useCallback((docId: string) => {
    setState((prev) => ({
      ...prev,
      documents: prev.documents.filter((d) => d.id !== docId),
    }));
  }, []);

  const saveTemplate = useCallback(
    (template: Omit<MessageTemplate, 'updatedAt'>) => {
      setState((prev) => {
        const exists = prev.templates.some((t) => t.id === template.id);
        const updated: MessageTemplate = {
          ...template,
          updatedAt: prev.settings.defaultReferenceDate,
        };
        return {
          ...prev,
          templates: exists
            ? prev.templates.map((t) => (t.id === template.id ? updated : t))
            : [...prev.templates, updated],
        };
      });
    },
    []
  );

  const deleteTemplate = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      templates: prev.templates.filter((t) => t.id !== id),
    }));
  }, []);

  const addTeamMember = useCallback((member: Omit<TeamMember, 'id'>) => {
    setState((prev) => ({
      ...prev,
      team: [
        ...prev.team,
        {
          ...member,
          id: `tm-${Date.now().toString(36)}`,
        },
      ],
    }));
  }, []);

  const updateTeamMember = useCallback((id: string, patch: Partial<TeamMember>) => {
    setState((prev) => ({
      ...prev,
      team: prev.team.map((m) => (m.id === id ? { ...m, ...patch } : m)),
    }));
  }, []);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  }, []);

  const markNotificationRead = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  }, []);

  const setActiveUserEmail = useCallback((email: string) => {
    setState((prev) => ({ ...prev, activeUserEmail: email }));
  }, []);

  const resetDemoData = useCallback(() => {
    const defaults = getDefaultState();
    setState(defaults);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(defaults));
    } catch {
      // Ignore
    }
  }, []);

  return {
    ...state,
    baselineOffsets: BASELINE_METRIC_OFFSETS,
    addClient,
    updateClient,
    updateClientStage,
    deleteClient,
    addFollowUp,
    updateFollowUp,
    toggleFollowUpComplete,
    rescheduleFollowUp,
    deleteFollowUp,
    updateDocumentStatus,
    addClientDocument,
    deleteClientDocument,
    saveTemplate,
    deleteTemplate,
    addTeamMember,
    updateTeamMember,
    updateSettings,
    markNotificationRead,
    markAllNotificationsRead,
    setActiveUserEmail,
    resetDemoData,
  };
}
