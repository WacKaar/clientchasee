import { useEffect, useState } from 'react';
import { CalendarPlus, CheckCircle2, X } from 'lucide-react';
import {
  FOLLOW_UP_OUTCOMES,
  FollowUp,
  FollowUpCompletionInput,
  FollowUpOutcome,
} from '../types/crm';
import {
  FollowUpCompletionErrors,
  validateFollowUpCompletion,
} from '../utils/crmLogic';

interface FollowUpOutcomeModalProps {
  followUp: FollowUp | null;
  clientName?: string;
  onClose: () => void;
  onComplete: (
    followUp: FollowUp,
    completion: FollowUpCompletionInput,
    scheduleNextAfter: boolean
  ) => void | Promise<void>;
  onValidationError?: (message: string) => void;
}

export function FollowUpOutcomeModal({
  followUp,
  clientName,
  onClose,
  onComplete,
  onValidationError,
}: FollowUpOutcomeModalProps) {
  const [outcome, setOutcome] = useState<FollowUpOutcome>('Connected - Positive');
  const [outcomeNotes, setOutcomeNotes] = useState('');
  const [errors, setErrors] = useState<FollowUpCompletionErrors>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!followUp) return;
    setOutcome(followUp.outcome || 'Connected - Positive');
    setOutcomeNotes(followUp.outcomeNotes ?? '');
    setErrors({});
    setSubmitting(false);
  }, [followUp]);

  if (!followUp) return null;

  const submitCompletion = async (scheduleNextAfter: boolean) => {
    const validation = validateFollowUpCompletion({ outcome, outcomeNotes });
    if (Object.keys(validation).length > 0) {
      setErrors(validation);
      onValidationError?.(validation.outcome ?? validation.outcomeNotes ?? 'Check outcome details.');
      return;
    }

    setSubmitting(true);
    try {
      await onComplete(
        followUp,
        {
          outcome: outcome as Exclude<FollowUpOutcome, ''>,
          outcomeNotes: outcomeNotes.trim(),
        },
        scheduleNextAfter
      );
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="outcome-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl shadow-xl w-full max-w-md overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2
              id="outcome-modal-title"
              className="text-base font-display font-semibold text-slate-900"
            >
              Complete Follow-up &amp; Record Outcome
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 truncate max-w-xs">
              {clientName ? `${clientName} · ` : ''}
              {followUp.title}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close outcome modal"
            className="p-1 text-slate-400 hover:text-slate-700"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div>
            <label htmlFor="fu-outcome" className="block text-xs font-medium text-slate-700 mb-1">
              Outcome <span className="text-rose-600">*</span>
            </label>
            <select
              id="fu-outcome"
              value={outcome}
              onChange={(e) => {
                setOutcome(e.target.value as FollowUpOutcome);
                if (errors.outcome) setErrors({ ...errors, outcome: undefined });
              }}
              className={`w-full h-10 px-3 text-sm rounded-lg border bg-white text-slate-900 focus:outline-none ${
                errors.outcome ? 'border-rose-400' : 'border-slate-200 focus:border-blue-500'
              }`}
            >
              {FOLLOW_UP_OUTCOMES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
            {errors.outcome && <p className="mt-1 text-xs text-rose-600">{errors.outcome}</p>}
          </div>

          <div>
            <label
              htmlFor="fu-outcome-notes"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Outcome Summary / Next Steps
            </label>
            <textarea
              id="fu-outcome-notes"
              rows={3}
              value={outcomeNotes}
              onChange={(e) => {
                setOutcomeNotes(e.target.value);
                if (errors.outcomeNotes) setErrors({ ...errors, outcomeNotes: undefined });
              }}
              placeholder="Summarize what happened, client feedback, or pending items..."
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white text-slate-900 focus:outline-none focus:border-blue-500"
            />
            {errors.outcomeNotes && (
              <p className="mt-1 text-xs text-rose-600">{errors.outcomeNotes}</p>
            )}
          </div>

          <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-end gap-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void submitCompletion(false)}
              className="px-3.5 py-2 text-xs font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg inline-flex items-center justify-center gap-1.5"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Complete Only
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void submitCompletion(true)}
              className="px-3.5 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg inline-flex items-center justify-center gap-1.5"
            >
              <CalendarPlus className="w-3.5 h-3.5" />
              Complete &amp; Schedule Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
