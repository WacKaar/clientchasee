import { Download } from 'lucide-react';
import { Client } from '../types/crm';
import { buildClientsCsv, ReportSummary } from '../utils/crmLogic';
import { DocumentStatusTag } from './StatusLabel';

interface ReportsViewProps {
  clients: Client[];
  report: ReportSummary;
  onExportSuccess?: (message: string) => void;
}

export function ReportsView({ clients, report, onExportSuccess }: ReportsViewProps) {
  const summaryCards = [
    { label: 'Total Clients', value: report.totalClients, note: 'Cumulative client records' },
    { label: 'Monthly New Leads', value: report.monthlyNewLeads, note: 'New inquiries this month' },
    {
      label: 'Completed Applications',
      value: report.completedApplications,
      note: 'Approved & finalized cases',
    },
    { label: 'Lost Leads', value: report.lostLeads, note: 'Rejected or closed inquiries' },
    {
      label: 'Follow-ups Completed',
      value: report.followUpsCompleted,
      note: 'Resolved client touchpoints',
    },
    { label: 'Pending Documents', value: report.pendingDocuments, note: 'Outstanding items' },
  ];

  const handleExportCsv = () => {
    const csv = buildClientsCsv(clients);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'clientchase-clients-report.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onExportSuccess?.(`Exported ${clients.length} client records to CSV.`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-bold tracking-tight text-slate-900">Reports</h1>
          <p className="text-sm text-slate-600 mt-1">
            Consultancy conversion funnel, consultant caseloads, and document readiness metrics.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          className="h-9 px-4 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap self-start sm:self-auto"
        >
          <Download className="w-4 h-4 text-slate-500" />
          Export Clients CSV
        </button>
      </div>

      {/* 6 Report Metrics */}
      <section aria-label="Reporting summary metrics" className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        {summaryCards.map((card) => (
          <div key={card.label} className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs font-medium text-slate-500">{card.label}</div>
            <div className="mt-2 text-2xl font-display font-bold text-slate-900 tabular-nums">
              {card.value}
            </div>
            <div className="mt-1 text-xs text-slate-500">{card.note}</div>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Stage Breakdown */}
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5">
          <h2 className="text-base font-display font-semibold text-slate-900">
            Pipeline Stage Distribution
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">
            Active client breakdown across all 11 application stages
          </p>
          <div className="space-y-2.5">
            {report.stageBreakdown.map((item) => (
              <div key={item.stage} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700">{item.stage}</span>
                  <span className="tabular-nums text-slate-600">
                    <strong className="text-slate-900">{item.count}</strong> ({item.percentage}%)
                  </span>
                </div>
                <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      item.stage === 'Completed'
                        ? 'bg-emerald-600'
                        : item.stage === 'Rejected / Closed'
                          ? 'bg-rose-500'
                          : 'bg-blue-600'
                    }`}
                    style={{ width: `${item.count === 0 ? 0 : Math.max(item.percentage, 5)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Document Status Summary + Consultant Workload */}
        <div className="lg:col-span-6 space-y-5">
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="text-base font-display font-semibold text-slate-900">
                Consultant Caseload &amp; Follow-up Summary
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-[12px] font-medium text-slate-500">
                    <th className="py-2.5 px-4">Consultant</th>
                    <th className="py-2.5 px-3 text-right">Clients</th>
                    <th className="py-2.5 px-3 text-right">Active</th>
                    <th className="py-2.5 px-3 text-right">Completed</th>
                    <th className="py-2.5 px-4 text-right">Open Tasks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {report.consultantBreakdown.map((row) => (
                    <tr key={row.consultant} className="hover:bg-slate-50/60">
                      <td className="py-2.5 px-4">
                        <div className="font-medium text-slate-900">{row.consultant}</div>
                        <div className="text-xs text-slate-500">{row.role}</div>
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums text-xs font-semibold text-slate-900">
                        {row.totalClients}
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums text-xs text-slate-700">
                        {row.activeCases}
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums text-xs text-emerald-700 font-medium">
                        {row.completedCases}
                      </td>
                      <td className="py-2.5 px-4 text-right tabular-nums text-xs text-slate-700">
                        {row.openFollowUps}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="bg-white border border-slate-200 rounded-xl p-5">
            <h2 className="text-base font-display font-semibold text-slate-900 mb-3">
              Document Status Breakdown
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {report.documentStatusBreakdown.map((item) => (
                <div
                  key={item.status}
                  className="p-3 rounded-lg bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-2"
                >
                  <DocumentStatusTag status={item.status} />
                  <span className="text-sm font-bold text-slate-900 tabular-nums">
                    {item.count}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
