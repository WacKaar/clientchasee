import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CalendarClock,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Edit3,
  Globe,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { Client, FollowUp, TeamMember } from '../types/crm';
import {
  addDaysToIsoDate,
  CategorizedFollowUps,
  daysBetweenIsoDates,
} from '../utils/crmLogic';

interface FollowUpsViewProps {
  clients: Client[];
  team: TeamMember[];
  categorized: CategorizedFollowUps;
  referenceDate: string;
  orgTimeZone: string;
  orgNowTime: string;
  canManage?: boolean;
  onOpenCreateModal: (clientId?: string) => void;
  onOpenEditModal: (item: FollowUp) => void;
  onRequestComplete: (item: FollowUp) => void;
  onReopenFollowUp: (id: string) => void;
  onScheduleNextFollowUp: (item: FollowUp) => void;
  onReschedule: (id: string, newDate: string, newTime?: string) => void;
  onDelete: (id: string) => void;
  onSelectClient: (clientId: string) => void;
  onValidationError?: (message: string) => void;
}

type FollowUpTab = 'all' | 'today' | 'upcoming' | 'overdue' | 'completed';

export function FollowUpsView({
  clients,
  team,
  categorized,
  referenceDate,
  orgTimeZone,
  orgNowTime,
  canManage = true,
  onOpenCreateModal,
  onOpenEditModal,
  onRequestComplete,
  onReopenFollowUp,
  onScheduleNextFollowUp,
  onReschedule,
  onDelete,
  onSelectClient,
  onValidationError,
}: FollowUpsViewProps) {
  const [activeTab, setActiveTab] = useState<FollowUpTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [assigneeFilter, setAssigneeFilter] = useState('All');

  const [rescheduleTarget, setRescheduleTarget] = useState<FollowUp | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState(referenceDate);
  const [rescheduleTime, setRescheduleTime] = useState('10:00');

  const clientMap = useMemo(() => new Map(clients.map((c) => [c.id, c])), [clients]);

  const assigneeOptions = useMemo(() => {
    const names = new Set<string>();
    team.filter((m) => m.active).forEach((m) => names.add(m.name));
    [
      ...categorized.overdue,
      ...categorized.today,
      ...categorized.upcoming,
      ...categorized.completed,
    ].forEach((f) => {
      if (f.assignedTo) names.add(f.assignedTo);
    });
    return ['All', ...Array.from(names)];
  }, [team, categorized]);

  const filterBucket = (items: FollowUp[]): FollowUp[] => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      const client = clientMap.get(item.clientId);
      const matchesSearch =
        q.length === 0 ||
        item.title.toLowerCase().includes(q) ||
        item.notes.toLowerCase().includes(q) ||
        (item.outcome ?? '').toLowerCase().includes(q) ||
        (client?.fullName ?? '').toLowerCase().includes(q);
      const matchesAssignee =
        assigneeFilter === 'All' || item.assignedTo === assigneeFilter;
      return matchesSearch && matchesAssignee;
    });
  };

  const filteredCategorized: CategorizedFollowUps = {
    overdue: filterBucket(categorized.overdue),
    today: filterBucket(categorized.today),
    upcoming: filterBucket(categorized.upcoming),
    completed: filterBucket(categorized.completed),
  };

  const tabs: Array<{ id: FollowUpTab; label: string; count: number }> = [
    {
      id: 'all',
      label: 'All Buckets',
      count:
        filteredCategorized.overdue.length +
        filteredCategorized.today.length +
        filteredCategorized.upcoming.length +
        filteredCategorized.completed.length,
    },
    { id: 'today', label: "Today's Follow-ups", count: filteredCategorized.today.length },
    { id: 'upcoming', label: 'Upcoming', count: filteredCategorized.upcoming.length },
    { id: 'overdue', label: 'Overdue', count: filteredCategorized.overdue.length },
    { id: 'completed', label: 'Completed', count: filteredCategorized.completed.length },
  ];

  const renderBucket = (
    title: string,
    items: FollowUp[],
    bucketType: 'overdue' | 'today' | 'upcoming' | 'completed'
  ) => (
    <section
      key={bucketType}
      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50/70">
        <div className="flex items-center gap-2">
          {bucketType === 'overdue' && (
            <AlertCircle className="w-4 h-4 text-rose-600" aria-hidden="true" />
          )}
          {bucketType === 'today' && (
            <Clock className="w-4 h-4 text-blue-600" aria-hidden="true" />
          )}
          {bucketType === 'upcoming' && (
            <CalendarClock className="w-4 h-4 text-slate-600" aria-hidden="true" />
          )}
          {bucketType === 'completed' && (
            <CheckCircle2 className="w-4 h-4 text-emerald-600" aria-hidden="true" />
          )}
          <h2 className="text-sm font-display font-semibold text-slate-900">{title}</h2>
        </div>
        <span className="text-xs font-medium text-slate-500 tabular-nums">{items.length} tasks</span>
      </div>

      {items.length === 0 ? (
        <div className="px-5 py-8 text-center text-xs text-slate-500">
          No follow-ups in {title.toLowerCase()}.
        </div>
      ) : (
        <div className="divide-y divide-slate-100">
          {items.map((item) => {
            const client = clientMap.get(item.clientId);
            const overdueDays =
              bucketType === 'overdue'
                ? Math.max(1, daysBetweenIsoDates(item.dueDate, referenceDate))
                : 0;
            const todayTimePassed =
              bucketType === 'today' && !item.completed && item.dueTime < orgNowTime;

            return (
              <div
                key={item.id}
                className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/60"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`text-sm font-medium ${
                        item.completed ? 'line-through text-slate-400' : 'text-slate-900'
                      }`}
                    >
                      {item.title}
                    </span>
                    <span className="text-xs text-slate-400" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-xs font-medium text-slate-600">{item.type}</span>
                    {bucketType === 'overdue' && (
                      <span className="px-2 py-0.5 text-[11px] font-medium rounded-md bg-rose-50 text-rose-700 border border-rose-200 tabular-nums">
                        {overdueDays}d overdue
                      </span>
                    )}
                    {todayTimePassed && (
                      <span className="px-2 py-0.5 text-[11px] font-medium rounded-md bg-amber-50 text-amber-800 border border-amber-200">
                        Time passed ({item.dueTime})
                      </span>
                    )}
                    {item.completed && item.outcome && (
                      <span className="px-2 py-0.5 text-[11px] font-medium rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200">
                        Outcome: {item.outcome}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                    <button
                      type="button"
                      onClick={() => onSelectClient(item.clientId)}
                      className="font-medium text-blue-600 hover:underline"
                    >
                      {client?.fullName ?? 'Unknown Client'}
                    </button>
                    <span aria-hidden="true">·</span>
                    <span
                      className={`tabular-nums ${
                        bucketType === 'overdue' ? 'text-rose-700 font-medium' : ''
                      }`}
                    >
                      {item.dueDate} at {item.dueTime}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Assigned to {item.assignedTo}</span>
                    {item.completed && item.completedAt && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums text-emerald-700">
                          Completed {item.completedAt}
                          {item.completedTime ? ` at ${item.completedTime}` : ''}
                        </span>
                      </>
                    )}
                  </div>

                  {item.notes && <p className="text-xs text-slate-500">{item.notes}</p>}
                  {item.completed && item.outcomeNotes && (
                    <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200/80 rounded-lg px-2.5 py-1.5">
                      <span className="font-medium text-slate-800">Outcome notes:</span>{' '}
                      {item.outcomeNotes}
                    </p>
                  )}
                </div>

                {canManage && (
                  <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                    {item.completed ? (
                      <>
                        <button
                          type="button"
                          onClick={() => onScheduleNextFollowUp(item)}
                          className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 whitespace-nowrap inline-flex items-center gap-1"
                        >
                          <CalendarPlus className="w-3.5 h-3.5" />
                          Schedule Next
                        </button>
                        <button
                          type="button"
                          onClick={() => onReopenFollowUp(item.id)}
                          className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 whitespace-nowrap inline-flex items-center gap-1"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Reopen
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => onRequestComplete(item)}
                          className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 whitespace-nowrap inline-flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Complete
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRescheduleTarget(item);
                            setRescheduleDate(item.dueDate < referenceDate ? referenceDate : item.dueDate);
                            setRescheduleTime(item.dueTime);
                          }}
                          className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 whitespace-nowrap inline-flex items-center gap-1"
                        >
                          <Calendar className="w-3.5 h-3.5" />
                          Reschedule
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => onOpenEditModal(item)}
                      aria-label={`Edit follow-up "${item.title}"`}
                      className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(item.id)}
                      aria-label={`Delete follow-up "${item.title}"`}
                      className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-md"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );

  const reschedulePresets = [
    { label: 'Today', date: referenceDate },
    { label: 'Tomorrow', date: addDaysToIsoDate(referenceDate, 1) },
    { label: '+3 Days', date: addDaysToIsoDate(referenceDate, 3) },
    { label: '+1 Week', date: addDaysToIsoDate(referenceDate, 7) },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-bold tracking-tight text-slate-900">
            Follow-ups
          </h1>
          <div className="flex flex-wrap items-center gap-2 mt-1">
            <p className="text-sm text-slate-600">
              Schedule client touchpoints, record outcomes, and keep cases on track.
            </p>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-[11px] font-medium text-slate-600 tabular-nums">
              <Globe className="w-3 h-3 text-slate-500" />
              {orgTimeZone} · Today {referenceDate} ({orgNowTime})
            </span>
          </div>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={() => onOpenCreateModal()}
            className="h-9 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            Schedule Follow-up
          </button>
        )}
      </div>

      {/* Filters & segmented bucket bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-xl w-fit">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap inline-flex items-center gap-1.5 ${
                activeTab === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>{tab.label}</span>
              <span className="tabular-nums text-slate-400">{tab.count}</span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-56">
            <Search
              className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search follow-ups or clients..."
              aria-label="Search follow-ups"
              className="w-full h-9 pl-8 pr-3 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
            />
          </div>
          <select
            aria-label="Filter follow-ups by team member"
            value={assigneeFilter}
            onChange={(e) => setAssigneeFilter(e.target.value)}
            className="h-9 px-3 text-xs bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-blue-500"
          >
            {assigneeOptions.map((name) => (
              <option key={name} value={name}>
                {name === 'All' ? 'All Team Members' : name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Follow-up buckets */}
      <div className="space-y-5">
        {(activeTab === 'all' || activeTab === 'overdue') &&
          renderBucket('Overdue Follow-ups', filteredCategorized.overdue, 'overdue')}
        {(activeTab === 'all' || activeTab === 'today') &&
          renderBucket("Today's Follow-ups", filteredCategorized.today, 'today')}
        {(activeTab === 'all' || activeTab === 'upcoming') &&
          renderBucket('Upcoming Follow-ups', filteredCategorized.upcoming, 'upcoming')}
        {(activeTab === 'all' || activeTab === 'completed') &&
          renderBucket('Completed Follow-ups', filteredCategorized.completed, 'completed')}
      </div>

      {/* Reschedule Modal */}
      {rescheduleTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reschedule-title"
        >
          <div className="bg-white border border-slate-200 rounded-xl shadow-xl w-full max-w-sm p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 id="reschedule-title" className="text-base font-display font-semibold text-slate-900">
                Reschedule Follow-up
              </h2>
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                aria-label="Close reschedule modal"
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600">{rescheduleTarget.title}</p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="reschedule-date"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  New Date
                </label>
                <input
                  id="reschedule-date"
                  type="date"
                  value={rescheduleDate}
                  onChange={(e) => setRescheduleDate(e.target.value)}
                  className="w-full h-9 px-2.5 text-sm rounded-lg border border-slate-200"
                />
              </div>
              <div>
                <label
                  htmlFor="reschedule-time"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  New Time ({orgTimeZone})
                </label>
                <input
                  id="reschedule-time"
                  type="time"
                  value={rescheduleTime}
                  onChange={(e) => setRescheduleTime(e.target.value)}
                  className="w-full h-9 px-2.5 text-sm rounded-lg border border-slate-200"
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {reschedulePresets.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => setRescheduleDate(p.date)}
                  className={`px-2 py-1 text-[11px] font-medium rounded-md border ${
                    rescheduleDate === p.date
                      ? 'border-blue-600 bg-blue-50 text-blue-700'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!rescheduleDate) {
                    onValidationError?.('Select a valid date before saving.');
                    return;
                  }
                  onReschedule(rescheduleTarget.id, rescheduleDate, rescheduleTime);
                  setRescheduleTarget(null);
                }}
                className="px-3.5 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
              >
                Save New Date
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
