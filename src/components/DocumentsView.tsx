import { Fragment, useState } from 'react';
import { ChevronDown, ChevronRight, Plus, Search, Trash2 } from 'lucide-react';
import {
  Client,
  DOCUMENT_STATUSES,
  DocumentItem,
  DocumentStatus,
} from '../types/crm';
import { summarizeClientDocuments } from '../utils/crmLogic';
import { DocumentStatusTag } from './StatusLabel';

interface DocumentsViewProps {
  clients: Client[];
  documents: DocumentItem[];
  canManage?: boolean;
  onUpdateDocumentStatus: (docId: string, status: DocumentStatus) => void;
  onAddClientDocument: (clientId: string, name: string, status: DocumentStatus) => void;
  onDeleteClientDocument: (docId: string) => void;
  onSelectClient: (clientId: string) => void;
  onValidationError?: (message: string) => void;
}

export function DocumentsView({
  clients,
  documents,
  canManage = true,
  onUpdateDocumentStatus,
  onAddClientDocument,
  onDeleteClientDocument,
  onSelectClient,
  onValidationError,
}: DocumentsViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [expandedClientId, setExpandedClientId] = useState<string | null>(
    clients[0]?.id ?? null
  );
  const [newDocName, setNewDocName] = useState('');
  const [newDocStatus, setNewDocStatus] = useState<DocumentStatus>('Requested');

  const rows = clients
    .map((client) => ({
      client,
      summary: summarizeClientDocuments(client.id, documents),
    }))
    .filter(({ summary }) => summary.requiredDocuments.length > 0 || statusFilter === 'All')
    .filter(({ client, summary }) => {
      const q = search.trim().toLowerCase();
      const matchesSearch =
        q.length === 0 ||
        client.fullName.toLowerCase().includes(q) ||
        client.serviceType.toLowerCase().includes(q) ||
        summary.requiredDocuments.some((d) => d.name.toLowerCase().includes(q));

      const matchesStatus =
        statusFilter === 'All' ||
        summary.overallStatus === statusFilter ||
        summary.requiredDocuments.some((d) => d.status === statusFilter);

      return matchesSearch && matchesStatus;
    });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-display font-bold tracking-tight text-slate-900">
          Document Tracking
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Monitor required, received, and missing client documents across every application.
        </p>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
          <div className="relative flex-1 max-w-sm">
            <label htmlFor="documents-search" className="sr-only">
              Search client documents
            </label>
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="documents-search"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search client or document name..."
              className="w-full h-9 pl-9 pr-3 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-500"
            />
          </div>

          <div>
            <label htmlFor="documents-status-filter" className="sr-only">
              Filter by document status
            </label>
            <select
              id="documents-status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 px-3 text-sm bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-blue-500"
            >
              <option value="All">All Document Statuses</option>
              {DOCUMENT_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="text-xs text-slate-500 tabular-nums">
          {rows.length} client checklists shown
        </div>
      </div>

      {/* Checklist table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[12px] font-medium text-slate-500">
                <th className="py-3 px-4">Client Name</th>
                <th className="py-3 px-3">Required Documents</th>
                <th className="py-3 px-3">Received Documents</th>
                <th className="py-3 px-3">Missing Documents</th>
                <th className="py-3 px-3">Document Status</th>
                <th className="py-3 px-4 text-right">Checklist</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {rows.map(({ client, summary }) => {
                const isExpanded = expandedClientId === client.id;
                const missingNames = summary.missingDocuments.map((d) => d.name).join(', ');
                const receivedNames = summary.receivedDocuments.map((d) => d.name).join(', ');

                return (
                  <Fragment key={client.id}>
                    <tr className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => onSelectClient(client.id)}
                          className="font-medium text-slate-900 hover:text-blue-600 text-left whitespace-nowrap"
                        >
                          {client.fullName}
                        </button>
                        <div className="text-xs text-slate-500 whitespace-nowrap">
                          {client.serviceType} · {client.targetCountry}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-700 tabular-nums">
                        <span className="font-semibold text-slate-900">
                          {summary.requiredDocuments.length}
                        </span>{' '}
                        required
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-600 max-w-[220px]">
                        <div className="font-medium text-emerald-700 tabular-nums">
                          {summary.receivedDocuments.length} received
                        </div>
                        {receivedNames && (
                          <div className="text-[11px] text-slate-500 truncate">{receivedNames}</div>
                        )}
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-600 max-w-[220px]">
                        <div
                          className={`font-medium tabular-nums ${
                            summary.missingDocuments.length > 0
                              ? 'text-amber-700'
                              : 'text-slate-500'
                          }`}
                        >
                          {summary.missingDocuments.length} missing
                        </div>
                        {missingNames && (
                          <div className="text-[11px] text-slate-500 truncate">{missingNames}</div>
                        )}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <DocumentStatusTag status={summary.overallStatus} />
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setExpandedClientId(isExpanded ? null : client.id);
                            setNewDocName('');
                          }}
                          aria-expanded={isExpanded}
                          className="px-2.5 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg inline-flex items-center gap-1"
                        >
                          {isExpanded ? (
                            <>
                              <ChevronDown className="w-3.5 h-3.5" />
                              Hide Items
                            </>
                          ) : (
                            <>
                              <ChevronRight className="w-3.5 h-3.5" />
                              Manage ({summary.requiredDocuments.length})
                            </>
                          )}
                        </button>
                      </td>
                    </tr>

                    {isExpanded && (
                      <tr className="bg-slate-50/70">
                        <td colSpan={6} className="px-6 py-4">
                          <div className="space-y-3">
                            {summary.requiredDocuments.length === 0 ? (
                              <p className="text-xs text-slate-500">
                                No document items added for {client.fullName} yet.
                              </p>
                            ) : (
                              <div className="divide-y divide-slate-200/80 border border-slate-200 rounded-lg bg-white overflow-hidden">
                                {summary.requiredDocuments.map((doc) => (
                                  <div
                                    key={doc.id}
                                    className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                                  >
                                    <div className="min-w-0">
                                      <span className="text-xs font-medium text-slate-900">
                                        {doc.name}
                                      </span>
                                      <span className="ml-2 text-[11px] text-slate-400 tabular-nums">
                                        Updated {doc.updatedAt}
                                      </span>
                                      {doc.notes && (
                                        <p className="text-[11px] text-rose-600 mt-0.5">
                                          {doc.notes}
                                        </p>
                                      )}
                                    </div>

                                    <div className="flex items-center gap-2 shrink-0">
                                      <select
                                        aria-label={`Document status for ${doc.name} (${client.fullName})`}
                                        value={doc.status}
                                        disabled={!canManage}
                                        onChange={(e) =>
                                          onUpdateDocumentStatus(
                                            doc.id,
                                            e.target.value as DocumentStatus
                                          )
                                        }
                                        className="h-8 px-2.5 text-xs rounded-md border border-slate-200 bg-white disabled:bg-slate-50 text-slate-800 focus:outline-none focus:border-blue-500"
                                      >
                                        {DOCUMENT_STATUSES.map((st) => (
                                          <option key={st} value={st}>
                                            {st}
                                          </option>
                                        ))}
                                      </select>

                                      {canManage && (
                                        <button
                                          type="button"
                                          onClick={() => onDeleteClientDocument(doc.id)}
                                          aria-label={`Remove ${doc.name}`}
                                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}

                            {/* Add document item inline */}
                            {canManage && (
                              <form
                                onSubmit={(e) => {
                                  e.preventDefault();
                                  if (!newDocName.trim()) {
                                    onValidationError?.('Enter a document name before adding.');
                                    return;
                                  }
                                  onAddClientDocument(client.id, newDocName, newDocStatus);
                                  setNewDocName('');
                                }}
                                className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1"
                              >
                                <input
                                  type="text"
                                  value={newDocName}
                                  onChange={(e) => setNewDocName(e.target.value)}
                                  placeholder={`Add required document for ${client.fullName}...`}
                                  aria-label={`New document name for ${client.fullName}`}
                                  className="flex-1 h-8 px-3 text-xs rounded-md border border-slate-200 bg-white focus:outline-none focus:border-blue-500"
                                />
                                <select
                                  value={newDocStatus}
                                  onChange={(e) => setNewDocStatus(e.target.value as DocumentStatus)}
                                  aria-label="Initial document status"
                                  className="h-8 px-2.5 text-xs rounded-md border border-slate-200 bg-white"
                                >
                                  {DOCUMENT_STATUSES.map((st) => (
                                    <option key={st} value={st}>
                                      {st}
                                    </option>
                                  ))}
                                </select>
                                <button
                                  type="submit"
                                  className="h-8 px-3 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md inline-flex items-center justify-center gap-1 whitespace-nowrap"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                  Add Document
                                </button>
                              </form>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
