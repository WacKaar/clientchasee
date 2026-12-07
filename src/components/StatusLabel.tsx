import { DocumentStatus, PipelineStage } from '../types/crm';

export function getStageStyle(stage: PipelineStage): string {
  switch (stage) {
    case 'New Lead':
      return 'bg-slate-100 text-slate-700 border-slate-200';
    case 'Initial Assessment':
    case 'Consultation Scheduled':
      return 'bg-blue-50 text-blue-700 border-blue-200';
    case 'Assessment Positive':
    case 'Completed':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'Agreement Pending':
    case 'Documents Pending':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'Documentation in Progress':
    case 'Application Submitted':
    case 'Awaiting Decision':
      return 'bg-sky-50 text-sky-700 border-sky-200';
    case 'Rejected / Closed':
      return 'bg-rose-50 text-rose-700 border-rose-200';
  }
}

export function getDocumentStatusStyle(status: DocumentStatus): string {
  switch (status) {
    case 'Not Requested':
      return 'bg-slate-100 text-slate-600 border-slate-200';
    case 'Requested':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'Received':
      return 'bg-sky-50 text-sky-700 border-sky-200';
    case 'Under Review':
      return 'bg-blue-50 text-blue-700 border-blue-200';
    case 'Approved':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'Rejected':
      return 'bg-rose-50 text-rose-700 border-rose-200';
  }
}

export function StageTag({ stage }: { stage: PipelineStage }) {
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 text-xs font-medium rounded-md border whitespace-nowrap ${getStageStyle(stage)}`}
    >
      {stage}
    </span>
  );
}

export function DocumentStatusTag({ status }: { status: DocumentStatus }) {
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 text-xs font-medium rounded-md border whitespace-nowrap ${getDocumentStatusStyle(status)}`}
    >
      {status}
    </span>
  );
}

export function InitialsAvatar({
  name,
  size = 'md',
}: {
  name: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const parts = name.trim().split(/\s+/);
  const initials =
    parts.length >= 2
      ? `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase()
      : (name.slice(0, 2) || 'CC').toUpperCase();

  const sizeClass =
    size === 'sm'
      ? 'w-7 h-7 text-[11px]'
      : size === 'lg'
        ? 'w-10 h-10 text-sm'
        : 'w-8 h-8 text-xs';

  return (
    <span
      aria-hidden="true"
      className={`inline-flex items-center justify-center rounded-md bg-slate-100 border border-slate-200 text-slate-700 font-semibold shrink-0 ${sizeClass}`}
    >
      {initials}
    </span>
  );
}
