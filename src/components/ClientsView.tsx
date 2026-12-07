import { useState } from 'react';
import { Archive, ArchiveRestore, Edit3, Eye, Plus, Search, Trash2, X } from 'lucide-react';
import { Client, PIPELINE_STAGES, TeamMember } from '../types/crm';
import { filterClients } from '../utils/crmLogic';
import { InitialsAvatar, StageTag } from './StatusLabel';

interface ClientsViewProps {
  clients: Client[];
  team: TeamMember[];
  searchQuery: string;
  canCreate?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  onSearchChange: (value: string) => void;
  onAddClient: () => void;
  onEditClient: (client: Client) => void;
  onArchiveClient: (client: Client) => void;
  onRestoreClient: (client: Client) => void;
  onViewClient: (clientId: string) => void;
  onDeleteClient: (clientId: string) => void;
}

export function ClientsView({
  clients,
  team,
  searchQuery,
  canCreate = true,
  canEdit = true,
  canDelete = true,
  onSearchChange,
  onAddClient,
  onEditClient,
  onArchiveClient,
  onRestoreClient,
  onViewClient,
  onDeleteClient,
}: ClientsViewProps) {
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [consultantFilter, setConsultantFilter] = useState<string>('All');
  const [archiveFilter, setArchiveFilter] = useState<'active' | 'archived' | 'all'>('active');

  const filtered = filterClients(clients, {
    search: searchQuery,
    status: statusFilter,
    consultant: consultantFilter,
    archived: archiveFilter,
  });

  const consultants = Array.from(
    new Set([...team.map((t) => t.name), ...clients.map((c) => c.assignedConsultant)])
  );

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    statusFilter !== 'All' ||
    consultantFilter !== 'All' ||
    archiveFilter !== 'active';

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-bold tracking-tight text-slate-900">Clients</h1>
          <p className="text-sm text-slate-600 mt-1">
            Manage client records, assigned consultants, and active visa inquiries.
          </p>
        </div>
        {canCreate && (
          <button
            type="button"
            onClick={onAddClient}
            className="h-9 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            Add Client
          </button>
        )}
      </div>

      {/* Filters bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
          <div className="relative flex-1 max-w-sm">
            <label htmlFor="clients-search-input" className="sr-only">
              Search clients
            </label>
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="clients-search-input"
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search name, email, phone, or country..."
              className="w-full h-9 pl-9 pr-8 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear client search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 min-w-0">
            <div className="w-full sm:w-auto min-w-0">
              <label htmlFor="clients-status-filter" className="sr-only">
                Filter by application status
              </label>
              <select
                id="clients-status-filter"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full sm:w-auto h-9 px-3 text-sm bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-blue-500"
              >
                <option value="All">All Statuses</option>
                {PIPELINE_STAGES.map((stage) => (
                  <option key={stage} value={stage}>
                    {stage}
                  </option>
                ))}
              </select>
            </div>

            <div className="w-full sm:w-auto min-w-0">
              <label htmlFor="clients-consultant-filter" className="sr-only">
                Filter by assigned consultant
              </label>
              <select
                id="clients-consultant-filter"
                value={consultantFilter}
                onChange={(e) => setConsultantFilter(e.target.value)}
                className="w-full sm:w-auto h-9 px-3 text-sm bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-blue-500"
              >
                <option value="All">All Consultants</option>
                {consultants.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>

            <div className="w-full sm:w-auto min-w-0">
              <label htmlFor="clients-archive-filter" className="sr-only">
                Filter by archive status
              </label>
              <select
                id="clients-archive-filter"
                value={archiveFilter}
                onChange={(e) => setArchiveFilter(e.target.value as 'active' | 'archived' | 'all')}
                className="w-full sm:w-auto h-9 px-3 text-sm bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-blue-500"
              >
                <option value="active">Active Clients</option>
                <option value="archived">Archived Clients</option>
                <option value="all">All Clients</option>
              </select>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between md:justify-end gap-3 text-xs text-slate-500">
          <span className="tabular-nums">
            Showing <strong className="text-slate-900">{filtered.length}</strong> of{' '}
            <strong className="text-slate-900">{clients.length}</strong> clients
          </span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                onSearchChange('');
                setStatusFilter('All');
                setConsultantFilter('All');
                setArchiveFilter('active');
              }}
              className="text-blue-600 hover:text-blue-700 font-medium whitespace-nowrap"
            >
              Reset filters
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="py-14 px-6 text-center">
            <p className="text-sm font-medium text-slate-900">No matching clients found</p>
            <p className="text-xs text-slate-500 mt-1">
              Try adjusting your search or filter criteria, or add a new client.
            </p>
            {canCreate && (
              <button
                type="button"
                onClick={onAddClient}
                className="mt-4 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Client
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[12px] font-medium text-slate-500">
                  <th className="py-3 px-3">Full Name</th>
                  <th className="py-3 px-2.5">Email</th>
                  <th className="py-3 px-2.5">Phone</th>
                  <th className="py-3 px-2.5">Service Type</th>
                  <th className="py-3 px-2.5">Consultant</th>
                  <th className="py-3 px-2.5">Application Status</th>
                  <th className="py-3 px-2.5">Date Added</th>
                  <th className="py-3 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((client) => (
                  <tr
                    key={client.id}
                    className={`hover:bg-slate-50/80 transition-colors ${
                      client.archived ? 'bg-slate-50/40' : ''
                    }`}
                  >
                    <td className="py-3 px-3">
                      <button
                        type="button"
                        onClick={() => onViewClient(client.id)}
                        className="flex items-center gap-2.5 text-left group focus:outline-none"
                      >
                        <InitialsAvatar name={client.fullName} size="sm" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 font-medium text-slate-900 group-hover:text-blue-600 whitespace-nowrap">
                            <span>{client.fullName}</span>
                            {client.archived && (
                              <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200 text-[10px] font-medium">
                                Archived
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500 whitespace-nowrap">
                            {client.targetCountry}
                          </div>
                        </div>
                      </button>
                    </td>
                    <td className="py-3 px-2.5 text-xs text-slate-600 whitespace-nowrap max-w-[190px] truncate">
                      {client.email}
                    </td>
                    <td className="py-3 px-2.5 text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {client.phone}
                    </td>
                    <td className="py-3 px-2.5 text-xs font-medium text-slate-700 whitespace-nowrap">
                      {client.serviceType}
                    </td>
                    <td className="py-3 px-2.5 text-xs text-slate-600 whitespace-nowrap">
                      {client.assignedConsultant}
                    </td>
                    <td className="py-3 px-2.5 whitespace-nowrap">
                      <StageTag stage={client.status} />
                    </td>
                    <td className="py-3 px-2.5 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                      {client.dateAdded}
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => onViewClient(client.id)}
                          aria-label={`View ${client.fullName}`}
                          className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-md"
                          title="View details"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => onEditClient(client)}
                            aria-label={`Edit ${client.fullName}`}
                            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md"
                            title="Edit client"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                        )}
                        {canEdit &&
                          (client.archived ? (
                            <button
                              type="button"
                              onClick={() => onRestoreClient(client)}
                              aria-label={`Restore ${client.fullName}`}
                              className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-md"
                              title="Restore client"
                            >
                              <ArchiveRestore className="w-4 h-4" />
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onArchiveClient(client)}
                              aria-label={`Archive ${client.fullName}`}
                              className="p-1.5 text-slate-500 hover:text-amber-700 hover:bg-amber-50 rounded-md"
                              title="Archive client"
                            >
                              <Archive className="w-4 h-4" />
                            </button>
                          ))}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => onDeleteClient(client.id)}
                            aria-label={`Delete ${client.fullName}`}
                            className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-md"
                            title="Delete client"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
