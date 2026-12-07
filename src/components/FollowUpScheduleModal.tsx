import { useEffect, useState } from 'react';
import { Calendar, X } from 'lucide-react';
import { Client, FollowUp, FollowUpChannel, FollowUpFormInput, TeamMember } from '../types/crm';
import {
  addDaysToIsoDate,
  FollowUpFormErrors,
  validateFollowUpForm,
} from '../utils/crmLogic';

interface FollowUpScheduleModalProps {
  isOpen: boolean;
  editingFollowUp: FollowUp | null;
  presetClientId?: string;
  followUpContextLabel?: string;
  clients: Client[];
  team: TeamMember[];
  referenceDate: string;
  orgTimeZone: string;
  defaultReminderDays: number;
  autoAssignFollowUps: boolean;
  canAssignOtherConsultants: boolean;
  currentUserUid: string;
  currentUserName: string;
  onClose: () => void;
  onSave: (input: FollowUpFormInput, existingId?: string) => void | Promise<void>;
  onValidationError?: (message: string) => void;
}

const CHANNELS: FollowUpChannel[] = ['Phone Call', 'Email', 'Video Consultation', 'WhatsApp'];

export function FollowUpScheduleModal({
  isOpen,
  editingFollowUp,
  presetClientId,
  followUpContextLabel,
  clients,
  team,
  referenceDate,
  orgTimeZone,
  defaultReminderDays,
  autoAssignFollowUps,
  canAssignOtherConsultants,
  currentUserUid,
  currentUserName,
  onClose,
  onSave,
  onValidationError,
}: FollowUpScheduleModalProps) {
  const activeMembers = team.filter((m) => m.active);
  const assignableTeam = canAssignOtherConsultants
    ? activeMembers.length > 0
      ? activeMembers
      : team
    : activeMembers.filter((m) => (m.uid ?? m.id) === currentUserUid);

  const fallbackMember =
    assignableTeam.find((m) => (m.uid ?? m.id) === currentUserUid) ??
    assignableTeam[0] ??
    team[0];

  const resolveAssigneeForClient = (clientId: string) => {
    const client = clients.find((c) => c.id === clientId);
    if (autoAssignFollowUps && client) {
      const match = assignableTeam.find(
        (m) =>
          (client.assignedConsultantUid && (m.uid ?? m.id) === client.assignedConsultantUid) ||
          m.name === client.assignedConsultant
      );
      if (match) {
        return {
          assignedTo: match.name,
          assignedToUid: match.uid ?? match.id ?? currentUserUid,
        };
      }
      if (canAssignOtherConsultants) {
        return {
          assignedTo: client.assignedConsultant,
          assignedToUid: client.assignedConsultantUid ?? currentUserUid,
        };
      }
    }
    return {
      assignedTo: fallbackMember?.name ?? currentUserName ?? 'Consultant',
      assignedToUid: fallbackMember?.uid ?? fallbackMember?.id ?? currentUserUid,
    };
  };

  const [form, setForm] = useState<FollowUpFormInput>({
    clientId: '',
    title: '',
    dueDate: referenceDate,
    dueTime: '10:30',
    type: 'Phone Call',
    assignedTo: currentUserName || 'Consultant',
    assignedToUid: currentUserUid,
    notes: '',
  });
  const [errors, setErrors] = useState<FollowUpFormErrors>({});

  useEffect(() => {
    if (!isOpen) return;
    setErrors({});
    if (editingFollowUp) {
      setForm({
        clientId: editingFollowUp.clientId,
        title: editingFollowUp.title,
        dueDate: editingFollowUp.dueDate,
        dueTime: editingFollowUp.dueTime,
        type: editingFollowUp.type,
        assignedTo: editingFollowUp.assignedTo,
        assignedToUid: editingFollowUp.assignedToUid,
        notes: editingFollowUp.notes,
      });
      return;
    }

    const initialClientId = presetClientId || clients[0]?.id || '';
    const assignee = resolveAssigneeForClient(initialClientId);
    const defaultDate = followUpContextLabel
      ? addDaysToIsoDate(referenceDate, Math.max(1, defaultReminderDays))
      : referenceDate;

    setForm({
      clientId: initialClientId,
      title: followUpContextLabel ? 'Follow-up check-in' : '',
      dueDate: defaultDate,
      dueTime: '10:30',
      type: 'Phone Call',
      assignedTo: assignee.assignedTo,
      assignedToUid: assignee.assignedToUid,
      notes: '',
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, editingFollowUp, presetClientId, followUpContextLabel, referenceDate]);

  if (!isOpen) return null;

  const handleClientChange = (clientId: string) => {
    if (!editingFollowUp && autoAssignFollowUps) {
      const assignee = resolveAssigneeForClient(clientId);
      setForm((prev) => ({
        ...prev,
        clientId,
        assignedTo: assignee.assignedTo,
        assignedToUid: assignee.assignedToUid,
      }));
    } else {
      setForm((prev) => ({ ...prev, clientId }));
    }
    if (errors.clientId) setErrors((prev) => ({ ...prev, clientId: undefined }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateFollowUpForm(form);
    if (Object.keys(validation).length > 0) {
      setErrors(validation);
      onValidationError?.('Please complete all required follow-up fields.');
      return;
    }
    await onSave(form, editingFollowUp?.id);
    onClose();
  };

  const datePresets = [
    { label: 'Today', date: referenceDate },
    { label: 'Tomorrow', date: addDaysToIsoDate(referenceDate, 1) },
    { label: '+3 Days', date: addDaysToIsoDate(referenceDate, 3) },
    { label: '+1 Week', date: addDaysToIsoDate(referenceDate, 7) },
  ];

  const memberSelectOptions =
    assignableTeam.length > 0
      ? assignableTeam
      : [
          {
            id: currentUserUid || 'self',
            uid: currentUserUid,
            name: currentUserName || 'Consultant',
            role: 'Consultant',
            email: '',
            specialty: '',
            active: true,
          },
        ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="followup-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl shadow-xl w-full max-w-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2
              id="followup-modal-title"
              className="text-base font-display font-semibold text-slate-900"
            >
              {editingFollowUp
                ? 'Edit Follow-up'
                : followUpContextLabel
                  ? 'Schedule Next Follow-up'
                  : 'Schedule Follow-up'}
            </h2>
            {followUpContextLabel ? (
              <p className="text-xs text-slate-500 mt-0.5 truncate max-w-sm">
                Next step after: {followUpContextLabel}
              </p>
            ) : (
              <p className="text-[11px] text-slate-500 mt-0.5">
                Organization time zone: {orgTimeZone}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close follow-up modal"
            className="p-1 text-slate-400 hover:text-slate-700"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="p-6 space-y-4">
          <div>
            <label htmlFor="fu-client" className="block text-xs font-medium text-slate-700 mb-1">
              Client <span className="text-rose-600">*</span>
            </label>
            <select
              id="fu-client"
              value={form.clientId}
              onChange={(e) => handleClientChange(e.target.value)}
              className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 bg-white text-slate-900 focus:outline-none focus:border-blue-500"
            >
              <option value="">Select client...</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.fullName} ({c.serviceType})
                </option>
              ))}
            </select>
            {errors.clientId && <p className="mt-1 text-xs text-rose-600">{errors.clientId}</p>}
          </div>

          <div>
            <label htmlFor="fu-title" className="block text-xs font-medium text-slate-700 mb-1">
              Task / Subject <span className="text-rose-600">*</span>
            </label>
            <input
              id="fu-title"
              type="text"
              value={form.title}
              onChange={(e) => {
                setForm({ ...form, title: e.target.value });
                if (errors.title) setErrors({ ...errors, title: undefined });
              }}
              placeholder="e.g. Confirm IELTS test score and passport scan"
              className={`w-full h-10 px-3 text-sm rounded-lg border bg-white text-slate-900 focus:outline-none ${
                errors.title ? 'border-rose-400' : 'border-slate-200 focus:border-blue-500'
              }`}
            />
            {errors.title && <p className="mt-1 text-xs text-rose-600">{errors.title}</p>}
          </div>

          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="fu-date" className="block text-xs font-medium text-slate-700 mb-1">
                  Due Date <span className="text-rose-600">*</span>
                </label>
                <input
                  id="fu-date"
                  type="date"
                  value={form.dueDate}
                  onChange={(e) => {
                    setForm({ ...form, dueDate: e.target.value });
                    if (errors.dueDate) setErrors({ ...errors, dueDate: undefined });
                  }}
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 bg-white text-slate-900 focus:outline-none focus:border-blue-500"
                />
                {errors.dueDate && <p className="mt-1 text-xs text-rose-600">{errors.dueDate}</p>}
              </div>
              <div>
                <label htmlFor="fu-time" className="block text-xs font-medium text-slate-700 mb-1">
                  Time ({orgTimeZone}) <span className="text-rose-600">*</span>
                </label>
                <input
                  id="fu-time"
                  type="time"
                  value={form.dueTime}
                  onChange={(e) => {
                    setForm({ ...form, dueTime: e.target.value });
                    if (errors.dueTime) setErrors({ ...errors, dueTime: undefined });
                  }}
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 bg-white text-slate-900 focus:outline-none focus:border-blue-500"
                />
                {errors.dueTime && <p className="mt-1 text-xs text-rose-600">{errors.dueTime}</p>}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-slate-500 inline-flex items-center gap-1 mr-1">
                <Calendar className="w-3 h-3" />
                Quick select:
              </span>
              {datePresets.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, dueDate: preset.date }))}
                  className={`px-2 py-0.5 text-[11px] font-medium rounded-md border transition-colors ${
                    form.dueDate === preset.date
                      ? 'border-blue-600 bg-blue-50 text-blue-700'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="fu-channel" className="block text-xs font-medium text-slate-700 mb-1">
                Channel
              </label>
              <select
                id="fu-channel"
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value as FollowUpChannel })}
                className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 bg-white text-slate-900 focus:outline-none focus:border-blue-500"
              >
                {CHANNELS.map((ch) => (
                  <option key={ch} value={ch}>
                    {ch}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="fu-assignee" className="block text-xs font-medium text-slate-700 mb-1">
                Assigned Team Member
              </label>
              <select
                id="fu-assignee"
                value={form.assignedTo}
                disabled={!canAssignOtherConsultants}
                onChange={(e) => {
                  const chosenName = e.target.value;
                  const match = memberSelectOptions.find((m) => m.name === chosenName);
                  setForm({
                    ...form,
                    assignedTo: chosenName,
                    assignedToUid: match?.uid ?? match?.id ?? form.assignedToUid,
                  });
                }}
                className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 bg-white disabled:bg-slate-50 text-slate-900 focus:outline-none focus:border-blue-500"
              >
                {memberSelectOptions.map((m) => (
                  <option key={m.id} value={m.name}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="fu-notes" className="block text-xs font-medium text-slate-700 mb-1">
              Agenda / Notes
            </label>
            <textarea
              id="fu-notes"
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Agenda or checklist items for this follow-up..."
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white text-slate-900 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
            >
              {editingFollowUp ? 'Save Follow-up' : 'Create Follow-up'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
