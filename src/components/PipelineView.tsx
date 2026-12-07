import { useState } from 'react';
import { GripVertical, Search } from 'lucide-react';
import { Client, PIPELINE_STAGES, PipelineStage, TeamMember } from '../types/crm';
import { filterClients } from '../utils/crmLogic';
import { InitialsAvatar } from './StatusLabel';

interface PipelineViewProps {
  clients: Client[];
  team: TeamMember[];
  canEdit?: boolean;
  onMoveStage: (clientId: string, newStage: PipelineStage) => void;
  onSelectClient: (clientId: string) => void;
}

function getStageHeaderAccent(stage: PipelineStage): string {
  if (stage === 'Completed') return 'text-emerald-700';
  if (stage === 'Rejected / Closed') return 'text-rose-700';
  if (stage === 'Documents Pending' || stage === 'Agreement Pending') return 'text-amber-700';
  if (stage === 'Application Submitted' || stage === 'Awaiting Decision') return 'text-blue-700';
  return 'text-slate-900';
}

export function PipelineView({
  clients,
  team,
  canEdit = true,
  onMoveStage,
  onSelectClient,
}: PipelineViewProps) {
  const [search, setSearch] = useState('');
  const [consultantFilter, setConsultantFilter] = useState('All');
  const [draggedClientId, setDraggedClientId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<PipelineStage | null>(null);

  const visibleClients = filterClients(clients, {
    search,
    status: 'All',
    consultant: consultantFilter,
  });

  const consultants = Array.from(
    new Set([...team.map((t) => t.name), ...clients.map((c) => c.assignedConsultant)])
  );

  return (
    <div className="space-y-5 min-w-0 max-w-full">
      {/* Header + filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-bold tracking-tight text-slate-900">
            Application Pipeline
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Drag client cards between stages or use the stage selector on any card to update progress.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-full sm:w-56">
            <label htmlFor="pipeline-search" className="sr-only">
              Filter pipeline by client
            </label>
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="pipeline-search"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter clients..."
              className="w-full h-9 pl-9 pr-3 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label htmlFor="pipeline-consultant" className="sr-only">
              Filter pipeline by consultant
            </label>
            <select
              id="pipeline-consultant"
              value={consultantFilter}
              onChange={(e) => setConsultantFilter(e.target.value)}
              className="h-9 px-3 text-sm bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-blue-500"
            >
              <option value="All">All Consultants</option>
              {consultants.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Horizontal Kanban Board */}
      <div className="w-full max-w-full overflow-hidden [contain:layout_inline-size]">
        <div
          className="flex gap-4 overflow-x-auto pb-4 cc-scroll"
          aria-label="Application pipeline Kanban board"
        >
        {PIPELINE_STAGES.map((stage) => {
          const stageClients = visibleClients.filter((c) => c.status === stage);
          const isDropTarget = dragOverStage === stage;

          return (
            <section
              key={stage}
              aria-label={`${stage} stage (${stageClients.length} clients)`}
              onDragOver={(e) => {
                if (!canEdit) return;
                e.preventDefault();
                if (dragOverStage !== stage) setDragOverStage(stage);
              }}
              onDragLeave={() => {
                if (dragOverStage === stage) setDragOverStage(null);
              }}
              onDrop={(e) => {
                if (!canEdit) return;
                e.preventDefault();
                const droppedId = e.dataTransfer.getData('text/plain') || draggedClientId;
                if (droppedId) {
                  onMoveStage(droppedId, stage);
                }
                setDraggedClientId(null);
                setDragOverStage(null);
              }}
              className={`w-[272px] shrink-0 rounded-xl border transition-colors flex flex-col max-h-[calc(100vh-230px)] ${
                isDropTarget
                  ? 'bg-blue-50/70 border-blue-400'
                  : 'bg-slate-100/80 border-slate-200/90'
              }`}
            >
              {/* Column header */}
              <div className="px-3.5 py-3 border-b border-slate-200/80 flex items-center justify-between gap-2 bg-white/75 rounded-t-xl">
                <h2 className={`text-xs font-semibold truncate ${getStageHeaderAccent(stage)}`}>
                  {stage}
                </h2>
                <span className="text-xs font-semibold text-slate-500 tabular-nums shrink-0">
                  {stageClients.length}
                </span>
              </div>

              {/* Cards */}
              <div className="p-2.5 space-y-2.5 overflow-y-auto flex-1 cc-scroll min-h-[160px]">
                {stageClients.length === 0 ? (
                  <div className="py-8 px-3 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-lg bg-white/50">
                    Drop client here
                  </div>
                ) : (
                  stageClients.map((client) => (
                    <article
                      key={client.id}
                      draggable={canEdit}
                      onDragStart={(e) => {
                        if (!canEdit) return;
                        setDraggedClientId(client.id);
                        e.dataTransfer.setData('text/plain', client.id);
                        e.dataTransfer.effectAllowed = 'move';
                      }}
                      onDragEnd={() => {
                        setDraggedClientId(null);
                        setDragOverStage(null);
                      }}
                      className={`bg-white border border-slate-200 rounded-lg p-3 space-y-2.5 shadow-2xs hover:border-blue-300 transition-colors ${
                        canEdit ? 'cursor-grab active:cursor-grabbing' : ''
                      } ${draggedClientId === client.id ? 'opacity-60' : ''}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectClient(client.id)}
                          className="flex items-center gap-2 text-left min-w-0 group focus:outline-none"
                        >
                          <InitialsAvatar name={client.fullName} size="sm" />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-900 group-hover:text-blue-600 truncate">
                              {client.fullName}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {client.serviceType} · {client.targetCountry}
                            </div>
                          </div>
                        </button>
                        <GripVertical
                          className="w-3.5 h-3.5 text-slate-300 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                      </div>

                      <div className="text-[11px] text-slate-500 flex items-center justify-between">
                        <span className="truncate">{client.assignedConsultant}</span>
                        <span className="tabular-nums shrink-0">{client.dateAdded}</span>
                      </div>

                      {/* Accessible stage move selector */}
                      <div>
                        <label htmlFor={`move-stage-${client.id}`} className="sr-only">
                          Move {client.fullName} to stage
                        </label>
                        <select
                          id={`move-stage-${client.id}`}
                          value={client.status}
                          disabled={!canEdit}
                          onChange={(e) =>
                            onMoveStage(client.id, e.target.value as PipelineStage)
                          }
                          className="w-full h-7 px-2 text-[11px] font-medium rounded-md border border-slate-200 bg-slate-50 disabled:opacity-75 text-slate-700 hover:bg-white focus:outline-none focus:border-blue-500"
                        >
                          {PIPELINE_STAGES.map((targetStage) => (
                            <option key={targetStage} value={targetStage}>
                              Stage: {targetStage}
                            </option>
                          ))}
                        </select>
                      </div>
                    </article>
                  ))
                )}
              </div>
            </section>
          );
        })}
        </div>
      </div>
    </div>
  );
}
