import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { INITIAL_TEMPLATES } from '../data/seedData';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import {
  dispatchEmailNotification,
  fetchEmailProviderStatus,
} from '../services/emailService';
import {
  AppSettings,
  Client,
  ClientActivity,
  ClientActivityActionType,
  ClientFormInput,
  DEFAULT_SERVICE_TYPES,
  DocumentItem,
  DocumentStatus,
  EmailDeliveryStatus,
  EmailProviderStatus,
  FollowUp,
  FollowUpCompletionInput,
  FollowUpFormInput,
  InviteFormInput,
  MessageTemplate,
  NotificationItem,
  NotificationPreferences,
  Organization,
  OrganizationFormInput,
  OrganizationInvite,
  OrganizationMember,
  OrgRole,
  PipelineStage,
  TeamMember,
  UserProfile,
} from '../types/crm';
import {
  BLUEPRINT_LIMITS,
  buildAssignedClientNotificationCandidate,
  buildNotificationCandidates,
  clampText,
  DEFAULT_NOTIFICATION_PREFERENCES,
  FULL_PERMISSIONS,
  getOrgNowTime,
  getOrgTimestampLabel,
  getOrgTodayDate,
  mergeNotificationPreferences,
  normalizeTimeZone,
  RbacActor,
  sanitizeSafeImageUrl,
} from '../utils/crmLogic';

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

export interface TenantCrmStore {
  authUser: User | null;
  authReady: boolean;
  profileReady: boolean;
  orgDataReady: boolean;
  userProfile: UserProfile | null;
  organization: Organization | null;
  currentMember: OrganizationMember | null;
  actor: RbacActor | null;
  deactivatedNotice: string | null;
  pendingInvitesForUser: OrganizationInvite[];
  orgInvites: OrganizationInvite[];
  members: OrganizationMember[];
  team: TeamMember[];
  clients: Client[];
  clientActivities: ClientActivity[];
  followUps: FollowUp[];
  documents: DocumentItem[];
  templates: MessageTemplate[];
  notifications: NotificationItem[];
  notificationPreferences: NotificationPreferences;
  emailProviderStatus: EmailProviderStatus;
  orgTimeZone: string;
  orgToday: string;
  orgNowTime: string;
  settings: AppSettings;

  setObservedClientId: (clientId: string | null) => void;
  refreshAuthToken: () => Promise<void>;
  refreshEmailProviderStatus: () => Promise<EmailProviderStatus>;
  logout: () => Promise<void>;
  createOrganization: (input: OrganizationFormInput, includeSampleData: boolean) => Promise<void>;
  acceptInvite: (invite: OrganizationInvite) => Promise<void>;
  inviteTeamMember: (input: InviteFormInput) => Promise<void>;
  revokeInvite: (inviteId: string) => Promise<void>;
  deleteInvite: (inviteId: string) => Promise<void>;
  updateOrganization: (patch: Partial<OrganizationFormInput & AppSettings>) => Promise<void>;
  updateNotificationPreferences: (prefs: NotificationPreferences) => Promise<void>;
  sendTestNotificationEmail: () => Promise<{ delivered: boolean; configured: boolean; error?: string }>;
  updateTeamMember: (memberUid: string, patch: Partial<OrganizationMember>) => Promise<void>;
  removeTeamMember: (memberUid: string) => Promise<void>;
  addClient: (input: ClientFormInput) => Promise<Client>;
  updateClient: (id: string, input: ClientFormInput) => Promise<void>;
  updateClientStage: (id: string, status: PipelineStage) => Promise<void>;
  archiveClient: (id: string) => Promise<void>;
  restoreClient: (id: string) => Promise<void>;
  deleteClient: (id: string) => Promise<void>;
  addFollowUp: (input: FollowUpFormInput) => Promise<FollowUp | null>;
  updateFollowUp: (id: string, input: FollowUpFormInput) => Promise<void>;
  completeFollowUpWithOutcome: (
    id: string,
    completion: FollowUpCompletionInput,
    nextFollowUp?: FollowUpFormInput
  ) => Promise<FollowUp | null>;
  toggleFollowUpComplete: (id: string) => Promise<void>;
  rescheduleFollowUp: (id: string, dueDate: string, dueTime?: string) => Promise<void>;
  deleteFollowUp: (id: string) => Promise<void>;
  addClientDocument: (clientId: string, name: string, status: DocumentStatus) => Promise<void>;
  updateDocumentStatus: (docId: string, status: DocumentStatus) => Promise<void>;
  deleteClientDocument: (docId: string) => Promise<void>;
  saveTemplate: (tpl: Omit<MessageTemplate, 'updatedAt'>) => Promise<void>;
  deleteTemplate: (id: string) => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
}

const DEFAULT_EMAIL_PROVIDER_STATUS: EmailProviderStatus = {
  configured: false,
  provider: 'none',
  fromAddress: '',
  message: 'Checking server email integration status...',
};

export function useTenantCrm(): TenantCrmStore {
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profileReady, setProfileReady] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);

  const [organization, setOrganization] = useState<Organization | null>(null);
  const [currentMember, setCurrentMember] = useState<OrganizationMember | null>(null);
  const [checkedOrgId, setCheckedOrgId] = useState<string>('');
  const [orgLoadedId, setOrgLoadedId] = useState<string>('');

  const [pendingInvitesForUser, setPendingInvitesForUser] = useState<OrganizationInvite[]>([]);
  const [orgInvites, setOrgInvites] = useState<OrganizationInvite[]>([]);
  const [members, setMembers] = useState<OrganizationMember[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [observedClientId, setObservedClientId] = useState<string | null>(null);
  const [clientActivities, setClientActivities] = useState<ClientActivity[]>([]);
  const [followUps, setFollowUps] = useState<FollowUp[]>([]);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [templates, setTemplates] = useState<MessageTemplate[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [emailProviderStatus, setEmailProviderStatus] = useState<EmailProviderStatus>(
    DEFAULT_EMAIL_PROVIDER_STATUS
  );
  const [emailStatusChecked, setEmailStatusChecked] = useState(false);
  const [clockTick, setClockTick] = useState(() => Date.now());
  const syncedNotificationIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setClockTick(Date.now());
    }, 60000);
    return () => window.clearInterval(timer);
  }, []);

  // 1. Auth state subscription
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthReady(true);
      if (!user) {
        setUserProfile(null);
        setProfileReady(true);
        setOrganization(null);
        setCurrentMember(null);
        setCheckedOrgId('');
        setOrgLoadedId('');
        setPendingInvitesForUser([]);
        setOrgInvites([]);
        setMembers([]);
        setClients([]);
        setObservedClientId(null);
        setClientActivities([]);
        setFollowUps([]);
        setDocuments([]);
        setTemplates([]);
        setNotifications([]);
      }
    });
    return () => unsub();
  }, []);

  // 2. Ensure & subscribe to /users/{uid} once verified
  useEffect(() => {
    if (!authReady || !authUser) return;
    if (!authUser.emailVerified || !authUser.email) {
      setProfileReady(true);
      setUserProfile(null);
      return;
    }

    let cancelled = false;
    setProfileReady(false);
    const userRef = doc(db, 'users', authUser.uid);

    const bootstrapUserDoc = async () => {
      try {
        const snap = await getDoc(userRef);
        if (!snap.exists() && !cancelled) {
          const fallbackName =
            authUser.displayName?.trim() || authUser.email!.split('@')[0] || 'Team Member';
          await setDoc(userRef, {
            uid: authUser.uid,
            email: clampText(authUser.email!.toLowerCase(), BLUEPRINT_LIMITS.email),
            displayName: clampText(fallbackName, BLUEPRINT_LIMITS.displayName),
            orgId: '',
            role: 'Unassigned',
            notificationPreferences: DEFAULT_NOTIFICATION_PREFERENCES,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        if (!cancelled) {
          handleFirestoreError(err, OperationType.WRITE, `users/${authUser.uid}`);
        }
      }
    };

    void bootstrapUserDoc();

    const unsub = onSnapshot(
      userRef,
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          setUserProfile({
            uid: String(d.uid),
            email: String(d.email),
            displayName: String(d.displayName),
            orgId: String(d.orgId ?? ''),
            role: (d.role ?? 'Unassigned') as UserProfile['role'],
            notificationPreferences: mergeNotificationPreferences(
              (d.notificationPreferences as Partial<NotificationPreferences> | undefined) ?? undefined
            ),
          });
        } else {
          setUserProfile(null);
        }
        setProfileReady(true);
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, `users/${authUser.uid}`);
      }
    );

    return () => {
      cancelled = true;
      unsub();
    };
  }, [authReady, authUser, authUser?.uid, authUser?.emailVerified]);

  const refreshEmailProviderStatus = useCallback(async (): Promise<EmailProviderStatus> => {
    const status = await fetchEmailProviderStatus();
    setEmailProviderStatus(status);
    setEmailStatusChecked(true);
    return status;
  }, []);

  useEffect(() => {
    if (!authReady || !authUser || !authUser.emailVerified) {
      setEmailProviderStatus(DEFAULT_EMAIL_PROVIDER_STATUS);
      setEmailStatusChecked(false);
      return;
    }
    let active = true;
    void fetchEmailProviderStatus().then((status) => {
      if (active) {
        setEmailProviderStatus(status);
        setEmailStatusChecked(true);
      }
    });
    return () => {
      active = false;
    };
  }, [authReady, authUser, authUser?.uid, authUser?.emailVerified]);

  const activeOrgId = userProfile?.orgId || '';

  // 3. Subscribe to current user's membership doc under active organization
  useEffect(() => {
    if (!authUser || !authUser.emailVerified || !activeOrgId) {
      setCurrentMember(null);
      setOrganization(null);
      setCheckedOrgId('');
      setOrgLoadedId('');
      return;
    }

    const memberRef = doc(db, 'organizations', activeOrgId, 'members', authUser.uid);

    const unsub = onSnapshot(
      memberRef,
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          setCurrentMember({
            id: snap.id,
            uid: String(d.uid),
            orgId: String(d.orgId),
            name: String(d.name),
            email: String(d.email),
            role: d.role as OrgRole,
            jobTitle: String(d.jobTitle ?? ''),
            specialty: String(d.specialty ?? ''),
            active: Boolean(d.active),
            permissions: {
              canViewAllClients: Boolean(d.permissions?.canViewAllClients),
              canEditClients: Boolean(d.permissions?.canEditClients),
              canDeleteClients: Boolean(d.permissions?.canDeleteClients),
              canManageFollowUps: Boolean(d.permissions?.canManageFollowUps),
              canManageDocuments: Boolean(d.permissions?.canManageDocuments),
            },
            inviteId: String(d.inviteId ?? ''),
            invitedByUid: String(d.invitedByUid ?? ''),
          });
        } else {
          setCurrentMember(null);
        }
        setCheckedOrgId(activeOrgId);
      },
      (err) => {
        handleFirestoreError(
          err,
          OperationType.GET,
          `organizations/${activeOrgId}/members/${authUser.uid}`
        );
      }
    );

    return () => unsub();
  }, [authUser, activeOrgId]);

  const isMemberActive = Boolean(currentMember && currentMember.active);

  // 4. Pending invites listener for current user's email when unassigned or inactive
  useEffect(() => {
    if (!authUser || !authUser.emailVerified || !authUser.email) {
      setPendingInvitesForUser([]);
      return;
    }
    if (activeOrgId && isMemberActive) {
      setPendingInvitesForUser([]);
      return;
    }

    const emailLower = authUser.email.toLowerCase();
    const invitesQ = query(collection(db, 'invites'), where('email', '==', emailLower));
    const unsub = onSnapshot(
      invitesQ,
      (snap) => {
        const items: OrganizationInvite[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              orgId: String(data.orgId),
              orgName: String(data.orgName),
              email: String(data.email),
              name: String(data.name),
              role: data.role as 'Admin' | 'Consultant',
              jobTitle: String(data.jobTitle ?? ''),
              specialty: String(data.specialty ?? ''),
              permissions: {
                canViewAllClients: Boolean(data.permissions?.canViewAllClients),
                canEditClients: Boolean(data.permissions?.canEditClients),
                canDeleteClients: Boolean(data.permissions?.canDeleteClients),
                canManageFollowUps: Boolean(data.permissions?.canManageFollowUps),
                canManageDocuments: Boolean(data.permissions?.canManageDocuments),
              },
              status: data.status as OrganizationInvite['status'],
              invitedByUid: String(data.invitedByUid),
              acceptedUid: String(data.acceptedUid ?? ''),
            };
          })
          .filter((inv) => inv.status === 'pending');
        setPendingInvitesForUser(items);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'invites');
      }
    );

    return () => unsub();
  }, [authUser, activeOrgId, isMemberActive]);

  // 5. Active Organization & Subcollections Subscriptions (strictly gated on active membership!)
  const canViewAll = Boolean(
    currentMember &&
      currentMember.active &&
      (currentMember.role === 'Owner' ||
        currentMember.role === 'Admin' ||
        currentMember.permissions.canViewAllClients)
  );
  const canManageTeamNow = Boolean(
    currentMember &&
      currentMember.active &&
      (currentMember.role === 'Owner' || currentMember.role === 'Admin')
  );

  useEffect(() => {
    if (!authUser || !authUser.emailVerified || !activeOrgId || !isMemberActive) {
      setOrganization(null);
      setMembers([]);
      setClients([]);
      setFollowUps([]);
      setDocuments([]);
      setTemplates([]);
      setNotifications([]);
      setOrgInvites([]);
      setOrgLoadedId('');
      return;
    }

    const unsubs: Array<() => void> = [];
    const uid = authUser.uid;

    // Org document
    const orgRef = doc(db, 'organizations', activeOrgId);
    unsubs.push(
      onSnapshot(
        orgRef,
        (snap) => {
          if (snap.exists()) {
            const d = snap.data();
            const tz = normalizeTimeZone(String(d.timeZone ?? 'UTC'));
            setOrganization({
              id: snap.id,
              name: String(d.name),
              businessEmail: String(d.businessEmail),
              businessPhone: String(d.businessPhone ?? ''),
              country: String(d.country ?? ''),
              timeZone: tz,
              logoUrl: sanitizeSafeImageUrl(String(d.logoUrl ?? '')),
              ownerUid: String(d.ownerUid),
              defaultReferenceDate: getOrgTodayDate(tz),
              defaultReminderDays: Number(d.defaultReminderDays ?? 3),
              autoAssignFollowUps: Boolean(d.autoAssignFollowUps ?? true),
              emailDigestEnabled: Boolean(d.emailDigestEnabled ?? true),
              serviceTypes: Array.isArray(d.serviceTypes)
                ? d.serviceTypes.map(String)
                : [...DEFAULT_SERVICE_TYPES],
            });
          } else {
            setOrganization(null);
          }
          setOrgLoadedId(activeOrgId);
        },
        (err) => handleFirestoreError(err, OperationType.GET, `organizations/${activeOrgId}`)
      )
    );

    // Members
    const membersPath = `organizations/${activeOrgId}/members`;
    unsubs.push(
      onSnapshot(
        query(collection(db, membersPath), where('orgId', '==', activeOrgId)),
        (snap) => {
          setMembers(
            snap.docs.map((d) => {
              const data = d.data();
              return {
                id: d.id,
                uid: String(data.uid),
                orgId: String(data.orgId),
                name: String(data.name),
                email: String(data.email),
                role: data.role as OrgRole,
                jobTitle: String(data.jobTitle ?? ''),
                specialty: String(data.specialty ?? ''),
                active: Boolean(data.active),
                permissions: {
                  canViewAllClients: Boolean(data.permissions?.canViewAllClients),
                  canEditClients: Boolean(data.permissions?.canEditClients),
                  canDeleteClients: Boolean(data.permissions?.canDeleteClients),
                  canManageFollowUps: Boolean(data.permissions?.canManageFollowUps),
                  canManageDocuments: Boolean(data.permissions?.canManageDocuments),
                },
                inviteId: String(data.inviteId ?? ''),
                invitedByUid: String(data.invitedByUid ?? ''),
              };
            })
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, membersPath)
      )
    );

    // Clients (rule-enforced scope: either all org clients or assigned to current consultant)
    const clientsPath = `organizations/${activeOrgId}/clients`;
    const clientsQ = canViewAll
      ? query(collection(db, clientsPath), where('orgId', '==', activeOrgId))
      : query(collection(db, clientsPath), where('assignedConsultantUid', '==', uid));
    unsubs.push(
      onSnapshot(
        clientsQ,
        (snap) => {
          const list: Client[] = snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              orgId: String(data.orgId),
              fullName: String(data.fullName),
              email: String(data.email),
              phone: String(data.phone),
              serviceType: String(data.serviceType),
              assignedConsultant: String(data.assignedConsultant),
              assignedConsultantUid: String(data.assignedConsultantUid),
              status: data.status as PipelineStage,
              dateAdded: String(data.dateAdded),
              targetCountry: String(data.targetCountry),
              notes: String(data.notes ?? ''),
              archived: Boolean(data.archived),
              archivedAt: data.archivedAt ? String(data.archivedAt) : undefined,
              createdByUid: String(data.createdByUid ?? ''),
            };
          });
          list.sort((a, b) => b.dateAdded.localeCompare(a.dateAdded));
          setClients(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, clientsPath)
      )
    );

    // FollowUps
    const followUpsPath = `organizations/${activeOrgId}/followUps`;
    const followUpsQ = canViewAll
      ? query(collection(db, followUpsPath), where('orgId', '==', activeOrgId))
      : query(collection(db, followUpsPath), where('assignedToUid', '==', uid));
    unsubs.push(
      onSnapshot(
        followUpsQ,
        (snap) => {
          setFollowUps(
            snap.docs.map((d) => {
              const data = d.data();
              return {
                id: d.id,
                orgId: String(data.orgId),
                clientId: String(data.clientId),
                title: String(data.title),
                dueDate: String(data.dueDate),
                dueTime: String(data.dueTime),
                type: data.type as FollowUp['type'],
                assignedTo: String(data.assignedTo),
                assignedToUid: String(data.assignedToUid),
                completed: Boolean(data.completed),
                completedAt: data.completedAt ? String(data.completedAt) : undefined,
                completedTime: data.completedTime ? String(data.completedTime) : undefined,
                outcome: (data.outcome ?? '') as FollowUp['outcome'],
                outcomeNotes: data.outcomeNotes ? String(data.outcomeNotes) : undefined,
                nextFollowUpId: data.nextFollowUpId ? String(data.nextFollowUpId) : undefined,
                notes: String(data.notes ?? ''),
                createdByUid: String(data.createdByUid ?? ''),
              };
            })
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, followUpsPath)
      )
    );

    // Documents
    const docsPath = `organizations/${activeOrgId}/documents`;
    const docsQ = canViewAll
      ? query(collection(db, docsPath), where('orgId', '==', activeOrgId))
      : query(collection(db, docsPath), where('assignedConsultantUid', '==', uid));
    unsubs.push(
      onSnapshot(
        docsQ,
        (snap) => {
          setDocuments(
            snap.docs.map((d) => {
              const data = d.data();
              return {
                id: d.id,
                orgId: String(data.orgId),
                clientId: String(data.clientId),
                assignedConsultantUid: String(data.assignedConsultantUid),
                name: String(data.name),
                status: data.status as DocumentStatus,
                updatedAt: String(data.updatedAt),
                notes: String(data.notes ?? ''),
                createdByUid: String(data.createdByUid ?? ''),
              };
            })
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, docsPath)
      )
    );

    // Templates
    const templatesPath = `organizations/${activeOrgId}/templates`;
    unsubs.push(
      onSnapshot(
        query(collection(db, templatesPath), where('orgId', '==', activeOrgId)),
        (snap) => {
          setTemplates(
            snap.docs.map((d) => {
              const data = d.data();
              return {
                id: d.id,
                orgId: String(data.orgId),
                name: String(data.name),
                category: data.category as MessageTemplate['category'],
                subject: String(data.subject),
                body: String(data.body),
                updatedAt: String(data.updatedAt),
              };
            })
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, templatesPath)
      )
    );

    // Notifications (scoped per recipientUid so every member safely reads their own alerts)
    const notifPath = `organizations/${activeOrgId}/notifications`;
    unsubs.push(
      onSnapshot(
        query(collection(db, notifPath), where('recipientUid', '==', uid)),
        (snap) => {
          const list: NotificationItem[] = snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              orgId: String(data.orgId),
              title: String(data.title),
              description: String(data.description ?? ''),
              targetSection: data.targetSection as NotificationItem['targetSection'],
              read: Boolean(data.read),
              recipientUid: data.recipientUid ? String(data.recipientUid) : undefined,
              category: data.category as NotificationItem['category'],
              entityId: data.entityId ? String(data.entityId) : undefined,
              dedupeKey: data.dedupeKey ? String(data.dedupeKey) : undefined,
              orgDate: data.orgDate ? String(data.orgDate) : undefined,
              emailStatus: (data.emailStatus ?? '') as EmailDeliveryStatus,
              createdAt: String(data.createdAt),
            };
          });
          list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
          setNotifications(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, notifPath)
      )
    );

    // Org invites (Owner/Admin only)
    if (canManageTeamNow) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'invites'), where('orgId', '==', activeOrgId)),
          (snap) => {
            setOrgInvites(
              snap.docs.map((d) => {
                const data = d.data();
                return {
                  id: d.id,
                  orgId: String(data.orgId),
                  orgName: String(data.orgName),
                  email: String(data.email),
                  name: String(data.name),
                  role: data.role as 'Admin' | 'Consultant',
                  jobTitle: String(data.jobTitle ?? ''),
                  specialty: String(data.specialty ?? ''),
                  permissions: {
                    canViewAllClients: Boolean(data.permissions?.canViewAllClients),
                    canEditClients: Boolean(data.permissions?.canEditClients),
                    canDeleteClients: Boolean(data.permissions?.canDeleteClients),
                    canManageFollowUps: Boolean(data.permissions?.canManageFollowUps),
                    canManageDocuments: Boolean(data.permissions?.canManageDocuments),
                  },
                  status: data.status as OrganizationInvite['status'],
                  invitedByUid: String(data.invitedByUid),
                  acceptedUid: String(data.acceptedUid ?? ''),
                };
              })
            );
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'invites')
        )
      );
    } else {
      setOrgInvites([]);
    }

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [authUser, activeOrgId, isMemberActive, canViewAll, canManageTeamNow]);

  // 5b. Subscribe to activity history for the currently inspected client
  useEffect(() => {
    if (!authUser || !authUser.emailVerified || !activeOrgId || !isMemberActive || !observedClientId) {
      setClientActivities([]);
      return;
    }

    const activitiesPath = `organizations/${activeOrgId}/clients/${observedClientId}/activities`;
    const activitiesQ = query(
      collection(db, activitiesPath),
      where('orgId', '==', activeOrgId),
      limit(100)
    );

    const unsub = onSnapshot(
      activitiesQ,
      (snap) => {
        const rows = snap.docs.map((d) => {
          const data = d.data();
          const serverSeconds =
            typeof data.createdServerAt?.seconds === 'number' ? data.createdServerAt.seconds : 0;
          return {
            item: {
              id: d.id,
              orgId: String(data.orgId),
              clientId: String(data.clientId),
              actorUid: String(data.actorUid),
              actorName: String(data.actorName),
              actionType: data.actionType as ClientActivityActionType,
              summary: String(data.summary),
              details: String(data.details ?? ''),
              createdAt: String(data.createdAt ?? ''),
            } satisfies ClientActivity,
            sortKey: `${serverSeconds.toString().padStart(12, '0')}_${String(data.createdAt ?? '')}`,
          };
        });
        rows.sort((a, b) => b.sortKey.localeCompare(a.sortKey));
        setClientActivities(rows.map((r) => r.item));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, activitiesPath);
      }
    );

    return () => unsub();
  }, [authUser, activeOrgId, isMemberActive, observedClientId]);

  const actor: RbacActor | null = useMemo(() => {
    if (!currentMember) return null;
    return {
      uid: currentMember.uid,
      orgId: currentMember.orgId,
      role: currentMember.role,
      active: currentMember.active,
      permissions: currentMember.permissions,
    };
  }, [currentMember]);

  const team: TeamMember[] = useMemo(
    () =>
      members.map((m) => ({
        id: m.uid,
        uid: m.uid,
        orgId: m.orgId,
        name: m.name,
        role: m.jobTitle || m.role,
        orgRole: m.role,
        jobTitle: m.jobTitle,
        email: m.email,
        specialty: m.specialty,
        active: m.active,
        permissions: m.permissions,
      })),
    [members]
  );

  const orgTimeZone = useMemo(
    () => normalizeTimeZone(organization?.timeZone),
    [organization?.timeZone]
  );

  const orgToday = useMemo(() => {
    void clockTick;
    return getOrgTodayDate(orgTimeZone);
  }, [orgTimeZone, clockTick]);

  const orgNowTime = useMemo(() => {
    void clockTick;
    return getOrgNowTime(orgTimeZone);
  }, [orgTimeZone, clockTick]);

  const notificationPreferences: NotificationPreferences = useMemo(
    () => mergeNotificationPreferences(userProfile?.notificationPreferences),
    [userProfile?.notificationPreferences]
  );

  const settings: AppSettings = useMemo(
    () => ({
      agencyName: organization?.name ?? 'ClientChase Workspace',
      contactEmail: organization?.businessEmail ?? authUser?.email ?? '',
      businessPhone: organization?.businessPhone ?? '',
      country: organization?.country ?? '',
      timeZone: orgTimeZone,
      logoUrl: organization?.logoUrl ?? '',
      defaultReferenceDate: orgToday,
      defaultReminderDays: organization?.defaultReminderDays ?? 3,
      autoAssignFollowUps: organization?.autoAssignFollowUps ?? true,
      emailDigestEnabled: organization?.emailDigestEnabled ?? true,
      serviceTypes: organization?.serviceTypes ?? [...DEFAULT_SERVICE_TYPES],
    }),
    [organization, authUser?.email, orgTimeZone, orgToday]
  );

  const memberChecked = !activeOrgId || checkedOrgId === activeOrgId;
  const orgLoaded = !activeOrgId || orgLoadedId === activeOrgId;

  const deactivatedNotice = useMemo(() => {
    if (!activeOrgId || !memberChecked) return null;
    if (currentMember && !currentMember.active) {
      return 'Your membership in this organization has been deactivated by an Owner or Admin. You can accept a pending invitation to another organization or create a new organization below.';
    }
    if (!currentMember) {
      return 'Your access to the previous organization is no longer active. Accept a pending invitation or create a new organization to continue.';
    }
    return null;
  }, [activeOrgId, memberChecked, currentMember]);

  const refreshAuthToken = useCallback(async () => {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    await auth.currentUser.getIdToken(true);
    setAuthUser({ ...auth.currentUser } as User);
  }, []);

  const logout = useCallback(async () => {
    await signOut(auth);
  }, []);

  const createOrganization = useCallback(
    async (input: OrganizationFormInput, includeSampleData: boolean) => {
      if (!authUser || !authUser.email) throw new Error('Sign in required.');
      const orgId = makeId('org');
      const orgTz = normalizeTimeZone(input.timeZone);
      const today = getOrgTodayDate(orgTz);
      const nowLabel = getOrgTimestampLabel(orgTz);
      const rawDisplayName =
        userProfile?.displayName || authUser.displayName || authUser.email.split('@')[0] || 'Owner';
      const displayName = clampText(
        rawDisplayName.trim().length >= 2 ? rawDisplayName : 'Org Owner',
        BLUEPRINT_LIMITS.displayName
      );

      // Step 1: Atomic writeBatch creating Org + Owner Member + User binding
      const batch1 = writeBatch(db);
      const orgRef = doc(db, 'organizations', orgId);
      const memberRef = doc(db, 'organizations', orgId, 'members', authUser.uid);
      const userRef = doc(db, 'users', authUser.uid);

      batch1.set(orgRef, {
        id: orgId,
        name: clampText(input.name, BLUEPRINT_LIMITS.orgName),
        businessEmail: clampText(input.businessEmail.toLowerCase(), BLUEPRINT_LIMITS.email),
        businessPhone: clampText(input.businessPhone, BLUEPRINT_LIMITS.phone),
        country: clampText(input.country, BLUEPRINT_LIMITS.country),
        timeZone: clampText(orgTz, BLUEPRINT_LIMITS.timeZone),
        logoUrl: sanitizeSafeImageUrl(input.logoUrl),
        ownerUid: authUser.uid,
        defaultReferenceDate: today,
        defaultReminderDays: 3,
        autoAssignFollowUps: true,
        emailDigestEnabled: true,
        serviceTypes: [...DEFAULT_SERVICE_TYPES],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch1.set(memberRef, {
        uid: authUser.uid,
        orgId,
        name: displayName,
        email: clampText(authUser.email.toLowerCase(), BLUEPRINT_LIMITS.email),
        role: 'Owner',
        jobTitle: 'Founder & Principal Advisor',
        specialty: 'Practice Leadership',
        active: true,
        permissions: FULL_PERMISSIONS,
        inviteId: '',
        invitedByUid: authUser.uid,
        joinedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch1.update(userRef, {
        orgId,
        role: 'Owner',
        displayName,
        updatedAt: serverTimestamp(),
      });

      try {
        await batch1.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `organizations/${orgId}`);
      }

      // Step 2: Seed organization message templates + optional starter records
      const batch2 = writeBatch(db);

      for (const tpl of INITIAL_TEMPLATES) {
        const tplId = makeId('tpl');
        batch2.set(doc(db, 'organizations', orgId, 'templates', tplId), {
          id: tplId,
          orgId,
          name: clampText(tpl.name, BLUEPRINT_LIMITS.templateName),
          category: tpl.category,
          subject: clampText(tpl.subject, BLUEPRINT_LIMITS.templateSubject),
          body: clampText(tpl.body, BLUEPRINT_LIMITS.templateBody),
          updatedAt: today,
          createdAt: serverTimestamp(),
          updatedServerAt: serverTimestamp(),
        });
      }

      const welcomeNotifId = makeId('not');
      batch2.set(doc(db, 'organizations', orgId, 'notifications', welcomeNotifId), {
        id: welcomeNotifId,
        orgId,
        recipientUid: authUser.uid,
        category: 'system',
        entityId: orgId,
        dedupeKey: welcomeNotifId,
        orgDate: today,
        emailStatus: 'disabled',
        title: `Welcome to ${clampText(input.name, 80)}`,
        description: 'Your organization workspace is active. Invite consultants or add your first client.',
        targetSection: 'team',
        read: false,
        createdAt: nowLabel,
        createdServerAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (includeSampleData) {
        const sampleClients: Array<Omit<Client, 'id' | 'orgId'>> = [
          {
            fullName: 'Aarav Mehta',
            email: 'aarav.mehta@example.com',
            phone: '+61 412 384 910',
            serviceType: 'Skilled Migration',
            assignedConsultant: displayName,
            assignedConsultantUid: authUser.uid,
            status: 'Documents Pending',
            dateAdded: today,
            targetCountry: 'Australia',
            notes: 'Sample client: awaiting employment reference letter.',
          },
          {
            fullName: 'Sofia Martinez',
            email: 'sofia.martinez@example.com',
            phone: '+1 416 555 0148',
            serviceType: 'Student Visa',
            assignedConsultant: displayName,
            assignedConsultantUid: authUser.uid,
            status: 'Consultation Scheduled',
            dateAdded: today,
            targetCountry: 'Canada',
            notes: 'Sample client: reviewing study permit timeline.',
          },
          {
            fullName: 'Daniel Kowalski',
            email: 'daniel.kowalski@example.com',
            phone: '+49 170 555 2914',
            serviceType: 'Work Permit',
            assignedConsultant: displayName,
            assignedConsultantUid: authUser.uid,
            status: 'New Lead',
            dateAdded: today,
            targetCountry: 'Germany',
            notes: 'Sample lead: EU Blue Card eligibility review.',
          },
          {
            fullName: 'Chloe Dubois',
            email: 'chloe.dubois@example.com',
            phone: '+33 6 12 34 56 78',
            serviceType: 'Permanent Residency',
            assignedConsultant: displayName,
            assignedConsultantUid: authUser.uid,
            status: 'Completed',
            dateAdded: today,
            targetCountry: 'Canada',
            notes: 'Sample completed case.',
          },
        ];

        const createdIds: string[] = [];
        for (const sc of sampleClients) {
          const cId = makeId('cl');
          createdIds.push(cId);
          batch2.set(doc(db, 'organizations', orgId, 'clients', cId), {
            id: cId,
            orgId,
            ...sc,
            archived: false,
            archivedAt: '',
            createdByUid: authUser.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          const actId = makeId('act');
          batch2.set(doc(db, 'organizations', orgId, 'clients', cId, 'activities', actId), {
            id: actId,
            orgId,
            clientId: cId,
            actorUid: authUser.uid,
            actorName: clampText(displayName, BLUEPRINT_LIMITS.displayName),
            actionType: 'client_created',
            summary: `Client created (${sc.status})`,
            details: `${sc.serviceType} · ${sc.targetCountry}`,
            createdAt: nowLabel,
            createdServerAt: serverTimestamp(),
          });
        }

        const fuId1 = makeId('fu');
        batch2.set(doc(db, 'organizations', orgId, 'followUps', fuId1), {
          id: fuId1,
          orgId,
          clientId: createdIds[0],
          title: 'Request employment reference letter',
          dueDate: today,
          dueTime: '11:00',
          type: 'Email',
          assignedTo: displayName,
          assignedToUid: authUser.uid,
          completed: false,
          completedAt: '',
          notes: 'Verify employer signature and role duties.',
          createdByUid: authUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        const fuId2 = makeId('fu');
        batch2.set(doc(db, 'organizations', orgId, 'followUps', fuId2), {
          id: fuId2,
          orgId,
          clientId: createdIds[1],
          title: 'Study permit intake consultation',
          dueDate: today,
          dueTime: '15:30',
          type: 'Video Consultation',
          assignedTo: displayName,
          assignedToUid: authUser.uid,
          completed: false,
          completedAt: '',
          notes: 'Review offer letter and financial proof.',
          createdByUid: authUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        const docId1 = makeId('doc');
        batch2.set(doc(db, 'organizations', orgId, 'documents', docId1), {
          id: docId1,
          orgId,
          clientId: createdIds[0],
          assignedConsultantUid: authUser.uid,
          name: 'Valid Passport Copy',
          status: 'Approved',
          updatedAt: today,
          notes: '',
          createdByUid: authUser.uid,
          createdAt: serverTimestamp(),
          updatedServerAt: serverTimestamp(),
        });

        const docId2 = makeId('doc');
        batch2.set(doc(db, 'organizations', orgId, 'documents', docId2), {
          id: docId2,
          orgId,
          clientId: createdIds[0],
          assignedConsultantUid: authUser.uid,
          name: 'Employment Reference Letter',
          status: 'Requested',
          updatedAt: today,
          notes: '',
          createdByUid: authUser.uid,
          createdAt: serverTimestamp(),
          updatedServerAt: serverTimestamp(),
        });
      }

      try {
        await batch2.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `organizations/${orgId}/templates`);
      }
    },
    [authUser, userProfile?.displayName]
  );

  const acceptInvite = useCallback(
    async (invite: OrganizationInvite) => {
      if (!authUser || !authUser.email) throw new Error('Sign in required.');
      const rawDisplayName =
        userProfile?.displayName || authUser.displayName || invite.name || authUser.email.split('@')[0] || 'Team Member';
      const displayName = clampText(
        rawDisplayName.trim().length >= 2 ? rawDisplayName : 'Team Member',
        BLUEPRINT_LIMITS.displayName
      );

      const batch = writeBatch(db);
      const memberRef = doc(db, 'organizations', invite.orgId, 'members', authUser.uid);
      const inviteRef = doc(db, 'invites', invite.id);
      const userRef = doc(db, 'users', authUser.uid);

      batch.set(memberRef, {
        uid: authUser.uid,
        orgId: invite.orgId,
        name: displayName,
        email: clampText(authUser.email.toLowerCase(), BLUEPRINT_LIMITS.email),
        role: invite.role,
        jobTitle: clampText(invite.jobTitle || invite.role, BLUEPRINT_LIMITS.jobTitle),
        specialty: clampText(invite.specialty || 'General Advisory', BLUEPRINT_LIMITS.specialty),
        active: true,
        permissions: invite.permissions,
        inviteId: invite.id,
        invitedByUid: invite.invitedByUid,
        joinedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.update(inviteRef, {
        status: 'accepted',
        acceptedUid: authUser.uid,
        updatedAt: serverTimestamp(),
      });

      batch.update(userRef, {
        orgId: invite.orgId,
        role: invite.role,
        displayName,
        updatedAt: serverTimestamp(),
      });

      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `invites/${invite.id}`);
      }
    },
    [authUser, userProfile?.displayName]
  );

  const inviteTeamMember = useCallback(
    async (input: InviteFormInput) => {
      if (!authUser || !organization) throw new Error('No active organization.');
      const inviteId = makeId('inv');
      const normalizedEmail = clampText(input.email.toLowerCase(), BLUEPRINT_LIMITS.email);
      const effectivePermissions =
        input.role === 'Admin' ? FULL_PERMISSIONS : input.permissions;

      try {
        await setDoc(doc(db, 'invites', inviteId), {
          id: inviteId,
          orgId: organization.id,
          orgName: clampText(organization.name, BLUEPRINT_LIMITS.orgName),
          email: normalizedEmail,
          name: clampText(input.name, BLUEPRINT_LIMITS.displayName),
          role: input.role,
          jobTitle: clampText(
            input.jobTitle || (input.role === 'Admin' ? 'Operations Admin' : 'Migration Consultant'),
            BLUEPRINT_LIMITS.jobTitle
          ),
          specialty: clampText(input.specialty || 'General Visas', BLUEPRINT_LIMITS.specialty),
          permissions: effectivePermissions,
          status: 'pending',
          invitedByUid: authUser.uid,
          acceptedUid: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `invites/${inviteId}`);
      }
    },
    [authUser, organization]
  );

  const revokeInvite = useCallback(async (inviteId: string) => {
    try {
      await updateDoc(doc(db, 'invites', inviteId), {
        status: 'revoked',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `invites/${inviteId}`);
    }
  }, []);

  const deleteInvite = useCallback(async (inviteId: string) => {
    try {
      await deleteDoc(doc(db, 'invites', inviteId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `invites/${inviteId}`);
    }
  }, []);

  const updateOrganization = useCallback(
    async (patch: Partial<OrganizationFormInput & AppSettings>) => {
      if (!organization) return;
      const orgRef = doc(db, 'organizations', organization.id);
      const nextPayload: Record<string, unknown> = {
        updatedAt: serverTimestamp(),
      };
      if (patch.name !== undefined || patch.agencyName !== undefined) {
        nextPayload.name = clampText(
          String(patch.name ?? patch.agencyName ?? organization.name),
          BLUEPRINT_LIMITS.orgName
        );
      }
      if (patch.businessEmail !== undefined || patch.contactEmail !== undefined) {
        nextPayload.businessEmail = clampText(
          String(patch.businessEmail ?? patch.contactEmail ?? organization.businessEmail).toLowerCase(),
          BLUEPRINT_LIMITS.email
        );
      }
      if (patch.businessPhone !== undefined) {
        nextPayload.businessPhone = clampText(patch.businessPhone, BLUEPRINT_LIMITS.phone);
      }
      if (patch.country !== undefined) {
        nextPayload.country = clampText(patch.country, BLUEPRINT_LIMITS.country);
      }
      if (patch.timeZone !== undefined) {
        nextPayload.timeZone = clampText(patch.timeZone, BLUEPRINT_LIMITS.timeZone);
      }
      if (patch.logoUrl !== undefined) {
        nextPayload.logoUrl = sanitizeSafeImageUrl(patch.logoUrl);
      }
      if (patch.defaultReminderDays !== undefined) {
        nextPayload.defaultReminderDays = Math.max(1, Math.min(30, Math.round(patch.defaultReminderDays)));
      }
      if (patch.autoAssignFollowUps !== undefined) {
        nextPayload.autoAssignFollowUps = Boolean(patch.autoAssignFollowUps);
      }
      if (patch.emailDigestEnabled !== undefined) {
        nextPayload.emailDigestEnabled = Boolean(patch.emailDigestEnabled);
      }
      if (patch.serviceTypes !== undefined) {
        nextPayload.serviceTypes = patch.serviceTypes
          .map((s) => clampText(s, BLUEPRINT_LIMITS.serviceType))
          .filter(Boolean)
          .slice(0, 20);
      }

      try {
        await updateDoc(orgRef, nextPayload);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `organizations/${organization.id}`);
      }
    },
    [organization]
  );

  const updateNotificationPreferences = useCallback(
    async (prefs: NotificationPreferences) => {
      if (!authUser) throw new Error('Sign in required.');
      const merged = mergeNotificationPreferences(prefs);
      const path = `users/${authUser.uid}`;
      try {
        await updateDoc(doc(db, 'users', authUser.uid), {
          notificationPreferences: merged,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [authUser]
  );

  const sendTestNotificationEmail = useCallback(async () => {
    const status = await refreshEmailProviderStatus();
    if (!status.configured) {
      return {
        delivered: false,
        configured: false,
        error: status.message,
      };
    }
    return dispatchEmailNotification({
      subject: `[ClientChase] Test notification email (${organization?.name ?? 'Workspace'})`,
      text: `This test confirms that ClientChase email alerts are configured and working for ${organization?.name ?? 'your workspace'} (Timezone: ${orgTimeZone}, Local date: ${orgToday}).`,
    });
  }, [refreshEmailProviderStatus, organization?.name, orgTimeZone, orgToday]);

  const updateTeamMember = useCallback(
    async (memberUid: string, patch: Partial<OrganizationMember>) => {
      if (!activeOrgId) return;
      const memberRef = doc(db, 'organizations', activeOrgId, 'members', memberUid);
      const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
      if (patch.name !== undefined) payload.name = clampText(patch.name, BLUEPRINT_LIMITS.displayName);
      if (patch.role !== undefined) payload.role = patch.role;
      if (patch.jobTitle !== undefined) payload.jobTitle = clampText(patch.jobTitle, BLUEPRINT_LIMITS.jobTitle);
      if (patch.specialty !== undefined) payload.specialty = clampText(patch.specialty, BLUEPRINT_LIMITS.specialty);
      if (patch.active !== undefined) payload.active = Boolean(patch.active);
      if (patch.permissions !== undefined) payload.permissions = patch.permissions;

      try {
        await updateDoc(memberRef, payload);
      } catch (err) {
        handleFirestoreError(
          err,
          OperationType.UPDATE,
          `organizations/${activeOrgId}/members/${memberUid}`
        );
      }
    },
    [activeOrgId]
  );

  const removeTeamMember = useCallback(
    async (memberUid: string) => {
      if (!activeOrgId) return;
      const path = `organizations/${activeOrgId}/members/${memberUid}`;
      try {
        await deleteDoc(doc(db, path));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [activeOrgId]
  );

  const resolveConsultantUid = useCallback(
    (name: string, explicitUid?: string): { name: string; uid: string } => {
      if (explicitUid) {
        const matchByUid = members.find((m) => m.uid === explicitUid);
        if (matchByUid) return { name: matchByUid.name, uid: matchByUid.uid };
      }
      const matchByName = members.find((m) => m.name === name);
      if (matchByName) return { name: matchByName.name, uid: matchByName.uid };
      return {
        name: clampText(name || currentMember?.name || 'Consultant', BLUEPRINT_LIMITS.displayName),
        uid: authUser?.uid || 'unknown',
      };
    },
    [members, currentMember?.name, authUser?.uid]
  );

  const addClient = useCallback(
    async (input: ClientFormInput): Promise<Client> => {
      if (!authUser || !activeOrgId) throw new Error('Workspace not ready.');
      const id = makeId('cl');
      const today = getOrgTodayDate(orgTimeZone);
      const resolved = resolveConsultantUid(input.assignedConsultant, input.assignedConsultantUid);
      const clientObj: Client = {
        id,
        orgId: activeOrgId,
        fullName: clampText(input.fullName, BLUEPRINT_LIMITS.orgName),
        email: clampText(input.email, BLUEPRINT_LIMITS.email),
        phone: clampText(input.phone, BLUEPRINT_LIMITS.phone),
        serviceType: clampText(input.serviceType, BLUEPRINT_LIMITS.serviceType),
        assignedConsultant: resolved.name,
        assignedConsultantUid: resolved.uid,
        status: input.status,
        dateAdded: today,
        targetCountry: clampText(input.targetCountry, BLUEPRINT_LIMITS.country),
        notes: clampText(input.notes, BLUEPRINT_LIMITS.clientNotes),
        createdByUid: authUser.uid,
      };

      const batch = writeBatch(db);
      batch.set(doc(db, 'organizations', activeOrgId, 'clients', id), {
        ...clientObj,
        archived: false,
        archivedAt: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const actId = makeId('act');
      const actorName = clampText(
        currentMember?.name || authUser.displayName || 'Team Member',
        BLUEPRINT_LIMITS.displayName
      );
      batch.set(doc(db, 'organizations', activeOrgId, 'clients', id, 'activities', actId), {
        id: actId,
        orgId: activeOrgId,
        clientId: id,
        actorUid: authUser.uid,
        actorName,
        actionType: 'client_created',
        summary: clampText(`Client created (${input.status})`, BLUEPRINT_LIMITS.activitySummary),
        details: clampText(
          `${clientObj.serviceType} · ${clientObj.targetCountry} · Assigned to ${resolved.name}`,
          BLUEPRINT_LIMITS.activityDetails
        ),
        createdAt: getOrgTimestampLabel(orgTimeZone),
        createdServerAt: serverTimestamp(),
      });

      // Seed default initial documents if consultant has permission
      const canDocs =
        currentMember?.role === 'Owner' ||
        currentMember?.role === 'Admin' ||
        currentMember?.permissions.canManageDocuments;
      if (canDocs) {
        const doc1 = makeId('doc');
        batch.set(doc(db, 'organizations', activeOrgId, 'documents', doc1), {
          id: doc1,
          orgId: activeOrgId,
          clientId: id,
          assignedConsultantUid: resolved.uid,
          name: 'Valid Passport Copy',
          status: 'Not Requested',
          updatedAt: today,
          notes: '',
          createdByUid: authUser.uid,
          createdAt: serverTimestamp(),
          updatedServerAt: serverTimestamp(),
        });
      }

      // Notify assigned consultant about newly assigned client (deduplicated)
      const recipientIsMember = members.some((m) => m.uid === resolved.uid);
      const shouldNotifyAssignment =
        recipientIsMember &&
        (resolved.uid !== authUser.uid || notificationPreferences.inAppNewAssignedClient);

      let assignedEmailCandidate: {
        notifId: string;
        subject: string;
        text: string;
      } | null = null;

      if (shouldNotifyAssignment) {
        const cand = buildAssignedClientNotificationCandidate({
          recipientUid: resolved.uid,
          clientId: id,
          clientName: clientObj.fullName,
          serviceType: clientObj.serviceType,
          targetCountry: clientObj.targetCountry,
          orgTimeZone,
          isReassignment: false,
          preferences:
            resolved.uid === authUser.uid
              ? notificationPreferences
              : DEFAULT_NOTIFICATION_PREFERENCES,
        });
        const alreadySynced =
          syncedNotificationIdsRef.current.has(cand.id) ||
          notifications.some((n) => n.id === cand.id || n.dedupeKey === cand.dedupeKey);
        if (!alreadySynced) {
          syncedNotificationIdsRef.current.add(cand.id);
          const initialEmailStatus: EmailDeliveryStatus =
            resolved.uid === authUser.uid
              ? cand.emailEligible
                ? 'not_configured'
                : 'disabled'
              : 'disabled';
          batch.set(doc(db, 'organizations', activeOrgId, 'notifications', cand.id), {
            id: cand.id,
            orgId: activeOrgId,
            recipientUid: cand.recipientUid,
            category: cand.category,
            entityId: cand.entityId,
            dedupeKey: cand.dedupeKey,
            orgDate: cand.orgDate,
            emailStatus: initialEmailStatus,
            title: cand.title,
            description: cand.description,
            targetSection: cand.targetSection,
            read: false,
            createdAt: cand.createdAt,
            createdServerAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          if (
            resolved.uid === authUser.uid &&
            cand.emailEligible &&
            emailProviderStatus.configured
          ) {
            assignedEmailCandidate = {
              notifId: cand.id,
              subject: `[ClientChase] ${cand.title}`,
              text: `${cand.description}\n\nOrganization: ${organization?.name ?? 'Workspace'} (${orgTimeZone})`,
            };
          }
        }
      }

      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `organizations/${activeOrgId}/clients/${id}`);
      }

      if (assignedEmailCandidate) {
        const sendRes = await dispatchEmailNotification({
          subject: assignedEmailCandidate.subject,
          text: assignedEmailCandidate.text,
        });
        try {
          await updateDoc(
            doc(db, 'organizations', activeOrgId, 'notifications', assignedEmailCandidate.notifId),
            {
              emailStatus: sendRes.delivered ? 'sent' : sendRes.configured ? 'failed' : 'not_configured',
              updatedAt: serverTimestamp(),
            }
          );
        } catch {
          // Non-fatal if status badge update fails
        }
      }

      return clientObj;
    },
    [
      authUser,
      activeOrgId,
      orgTimeZone,
      resolveConsultantUid,
      currentMember,
      members,
      notificationPreferences,
      notifications,
      emailProviderStatus.configured,
      organization?.name,
    ]
  );

  const updateClient = useCallback(
    async (id: string, input: ClientFormInput) => {
      if (!authUser || !activeOrgId) return;
      const existingClient = clients.find((c) => c.id === id);
      const resolved = resolveConsultantUid(input.assignedConsultant, input.assignedConsultantUid);

      const batch = writeBatch(db);
      batch.update(doc(db, 'organizations', activeOrgId, 'clients', id), {
        fullName: clampText(input.fullName, BLUEPRINT_LIMITS.orgName),
        email: clampText(input.email, BLUEPRINT_LIMITS.email),
        phone: clampText(input.phone, BLUEPRINT_LIMITS.phone),
        serviceType: clampText(input.serviceType, BLUEPRINT_LIMITS.serviceType),
        assignedConsultant: resolved.name,
        assignedConsultantUid: resolved.uid,
        status: input.status,
        targetCountry: clampText(input.targetCountry, BLUEPRINT_LIMITS.country),
        notes: clampText(input.notes, BLUEPRINT_LIMITS.clientNotes),
        updatedAt: serverTimestamp(),
      });

      const actId = makeId('act');
      const actorName = clampText(
        currentMember?.name || authUser.displayName || 'Team Member',
        BLUEPRINT_LIMITS.displayName
      );
      const stageChanged = existingClient && existingClient.status !== input.status;
      batch.set(doc(db, 'organizations', activeOrgId, 'clients', id, 'activities', actId), {
        id: actId,
        orgId: activeOrgId,
        clientId: id,
        actorUid: authUser.uid,
        actorName,
        actionType: stageChanged ? 'stage_changed' : 'client_updated',
        summary: clampText(
          stageChanged
            ? `Application moved to "${input.status}"`
            : 'Client profile updated',
          BLUEPRINT_LIMITS.activitySummary
        ),
        details: clampText(
          stageChanged
            ? `${existingClient.status} -> ${input.status} (${input.serviceType})`
            : `${input.serviceType} · ${input.targetCountry} · ${resolved.name}`,
          BLUEPRINT_LIMITS.activityDetails
        ),
        createdAt: getOrgTimestampLabel(orgTimeZone),
        createdServerAt: serverTimestamp(),
      });

      let assignedEmailCandidate: {
        notifId: string;
        subject: string;
        text: string;
      } | null = null;

      // Keep associated documents synchronized & notify newly assigned consultant
      if (existingClient && existingClient.assignedConsultantUid !== resolved.uid) {
        const clientDocs = documents.filter((d) => d.clientId === id);
        for (const d of clientDocs) {
          batch.update(doc(db, 'organizations', activeOrgId, 'documents', d.id), {
            assignedConsultantUid: resolved.uid,
            updatedServerAt: serverTimestamp(),
          });
        }

        const recipientIsMember = members.some((m) => m.uid === resolved.uid);
        const shouldNotifyAssignment =
          recipientIsMember &&
          (resolved.uid !== authUser.uid || notificationPreferences.inAppNewAssignedClient);

        if (shouldNotifyAssignment) {
          const cand = buildAssignedClientNotificationCandidate({
            recipientUid: resolved.uid,
            clientId: id,
            clientName: clampText(input.fullName, BLUEPRINT_LIMITS.orgName),
            serviceType: clampText(input.serviceType, BLUEPRINT_LIMITS.serviceType),
            targetCountry: clampText(input.targetCountry, BLUEPRINT_LIMITS.country),
            orgTimeZone,
            isReassignment: true,
            preferences:
              resolved.uid === authUser.uid
                ? notificationPreferences
                : DEFAULT_NOTIFICATION_PREFERENCES,
          });
          const alreadyExists =
            syncedNotificationIdsRef.current.has(cand.id) ||
            notifications.some((n) => n.id === cand.id || n.dedupeKey === cand.dedupeKey);
          if (!alreadyExists) {
            syncedNotificationIdsRef.current.add(cand.id);
            const initialEmailStatus: EmailDeliveryStatus =
              resolved.uid === authUser.uid
                ? cand.emailEligible
                  ? 'not_configured'
                  : 'disabled'
                : 'disabled';
            batch.set(doc(db, 'organizations', activeOrgId, 'notifications', cand.id), {
              id: cand.id,
              orgId: activeOrgId,
              recipientUid: cand.recipientUid,
              category: cand.category,
              entityId: cand.entityId,
              dedupeKey: cand.dedupeKey,
              orgDate: cand.orgDate,
              emailStatus: initialEmailStatus,
              title: cand.title,
              description: cand.description,
              targetSection: cand.targetSection,
              read: false,
              createdAt: cand.createdAt,
              createdServerAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });

            if (
              resolved.uid === authUser.uid &&
              cand.emailEligible &&
              emailProviderStatus.configured
            ) {
              assignedEmailCandidate = {
                notifId: cand.id,
                subject: `[ClientChase] ${cand.title}`,
                text: `${cand.description}\n\nOrganization: ${organization?.name ?? 'Workspace'} (${orgTimeZone})`,
              };
            }
          }
        }
      }

      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `organizations/${activeOrgId}/clients/${id}`);
      }

      if (assignedEmailCandidate) {
        const sendRes = await dispatchEmailNotification({
          subject: assignedEmailCandidate.subject,
          text: assignedEmailCandidate.text,
        });
        try {
          await updateDoc(
            doc(db, 'organizations', activeOrgId, 'notifications', assignedEmailCandidate.notifId),
            {
              emailStatus: sendRes.delivered ? 'sent' : sendRes.configured ? 'failed' : 'not_configured',
              updatedAt: serverTimestamp(),
            }
          );
        } catch {
          // Non-fatal
        }
      }
    },
    [
      authUser,
      activeOrgId,
      clients,
      documents,
      resolveConsultantUid,
      members,
      notificationPreferences,
      orgTimeZone,
      notifications,
      emailProviderStatus.configured,
      organization?.name,
    ]
  );

  const updateClientStage = useCallback(
    async (id: string, status: PipelineStage) => {
      if (!authUser || !activeOrgId) return;
      const existingClient = clients.find((c) => c.id === id);
      const path = `organizations/${activeOrgId}/clients/${id}`;
      const batch = writeBatch(db);
      batch.update(doc(db, path), {
        status,
        updatedAt: serverTimestamp(),
      });
      const actId = makeId('act');
      const actorName = clampText(
        currentMember?.name || authUser.displayName || 'Team Member',
        BLUEPRINT_LIMITS.displayName
      );
      batch.set(doc(db, 'organizations', activeOrgId, 'clients', id, 'activities', actId), {
        id: actId,
        orgId: activeOrgId,
        clientId: id,
        actorUid: authUser.uid,
        actorName,
        actionType: 'stage_changed',
        summary: clampText(`Application moved to "${status}"`, BLUEPRINT_LIMITS.activitySummary),
        details: clampText(
          existingClient ? `Previous stage: ${existingClient.status}` : '',
          BLUEPRINT_LIMITS.activityDetails
        ),
        createdAt: getOrgTimestampLabel(orgTimeZone),
        createdServerAt: serverTimestamp(),
      });
      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [authUser, activeOrgId, clients, currentMember?.name, orgTimeZone]
  );

  const archiveClient = useCallback(
    async (id: string) => {
      if (!authUser || !activeOrgId) return;
      const path = `organizations/${activeOrgId}/clients/${id}`;
      const today = getOrgTodayDate(orgTimeZone);
      const batch = writeBatch(db);
      batch.update(doc(db, path), {
        archived: true,
        archivedAt: today,
        updatedAt: serverTimestamp(),
      });
      const actId = makeId('act');
      const actorName = clampText(
        currentMember?.name || authUser.displayName || 'Team Member',
        BLUEPRINT_LIMITS.displayName
      );
      batch.set(doc(db, 'organizations', activeOrgId, 'clients', id, 'activities', actId), {
        id: actId,
        orgId: activeOrgId,
        clientId: id,
        actorUid: authUser.uid,
        actorName,
        actionType: 'client_archived',
        summary: 'Client record archived',
        details: `Archived on ${today}`,
        createdAt: getOrgTimestampLabel(orgTimeZone),
        createdServerAt: serverTimestamp(),
      });
      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [authUser, activeOrgId, currentMember?.name, orgTimeZone]
  );

  const restoreClient = useCallback(
    async (id: string) => {
      if (!authUser || !activeOrgId) return;
      const path = `organizations/${activeOrgId}/clients/${id}`;
      const batch = writeBatch(db);
      batch.update(doc(db, path), {
        archived: false,
        archivedAt: '',
        updatedAt: serverTimestamp(),
      });
      const actId = makeId('act');
      const actorName = clampText(
        currentMember?.name || authUser.displayName || 'Team Member',
        BLUEPRINT_LIMITS.displayName
      );
      batch.set(doc(db, 'organizations', activeOrgId, 'clients', id, 'activities', actId), {
        id: actId,
        orgId: activeOrgId,
        clientId: id,
        actorUid: authUser.uid,
        actorName,
        actionType: 'client_restored',
        summary: 'Client record restored to active pipeline',
        details: '',
        createdAt: getOrgTimestampLabel(orgTimeZone),
        createdServerAt: serverTimestamp(),
      });
      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [authUser, activeOrgId, currentMember?.name, orgTimeZone]
  );

  const deleteClient = useCallback(
    async (id: string) => {
      if (!activeOrgId) return;
      const batch = writeBatch(db);
      batch.delete(doc(db, 'organizations', activeOrgId, 'clients', id));
      for (const fu of followUps.filter((f) => f.clientId === id)) {
        batch.delete(doc(db, 'organizations', activeOrgId, 'followUps', fu.id));
      }
      for (const d of documents.filter((docItem) => docItem.clientId === id)) {
        batch.delete(doc(db, 'organizations', activeOrgId, 'documents', d.id));
      }
      try {
        const actSnap = await getDocs(
          query(
            collection(db, 'organizations', activeOrgId, 'clients', id, 'activities'),
            where('orgId', '==', activeOrgId),
            limit(200)
          )
        );
        for (const actDoc of actSnap.docs) {
          batch.delete(actDoc.ref);
        }
      } catch {
        // Proceed with client deletion even if activities query fails
      }
      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `organizations/${activeOrgId}/clients/${id}`);
      }
    },
    [activeOrgId, followUps, documents]
  );

  const addFollowUp = useCallback(
    async (input: FollowUpFormInput): Promise<FollowUp | null> => {
      if (!authUser || !activeOrgId) return null;
      const id = makeId('fu');
      const resolved = resolveConsultantUid(input.assignedTo, input.assignedToUid);
      const path = `organizations/${activeOrgId}/followUps/${id}`;
      const newObj: FollowUp = {
        id,
        orgId: activeOrgId,
        clientId: input.clientId,
        title: clampText(input.title, BLUEPRINT_LIMITS.followUpTitle),
        dueDate: clampText(input.dueDate, 20),
        dueTime: clampText(input.dueTime, 10),
        type: input.type,
        assignedTo: resolved.name,
        assignedToUid: resolved.uid,
        completed: false,
        completedAt: '',
        completedTime: '',
        outcome: '',
        outcomeNotes: '',
        nextFollowUpId: '',
        notes: clampText(input.notes, BLUEPRINT_LIMITS.followUpNotes),
        createdByUid: authUser.uid,
      };
      const batch = writeBatch(db);
      batch.set(doc(db, path), {
        ...newObj,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      if (input.clientId) {
        const actId = makeId('act');
        const actorName = clampText(
          currentMember?.name || authUser.displayName || 'Team Member',
          BLUEPRINT_LIMITS.displayName
        );
        batch.set(
          doc(db, 'organizations', activeOrgId, 'clients', input.clientId, 'activities', actId),
          {
            id: actId,
            orgId: activeOrgId,
            clientId: input.clientId,
            actorUid: authUser.uid,
            actorName,
            actionType: 'followup_scheduled',
            summary: clampText(`Follow-up scheduled: ${newObj.title}`, BLUEPRINT_LIMITS.activitySummary),
            details: clampText(
              `${newObj.dueDate} ${newObj.dueTime} · ${newObj.type} · ${resolved.name}`,
              BLUEPRINT_LIMITS.activityDetails
            ),
            createdAt: getOrgTimestampLabel(orgTimeZone),
            createdServerAt: serverTimestamp(),
          }
        );
      }
      try {
        await batch.commit();
        return newObj;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
        return null;
      }
    },
    [authUser, activeOrgId, resolveConsultantUid, currentMember?.name, orgTimeZone]
  );

  const updateFollowUp = useCallback(
    async (id: string, input: FollowUpFormInput) => {
      if (!activeOrgId) return;
      const resolved = resolveConsultantUid(input.assignedTo, input.assignedToUid);
      const path = `organizations/${activeOrgId}/followUps/${id}`;
      try {
        await updateDoc(doc(db, path), {
          clientId: input.clientId,
          title: clampText(input.title, BLUEPRINT_LIMITS.followUpTitle),
          dueDate: clampText(input.dueDate, 20),
          dueTime: clampText(input.dueTime, 10),
          type: input.type,
          assignedTo: resolved.name,
          assignedToUid: resolved.uid,
          notes: clampText(input.notes, BLUEPRINT_LIMITS.followUpNotes),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [activeOrgId, resolveConsultantUid]
  );

  const completeFollowUpWithOutcome = useCallback(
    async (
      id: string,
      completion: FollowUpCompletionInput,
      nextFollowUp?: FollowUpFormInput
    ): Promise<FollowUp | null> => {
      if (!authUser || !activeOrgId) return null;
      const existingItem = followUps.find((f) => f.id === id);
      if (!existingItem) return null;

      const completedDate = getOrgTodayDate(orgTimeZone);
      const completedTime = getOrgNowTime(orgTimeZone);
      const batch = writeBatch(db);
      let createdNext: FollowUp | null = null;

      let nextId = completion.nextFollowUpId ?? '';
      if (nextFollowUp) {
        nextId = makeId('fu');
        const resolved = resolveConsultantUid(nextFollowUp.assignedTo, nextFollowUp.assignedToUid);
        createdNext = {
          id: nextId,
          orgId: activeOrgId,
          clientId: nextFollowUp.clientId,
          title: clampText(nextFollowUp.title, BLUEPRINT_LIMITS.followUpTitle),
          dueDate: clampText(nextFollowUp.dueDate, 20),
          dueTime: clampText(nextFollowUp.dueTime, 10),
          type: nextFollowUp.type,
          assignedTo: resolved.name,
          assignedToUid: resolved.uid,
          completed: false,
          completedAt: '',
          completedTime: '',
          outcome: '',
          outcomeNotes: '',
          nextFollowUpId: '',
          notes: clampText(nextFollowUp.notes, BLUEPRINT_LIMITS.followUpNotes),
          createdByUid: authUser.uid,
        };
        batch.set(doc(db, 'organizations', activeOrgId, 'followUps', nextId), {
          ...createdNext,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      batch.update(doc(db, 'organizations', activeOrgId, 'followUps', id), {
        completed: true,
        completedAt: completedDate,
        completedTime,
        outcome: completion.outcome,
        outcomeNotes: clampText(completion.outcomeNotes, BLUEPRINT_LIMITS.outcomeNotes),
        nextFollowUpId: nextId,
        updatedAt: serverTimestamp(),
      });

      const actId = makeId('act');
      const actorName = clampText(
        currentMember?.name || authUser.displayName || 'Team Member',
        BLUEPRINT_LIMITS.displayName
      );
      batch.set(
        doc(db, 'organizations', activeOrgId, 'clients', existingItem.clientId, 'activities', actId),
        {
          id: actId,
          orgId: activeOrgId,
          clientId: existingItem.clientId,
          actorUid: authUser.uid,
          actorName,
          actionType: 'followup_completed',
          summary: clampText(
            `Follow-up completed: ${existingItem.title}`,
            BLUEPRINT_LIMITS.activitySummary
          ),
          details: clampText(
            `${completion.outcome}${completion.outcomeNotes ? ` — ${completion.outcomeNotes}` : ''}`,
            BLUEPRINT_LIMITS.activityDetails
          ),
          createdAt: getOrgTimestampLabel(orgTimeZone),
          createdServerAt: serverTimestamp(),
        }
      );

      try {
        await batch.commit();
        return createdNext;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `organizations/${activeOrgId}/followUps/${id}`);
        return null;
      }
    },
    [authUser, activeOrgId, followUps, orgTimeZone, resolveConsultantUid, currentMember?.name]
  );

  const toggleFollowUpComplete = useCallback(
    async (id: string) => {
      if (!activeOrgId) return;
      const item = followUps.find((f) => f.id === id);
      if (!item) return;
      const nextCompleted = !item.completed;
      const path = `organizations/${activeOrgId}/followUps/${id}`;
      try {
        await updateDoc(doc(db, path), {
          completed: nextCompleted,
          completedAt: nextCompleted ? getOrgTodayDate(orgTimeZone) : '',
          completedTime: nextCompleted ? getOrgNowTime(orgTimeZone) : '',
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [activeOrgId, followUps, orgTimeZone]
  );

  const rescheduleFollowUp = useCallback(
    async (id: string, dueDate: string, dueTime?: string) => {
      if (!authUser || !activeOrgId) return;
      const item = followUps.find((f) => f.id === id);
      const path = `organizations/${activeOrgId}/followUps/${id}`;
      const nextTime = clampText(dueTime ?? item?.dueTime ?? '10:00', 10);
      const batch = writeBatch(db);
      batch.update(doc(db, path), {
        dueDate: clampText(dueDate, 20),
        dueTime: nextTime,
        completed: false,
        completedAt: '',
        completedTime: '',
        updatedAt: serverTimestamp(),
      });
      if (item) {
        const actId = makeId('act');
        const actorName = clampText(
          currentMember?.name || authUser.displayName || 'Team Member',
          BLUEPRINT_LIMITS.displayName
        );
        batch.set(
          doc(db, 'organizations', activeOrgId, 'clients', item.clientId, 'activities', actId),
          {
            id: actId,
            orgId: activeOrgId,
            clientId: item.clientId,
            actorUid: authUser.uid,
            actorName,
            actionType: 'followup_rescheduled',
            summary: clampText(
              `Follow-up rescheduled: ${item.title}`,
              BLUEPRINT_LIMITS.activitySummary
            ),
            details: clampText(
              `New date: ${dueDate} ${nextTime}`,
              BLUEPRINT_LIMITS.activityDetails
            ),
            createdAt: getOrgTimestampLabel(orgTimeZone),
            createdServerAt: serverTimestamp(),
          }
        );
      }
      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [authUser, activeOrgId, followUps, currentMember?.name, orgTimeZone]
  );

  const deleteFollowUp = useCallback(
    async (id: string) => {
      if (!activeOrgId) return;
      const path = `organizations/${activeOrgId}/followUps/${id}`;
      try {
        await deleteDoc(doc(db, path));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [activeOrgId]
  );

  const addClientDocument = useCallback(
    async (clientId: string, name: string, status: DocumentStatus) => {
      if (!authUser || !activeOrgId) return;
      const client = clients.find((c) => c.id === clientId);
      const id = makeId('doc');
      const path = `organizations/${activeOrgId}/documents/${id}`;
      const cleanName = clampText(name, BLUEPRINT_LIMITS.docName);
      const batch = writeBatch(db);
      batch.set(doc(db, path), {
        id,
        orgId: activeOrgId,
        clientId,
        assignedConsultantUid: client?.assignedConsultantUid || authUser.uid,
        name: cleanName,
        status,
        updatedAt: getOrgTodayDate(orgTimeZone),
        notes: '',
        createdByUid: authUser.uid,
        createdAt: serverTimestamp(),
        updatedServerAt: serverTimestamp(),
      });
      const actId = makeId('act');
      const actorName = clampText(
        currentMember?.name || authUser.displayName || 'Team Member',
        BLUEPRINT_LIMITS.displayName
      );
      batch.set(doc(db, 'organizations', activeOrgId, 'clients', clientId, 'activities', actId), {
        id: actId,
        orgId: activeOrgId,
        clientId,
        actorUid: authUser.uid,
        actorName,
        actionType: 'document_added',
        summary: clampText(`Document added: ${cleanName}`, BLUEPRINT_LIMITS.activitySummary),
        details: clampText(`Initial status: ${status}`, BLUEPRINT_LIMITS.activityDetails),
        createdAt: getOrgTimestampLabel(orgTimeZone),
        createdServerAt: serverTimestamp(),
      });
      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [authUser, activeOrgId, clients, orgTimeZone, currentMember?.name]
  );

  const updateDocumentStatus = useCallback(
    async (docId: string, status: DocumentStatus) => {
      if (!authUser || !activeOrgId) return;
      const docItem = documents.find((d) => d.id === docId);
      const path = `organizations/${activeOrgId}/documents/${docId}`;
      const batch = writeBatch(db);
      batch.update(doc(db, path), {
        status,
        updatedAt: getOrgTodayDate(orgTimeZone),
        updatedServerAt: serverTimestamp(),
      });
      if (docItem) {
        const actId = makeId('act');
        const actorName = clampText(
          currentMember?.name || authUser.displayName || 'Team Member',
          BLUEPRINT_LIMITS.displayName
        );
        batch.set(
          doc(db, 'organizations', activeOrgId, 'clients', docItem.clientId, 'activities', actId),
          {
            id: actId,
            orgId: activeOrgId,
            clientId: docItem.clientId,
            actorUid: authUser.uid,
            actorName,
            actionType: 'document_updated',
            summary: clampText(
              `Document "${docItem.name}" -> ${status}`,
              BLUEPRINT_LIMITS.activitySummary
            ),
            details: clampText(
              `Previous status: ${docItem.status}`,
              BLUEPRINT_LIMITS.activityDetails
            ),
            createdAt: getOrgTimestampLabel(orgTimeZone),
            createdServerAt: serverTimestamp(),
          }
        );
      }
      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [authUser, activeOrgId, documents, orgTimeZone, currentMember?.name]
  );

  const deleteClientDocument = useCallback(
    async (docId: string) => {
      if (!activeOrgId) return;
      const path = `organizations/${activeOrgId}/documents/${docId}`;
      try {
        await deleteDoc(doc(db, path));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [activeOrgId]
  );

  const saveTemplate = useCallback(
    async (tpl: Omit<MessageTemplate, 'updatedAt'>) => {
      if (!activeOrgId) return;
      const exists = templates.some((t) => t.id === tpl.id);
      const id = exists ? tpl.id : makeId('tpl');
      const path = `organizations/${activeOrgId}/templates/${id}`;
      const orgDate = getOrgTodayDate(orgTimeZone);
      try {
        if (exists) {
          await updateDoc(doc(db, path), {
            name: clampText(tpl.name, BLUEPRINT_LIMITS.templateName),
            category: tpl.category,
            subject: clampText(tpl.subject, BLUEPRINT_LIMITS.templateSubject),
            body: clampText(tpl.body, BLUEPRINT_LIMITS.templateBody),
            updatedAt: orgDate,
            updatedServerAt: serverTimestamp(),
          });
        } else {
          await setDoc(doc(db, path), {
            id,
            orgId: activeOrgId,
            name: clampText(tpl.name, BLUEPRINT_LIMITS.templateName),
            category: tpl.category,
            subject: clampText(tpl.subject, BLUEPRINT_LIMITS.templateSubject),
            body: clampText(tpl.body, BLUEPRINT_LIMITS.templateBody),
            updatedAt: orgDate,
            createdAt: serverTimestamp(),
            updatedServerAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, exists ? OperationType.UPDATE : OperationType.CREATE, path);
      }
    },
    [activeOrgId, templates, orgTimeZone]
  );

  const deleteTemplate = useCallback(
    async (id: string) => {
      if (!activeOrgId) return;
      const path = `organizations/${activeOrgId}/templates/${id}`;
      try {
        await deleteDoc(doc(db, path));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [activeOrgId]
  );

  const markNotificationRead = useCallback(
    async (id: string) => {
      if (!activeOrgId) return;
      const path = `organizations/${activeOrgId}/notifications/${id}`;
      try {
        await updateDoc(doc(db, path), {
          read: true,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [activeOrgId]
  );

  const markAllNotificationsRead = useCallback(async () => {
    if (!activeOrgId) return;
    const unread = notifications.filter((n) => !n.read);
    if (unread.length === 0) return;
    const batch = writeBatch(db);
    for (const n of unread) {
      batch.update(doc(db, 'organizations', activeOrgId, 'notifications', n.id), {
        read: true,
        updatedAt: serverTimestamp(),
      });
    }
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `organizations/${activeOrgId}/notifications`);
    }
  }, [activeOrgId, notifications]);

  // Reset per-session notification deduplication tracker when user or org changes
  useEffect(() => {
    syncedNotificationIdsRef.current.clear();
  }, [authUser?.uid, activeOrgId]);

  // 6. Automatic timezone-aware, deduplicated notification sync (due today, overdue, pending documents)
  useEffect(() => {
    if (
      !authUser ||
      !authUser.emailVerified ||
      !activeOrgId ||
      !isMemberActive ||
      !orgLoadedId ||
      orgLoadedId !== activeOrgId ||
      !emailStatusChecked
    ) {
      return;
    }

    const candidates = buildNotificationCandidates({
      orgTimeZone,
      recipientUid: authUser.uid,
      clients,
      followUps,
      documents,
      preferences: notificationPreferences,
      existingNotifications: notifications,
    }).filter((cand) => !syncedNotificationIdsRef.current.has(cand.id));

    if (candidates.length === 0) return;

    const toCreate = candidates.slice(0, 15);
    for (const c of toCreate) {
      syncedNotificationIdsRef.current.add(c.id);
    }

    let cancelled = false;

    const persistNotifications = async () => {
      const batch = writeBatch(db);
      for (const cand of toCreate) {
        const emailStatus: EmailDeliveryStatus = !notificationPreferences.emailEnabled
          ? 'disabled'
          : !cand.emailEligible
            ? 'disabled'
            : 'not_configured';
        batch.set(doc(db, 'organizations', activeOrgId, 'notifications', cand.id), {
          id: cand.id,
          orgId: activeOrgId,
          recipientUid: cand.recipientUid,
          category: cand.category,
          entityId: cand.entityId,
          dedupeKey: cand.dedupeKey,
          orgDate: cand.orgDate,
          emailStatus,
          title: cand.title,
          description: cand.description,
          targetSection: cand.targetSection,
          read: false,
          createdAt: cand.createdAt,
          createdServerAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      try {
        await batch.commit();
      } catch {
        // Allow retry if batch failed
        for (const c of toCreate) {
          syncedNotificationIdsRef.current.delete(c.id);
        }
        return;
      }

      if (cancelled || !emailProviderStatus.configured) return;

      for (const cand of toCreate) {
        if (!cand.emailEligible) continue;
        const sendRes = await dispatchEmailNotification({
          subject: `[ClientChase] ${cand.title}`,
          text: `${cand.description}\n\nOrganization: ${organization?.name ?? 'Workspace'} (${orgTimeZone}, ${cand.orgDate})`,
        });
        if (cancelled) break;
        try {
          await updateDoc(
            doc(db, 'organizations', activeOrgId, 'notifications', cand.id),
            {
              emailStatus: sendRes.delivered
                ? 'sent'
                : sendRes.configured
                  ? 'failed'
                  : 'not_configured',
              updatedAt: serverTimestamp(),
            }
          );
        } catch {
          // Non-fatal
        }
      }
    };

    void persistNotifications();

    return () => {
      cancelled = true;
    };
  }, [
    authUser,
    activeOrgId,
    isMemberActive,
    orgLoadedId,
    emailStatusChecked,
    emailProviderStatus.configured,
    orgTimeZone,
    orgToday,
    clients,
    followUps,
    documents,
    notificationPreferences,
    notifications,
    organization?.name,
  ]);

  return {
    authUser,
    authReady,
    profileReady,
    orgDataReady: memberChecked && (!isMemberActive || orgLoaded),
    userProfile,
    organization,
    currentMember,
    actor,
    deactivatedNotice,
    pendingInvitesForUser,
    orgInvites,
    members,
    team,
    clients,
    clientActivities,
    followUps,
    documents,
    templates,
    notifications,
    notificationPreferences,
    emailProviderStatus,
    orgTimeZone,
    orgToday,
    orgNowTime,
    settings,
    setObservedClientId,
    refreshAuthToken,
    refreshEmailProviderStatus,
    logout,
    createOrganization,
    acceptInvite,
    inviteTeamMember,
    revokeInvite,
    deleteInvite,
    updateOrganization,
    updateNotificationPreferences,
    sendTestNotificationEmail,
    updateTeamMember,
    removeTeamMember,
    addClient,
    updateClient,
    updateClientStage,
    archiveClient,
    restoreClient,
    deleteClient,
    addFollowUp,
    updateFollowUp,
    completeFollowUpWithOutcome,
    toggleFollowUpComplete,
    rescheduleFollowUp,
    deleteFollowUp,
    addClientDocument,
    updateDocumentStatus,
    deleteClientDocument,
    saveTemplate,
    deleteTemplate,
    markNotificationRead,
    markAllNotificationsRead,
  };
}
