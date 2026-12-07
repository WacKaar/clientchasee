import { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { Client, FollowUp, NavSection, PIPELINE_STAGES } from '../types/crm';
import { CategorizedFollowUps, computeMonthlyGrowthData, DashboardMetrics } from '../utils/crmLogic';
import { InitialsAvatar, StageTag } from './StatusLabel';

interface DashboardViewProps {
  metrics: DashboardMetrics;
  clients: Client[];
  categorizedFollowUps: CategorizedFollowUps;
  referenceDate: string;
  orgTimeZone: string;
  onNavigate: (section: NavSection) => void;
  onSelectClient: (clientId: string) => void;
  onRequestCompleteFollowUp: (followUp: FollowUp) => void;
  onRescheduleToToday: (followUpId: string) => void;
}

export function DashboardView({
  metrics,
  clients,
  categorizedFollowUps,
  referenceDate,
  orgTimeZone,
  onNavigate,
  onSelectClient,
  onRequestCompleteFollowUp,
  onRescheduleToToday,
}: DashboardViewProps) {
  const [hoveredMonthIndex, setHoveredMonthIndex] = useState<number | null>(null);

  const statCards: Array<{
    label: string;
    value: number;
    subtext: string;
    target: NavSection;
    tone: 'neutral' | 'blue' | 'amber' | 'emerald';
  }> = [
    {
      label: 'Total Clients',
      value: metrics.totalClients,
      subtext: 'All active records',
      target: 'clients',
      tone: 'neutral',
    },
    {
      label: 'New Leads',
      value: metrics.newLeads,
      subtext: 'Awaiting assessment',
      target: 'applications',
      tone: 'blue',
    },
    {
      label: 'Active Applications',
      value: metrics.activeApplications,
      subtext: 'In active stages',
      target: 'applications',
      tone: 'blue',
    },
    {
      label: 'Follow-ups Due',
      value: metrics.followUpsDue,
      subtext: `${categorizedFollowUps.overdue.length} overdue · ${categorizedFollowUps.today.length} today`,
      target: 'followups',
      tone: 'amber',
    },
    {
      label: 'Pending Documents',
      value: metrics.pendingDocuments,
      subtext: 'Missing or requested',
      target: 'documents',
      tone: 'amber',
    },
    {
      label: 'Completed Cases',
      value: metrics.completedCases,
      subtext: 'Finalized cases',
      target: 'reports',
      tone: 'emerald',
    },
  ];

  const recentClients = [...clients]
    .sort((a, b) => b.dateAdded.localeCompare(a.dateAdded))
    .slice(0, 6);

  const upcomingList = [...categorizedFollowUps.today, ...categorizedFollowUps.upcoming].slice(0, 5);
  const overdueList = categorizedFollowUps.overdue.slice(0, 4);

  const clientMap = new Map(clients.map((c) => [c.id, c]));

  const monthlyData = computeMonthlyGrowthData(clients, referenceDate);

  const rawMaxMonthly = Math.max(
    6,
    ...monthlyData.map((d) => d.newClients),
    ...monthlyData.map((d) => d.completed)
  );
  const maxMonthlyVal = Math.ceil(rawMaxMonthly / 3) * 3;
  const yTicks = [maxMonthlyVal, Math.round((maxMonthlyVal * 2) / 3), Math.round(maxMonthlyVal / 3), 0];

  const pipelineCounts = PIPELINE_STAGES.map((stage) => ({
    stage,
    count: clients.filter((c) => c.status === stage).length,
  })).filter((item) => item.count > 0);

  const maxStageCount = Math.max(...pipelineCounts.map((s) => s.count), 1);

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-bold tracking-tight text-slate-900">
            Consultancy Overview
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Client intake, active visa applications, and daily follow-up priorities.
          </p>
        </div>
        <div className="text-xs font-medium text-slate-500 tabular-nums">
          Today ({orgTimeZone}): {referenceDate}
        </div>
      </div>

      {/* 6 Statistics cards */}
      <section aria-label="Key metrics" className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        {statCards.map((card) => (
          <button
            key={card.label}
            type="button"
            onClick={() => onNavigate(card.target)}
            className="group text-left bg-white border border-slate-200 rounded-xl p-4 hover:border-blue-300 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500 truncate">{card.label}</span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-blue-600 transition-colors shrink-0" />
            </div>
            <div className="mt-2.5 text-2xl font-display font-bold text-slate-900 tabular-nums">
              {card.value}
            </div>
            <p className="mt-1 text-xs text-slate-500 truncate">{card.subtext}</p>
          </button>
        ))}
      </section>

      {/* Middle Analytics: Monthly Client Growth & Application Status Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Monthly Client Growth Chart */}
        <section className="lg:col-span-7 min-w-0 bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="text-base font-display font-semibold text-slate-900">
                Monthly Client Growth
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                New client intakes vs. completed cases over the last 6 months
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-blue-600" aria-hidden="true" />
                New Clients
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-slate-300" aria-hidden="true" />
                Completed
              </span>
            </div>
          </div>

          <div className="flex-1 min-h-[260px] flex gap-2 sm:gap-3 pt-4 min-w-0">
            {/* Y-axis scale */}
            <div className="flex flex-col justify-between pb-7 text-[11px] text-slate-400 tabular-nums select-none text-right w-5 sm:w-6 shrink-0">
              {yTicks.map((tick) => (
                <span key={tick}>{tick}</span>
              ))}
            </div>

            {/* Chart plot area */}
            <div className="flex-1 min-w-0 relative flex flex-col">
              <div className="flex-1 relative flex items-end justify-between gap-1.5 sm:gap-3 border-b border-slate-200">
                {/* Horizontal gridlines */}
                <div
                  aria-hidden="true"
                  className="absolute inset-0 flex flex-col justify-between pointer-events-none"
                >
                  <div className="border-t border-dashed border-slate-100 w-full" />
                  <div className="border-t border-dashed border-slate-100 w-full" />
                  <div className="border-t border-dashed border-slate-100 w-full" />
                  <div />
                </div>

                {monthlyData.map((item, idx) => {
                  const newHeightPct = Math.round((item.newClients / maxMonthlyVal) * 100);
                  const completedHeightPct = Math.round((item.completed / maxMonthlyVal) * 100);
                  const isHovered = hoveredMonthIndex === idx;

                  return (
                    <div
                      key={item.month}
                      onMouseEnter={() => setHoveredMonthIndex(idx)}
                      onMouseLeave={() => setHoveredMonthIndex(null)}
                      className="flex-1 min-w-0 flex items-end justify-center gap-1 sm:gap-1.5 h-full relative z-10"
                    >
                      {isHovered && (
                        <div className="absolute -top-3 bg-slate-900 text-white text-[11px] rounded-md px-2 py-1 whitespace-nowrap z-20 tabular-nums shadow-sm">
                          {item.month}: {item.newClients} new · {item.completed} done
                        </div>
                      )}
                      <div
                        className="w-3 sm:w-7 bg-blue-600 hover:bg-blue-700 rounded-t-md transition-colors"
                        style={{ height: `${Math.max(newHeightPct, 12)}%` }}
                        title={`${item.month}: ${item.newClients} new clients`}
                      >
                        <span className="sr-only">{item.newClients} new clients</span>
                      </div>
                      <div
                        className="w-3 sm:w-7 bg-slate-200 hover:bg-slate-300 rounded-t-md transition-colors"
                        style={{ height: `${Math.max(completedHeightPct, 10)}%` }}
                        title={`${item.month}: ${item.completed} completed cases`}
                      >
                        <span className="sr-only">{item.completed} completed cases</span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* X-axis labels */}
              <div className="flex items-center justify-between gap-1.5 sm:gap-3 pt-2.5">
                {monthlyData.map((item) => (
                  <div
                    key={item.month}
                    className="flex-1 min-w-0 text-center text-xs font-medium text-slate-600"
                  >
                    <span>{item.month}</span>
                    <span className="hidden sm:inline ml-1 text-[11px] text-slate-400 tabular-nums">
                      ({item.newClients})
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Application Status Overview */}
        <section className="lg:col-span-5 min-w-0 bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-display font-semibold text-slate-900">
                Application Status Overview
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Active distribution across pipeline stages
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('applications')}
              className="text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap"
            >
              Open Pipeline
            </button>
          </div>

          <div className="space-y-2.5 flex-1 overflow-y-auto pr-1">
            {pipelineCounts.map((row) => {
              const widthPct = Math.round((row.count / maxStageCount) * 100);
              return (
                <div key={row.stage} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700 truncate pr-2">{row.stage}</span>
                    <span className="tabular-nums font-semibold text-slate-900">{row.count}</span>
                  </div>
                  <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        row.stage === 'Completed'
                          ? 'bg-emerald-600'
                          : row.stage === 'Rejected / Closed'
                            ? 'bg-rose-500'
                            : 'bg-blue-600'
                      }`}
                      style={{ width: `${Math.max(widthPct, 8)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Bottom: Recent Clients table + Upcoming Follow-ups + Overdue Tasks */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Recent Clients Table */}
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-display font-semibold text-slate-900">
                Recent Clients
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Latest leads and active visa inquiries
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('clients')}
              className="text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap"
            >
              View all clients
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[12px] font-medium text-slate-500">
                  <th className="py-2.5 px-4">Client</th>
                  <th className="py-2.5 px-3">Service</th>
                  <th className="py-2.5 px-3 hidden sm:table-cell">Consultant</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-4 text-right">Added</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {recentClients.map((client) => (
                  <tr
                    key={client.id}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="py-2.5 px-4">
                      <button
                        type="button"
                        onClick={() => onSelectClient(client.id)}
                        className="flex items-center gap-2.5 text-left group focus:outline-none"
                      >
                        <InitialsAvatar name={client.fullName} size="sm" />
                        <div className="min-w-0">
                          <div className="font-medium text-slate-900 group-hover:text-blue-600 truncate">
                            {client.fullName}
                          </div>
                          <div className="text-xs text-slate-500 truncate">
                            {client.targetCountry}
                          </div>
                        </div>
                      </button>
                    </td>
                    <td className="py-2.5 px-3 text-xs text-slate-700 whitespace-nowrap">
                      {client.serviceType}
                    </td>
                    <td className="py-2.5 px-3 text-xs text-slate-600 whitespace-nowrap hidden sm:table-cell">
                      {client.assignedConsultant}
                    </td>
                    <td className="py-2.5 px-3">
                      <StageTag stage={client.status} />
                    </td>
                    <td className="py-2.5 px-4 text-right text-xs text-slate-500 tabular-nums whitespace-nowrap">
                      {client.dateAdded}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Right column: Overdue Tasks & Upcoming Follow-ups */}
        <div className="xl:col-span-5 space-y-5">
          {/* Overdue Tasks */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" aria-hidden="true" />
                <h2 className="text-sm font-display font-semibold text-slate-900">
                  Overdue Tasks ({categorizedFollowUps.overdue.length})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('followups')}
                className="text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap"
              >
                Manage
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {overdueList.length === 0 ? (
                <div className="px-5 py-6 text-center text-xs text-slate-500">
                  No overdue follow-ups. Great job keeping cases current.
                </div>
              ) : (
                overdueList.map((task: FollowUp) => {
                  const client = clientMap.get(task.clientId);
                  return (
                    <div
                      key={task.id}
                      className="px-5 py-3 flex items-start justify-between gap-3 hover:bg-slate-50/60"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">{task.title}</p>
                        <p className="text-xs text-slate-500 mt-0.5 truncate">
                          {client?.fullName ?? 'Unknown Client'} ·{' '}
                          <span className="text-rose-700 font-medium tabular-nums">
                            Due {task.dueDate}
                          </span>
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onRescheduleToToday(task.id)}
                          className="px-2 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md whitespace-nowrap"
                        >
                          Move to Today
                        </button>
                        <button
                          type="button"
                          onClick={() => onRequestCompleteFollowUp(task)}
                          aria-label={`Complete "${task.title}"`}
                          className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded-md"
                          title="Record outcome & complete"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>

          {/* Upcoming Follow-ups */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-blue-600 shrink-0" aria-hidden="true" />
                <h2 className="text-sm font-display font-semibold text-slate-900">
                  Upcoming Follow-ups
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('followups')}
                className="text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap"
              >
                View schedule
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {upcomingList.length === 0 ? (
                <div className="px-5 py-6 text-center text-xs text-slate-500">
                  No upcoming follow-ups scheduled.
                </div>
              ) : (
                upcomingList.map((task) => {
                  const client = clientMap.get(task.clientId);
                  const isToday = task.dueDate === referenceDate;
                  return (
                    <div
                      key={task.id}
                      className="px-5 py-3 flex items-start justify-between gap-3 hover:bg-slate-50/60"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">{task.title}</p>
                        <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
                          <span className="truncate">{client?.fullName ?? 'Client'}</span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 tabular-nums whitespace-nowrap">
                            <Clock className="w-3 h-3 text-slate-400" aria-hidden="true" />
                            {isToday ? `Today ${task.dueTime}` : `${task.dueDate} ${task.dueTime}`}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRequestCompleteFollowUp(task)}
                        aria-label={`Mark "${task.title}" complete`}
                        className="px-2.5 py-1 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md whitespace-nowrap shrink-0"
                      >
                        Done
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
