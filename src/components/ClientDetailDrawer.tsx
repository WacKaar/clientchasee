import {
  Archive,
  ArchiveRestore,
  CalendarClock,
  CalendarPlus,
  Edit3,
  FileCheck2,
  History,
  Mail,
  Phone,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  Client,
  ClientActivity,
  DOCUMENT_STATUSES,
  DocumentItem,
  DocumentStatus,
  FollowUp,
  PIPELINE_STAGES,
  PipelineStage,
} from '../types/crm';
import { summarizeClientDocuments } from '../utils/crmLogic';
import { InitialsAvatar, StageTag } from './StatusLabel';

interface ClientDetailDrawerProps {
  client: Client | null;
  followUps: FollowUp[];
  documents: DocumentItem[];
  activities: ClientActivity[];
  canEditClient?: boolean;
  canDeleteClient?: boolean;
  canManageFollowUps?: boolean;
  canManageDocuments?: boolean;
  onClose: () => void;
  onEdit: (client: Client) => void;
  onArchive: (client: Client) => void;
  onRestore: (client: Client) => void;
  onDelete: (clientId: string) => void;
  onStageChange: (clientId: string, stage: PipelineStage) => void;
  onScheduleFollowUp: (clientId: string) => void;
  onRequestCompleteFollowUp: (followUp: FollowUp) => void;
  onReopenFollowUp: (followUpId: string) => void;
  onScheduleNextFollowUp: (followUp: FollowUp) => void;
  onUpdateDocumentStatus: (docId: string, status: DocumentStatus) => void;
}

export function ClientDetailDrawer({
  client,
  followUps,
  documents,
  activities,
  canEditClient = true,
  canDeleteClient = true,
  canManageFollowUps = true,
  canManageDocuments = true,
  onClose,
  onEdit,
  onArchive,
  onRestore,
  onDelete,
  onStageChange,
  onScheduleFollowUp,
  onRequestCompleteFollowUp,
  onReopenFollowUp,
  onScheduleNextFollowUp,
  onUpdateDocumentStatus,
}: ClientDetailDrawerProps) {
  if (!client) return null;

  const clientFollowUps = followUps.filter((f) => f.clientId === client.id);
  const clientActivities = activities.filter((a) => a.clientId === client.id);
  const docSummary = summarizeClientDocuments(client.id, documents);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label={`Client details for ${client.fullName}`}
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <aside className="relative z-10 w-full max-w-lg bg-white h-full border-l border-slate-200 shadow-2xl flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <InitialsAvatar name={client.fullName} size="lg" />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-display font-bold text-slate-900 truncate">
                  {client.fullName}
                </h2>
                {client.archived && (
                  <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200 text-[11px] font-medium shrink-0">
                    Archived{client.archivedAt ? ` · ${client.archivedAt}` : ''}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 truncate">
                {client.serviceType} · {client.targetCountry}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close client details"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Contact & Assignment */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/80">
              <div className="text-xs text-slate-500 flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                Email
              </div>
              <div className="font-medium text-slate-900 mt-1 truncate">{client.email}</div>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/80">
              <div className="text-xs text-slate-500 flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                Phone
              </div>
              <div className="font-medium text-slate-900 mt-1 tabular-nums">{client.phone}</div>
            </div>
          </div>

          {/* Pipeline stage selector */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="drawer-stage-select"
                className="text-xs font-semibold text-slate-700"
              >
                Application Status
              </label>
              <StageTag stage={client.status} />
            </div>
            <select
              id="drawer-stage-select"
              value={client.status}
              disabled={!canEditClient}
              onChange={(e) => onStageChange(client.id, e.target.value as PipelineStage)}
              className="w-full h-9 px-3 text-sm rounded-lg border border-slate-200 bg-white disabled:bg-slate-50 text-slate-900 focus:outline-none focus:border-blue-500"
            >
              {PIPELINE_STAGES.map((stage) => (
                <option key={stage} value={stage}>
                  {stage}
                </option>
              ))}
            </select>
            <div className="text-xs text-slate-500 flex items-center justify-between pt-0.5">
              <span>Consultant: {client.assignedConsultant}</span>
              <span className="tabular-nums">Added {client.dateAdded}</span>
            </div>
          </div>

          {/* Notes */}
          {client.notes && (
            <div>
              <h3 className="text-xs font-semibold text-slate-700 mb-1.5">Case Notes</h3>
              <p className="text-sm text-slate-600 bg-slate-50 border border-slate-200/80 rounded-lg p-3 leading-relaxed">
                {client.notes}
              </p>
            </div>
          )}

          {/* Documents Checklist */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <FileCheck2 className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                Documents ({docSummary.receivedDocuments.length}/{docSummary.requiredDocuments.length} received)
              </h3>
            </div>
            {docSummary.requiredDocuments.length === 0 ? (
              <p className="text-xs text-slate-500">No documents tracked yet.</p>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                {docSummary.requiredDocuments.map((doc) => (
                  <div
                    key={doc.id}
                    className="px-3 py-2.5 bg-white flex items-center justify-between gap-2"
                  >
                    <span className="text-xs font-medium text-slate-800 truncate">{doc.name}</span>
                    <select
                      aria-label={`Status for ${doc.name}`}
                      value={doc.status}
                      disabled={!canManageDocuments}
                      onChange={(e) =>
                        onUpdateDocumentStatus(doc.id, e.target.value as DocumentStatus)
                      }
                      className="h-7 px-2 text-xs rounded-md border border-slate-200 bg-slate-50 text-slate-700 focus:outline-none focus:border-blue-500"
                    >
                      {DOCUMENT_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Follow-ups */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <h3 className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <CalendarClock className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                Follow-ups ({clientFollowUps.length})
              </h3>
              {canManageFollowUps && (
                <button
                  type="button"
                  onClick={() => onScheduleFollowUp(client.id)}
                  className="px-2.5 py-1 text-[11px] font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md inline-flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" />
                  Schedule Follow-up
                </button>
              )}
            </div>
            {clientFollowUps.length === 0 ? (
              <p className="text-xs text-slate-500">No follow-ups logged for this client.</p>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                {clientFollowUps.map((fu) => (
                  <div
                    key={fu.id}
                    className="px-3 py-2.5 bg-white flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0 space-y-1">
                      <p
                        className={`text-xs font-medium truncate ${
                          fu.completed ? 'line-through text-slate-400' : 'text-slate-900'
                        }`}
                      >
                        {fu.title}
                      </p>
                      <p className="text-[11px] text-slate-500 tabular-nums">
                        {fu.dueDate} at {fu.dueTime} · {fu.type} · {fu.assignedTo}
                      </p>
                      {fu.completed && fu.outcome && (
                        <span className="inline-block px-1.5 py-0.5 text-[10px] font-medium rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {fu.outcome}
                        </span>
                      )}
                      {fu.completed && fu.outcomeNotes && (
                        <p className="text-[11px] text-slate-600">{fu.outcomeNotes}</p>
                      )}
                    </div>
                    {canManageFollowUps && (
                      <div className="flex items-center gap-1 shrink-0">
                        {fu.completed ? (
                          <>
                            <button
                              type="button"
                              onClick={() => onScheduleNextFollowUp(fu)}
                              title="Schedule next follow-up"
                              aria-label={`Schedule next follow-up after "${fu.title}"`}
                              className="p-1 text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md"
                            >
                              <CalendarPlus className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onReopenFollowUp(fu.id)}
                              className="px-2 py-1 text-[11px] font-medium rounded-md bg-slate-100 text-slate-600 hover:bg-slate-200 whitespace-nowrap"
                            >
                              Reopen
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onRequestCompleteFollowUp(fu)}
                            className="px-2 py-1 text-[11px] font-medium rounded-md bg-emerald-50 text-emerald-700 hover:bg-emerald-100 whitespace-nowrap"
                          >
                            Complete
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Activity History */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <h3 className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <History className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                Activity History ({clientActivities.length})
              </h3>
            </div>
            {clientActivities.length === 0 ? (
              <p className="text-xs text-slate-500">No recorded activity yet.</p>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                {clientActivities.map((act) => (
                  <div key={act.id} className="px-3 py-2.5 bg-white flex items-start gap-2.5">
                    <span
                      className="w-2 h-2 rounded-full bg-blue-500 mt-1.5 shrink-0"
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="text-xs font-medium text-slate-900">{act.summary}</p>
                      {act.details && (
                        <p className="text-[11px] text-slate-600 break-words">{act.details}</p>
                      )}
                      <p className="text-[11px] text-slate-400 tabular-nums">
                        {act.actorName} · {act.createdAt}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer actions */}
        {(canDeleteClient || canEditClient) && (
          <div className="px-6 py-4 border-t border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2">
              {canDeleteClient && (
                <button
                  type="button"
                  onClick={() => onDelete(client.id)}
                  className="px-3 py-2 text-xs font-medium text-rose-700 hover:bg-rose-50 rounded-lg inline-flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete Client
                </button>
              )}
              {canEditClient &&
                (client.archived ? (
                  <button
                    type="button"
                    onClick={() => onRestore(client)}
                    className="px-3 py-2 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg inline-flex items-center gap-1.5"
                  >
                    <ArchiveRestore className="w-3.5 h-3.5" />
                    Restore Client
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onArchive(client)}
                    className="px-3 py-2 text-xs font-medium text-amber-700 hover:bg-amber-50 rounded-lg inline-flex items-center gap-1.5"
                  >
                    <Archive className="w-3.5 h-3.5" />
                    Archive
                  </button>
                ))}
            </div>

            {canEditClient && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEdit(client);
                }}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg inline-flex items-center gap-1.5"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Edit Client
              </button>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}
