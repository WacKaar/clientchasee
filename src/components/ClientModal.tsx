import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  Client,
  ClientFormInput,
  PIPELINE_STAGES,
  PipelineStage,
  TeamMember,
} from '../types/crm';
import { ClientFormErrors, validateClientForm } from '../utils/crmLogic';

interface ClientModalProps {
  isOpen: boolean;
  editingClient: Client | null;
  serviceTypes: string[];
  team: TeamMember[];
  currentUserUid: string;
  currentUserName: string;
  canAssignOtherConsultants: boolean;
  onClose: () => void;
  onSave: (input: ClientFormInput, existingId?: string) => void;
  onValidationError?: (message: string) => void;
}

export function ClientModal({
  isOpen,
  editingClient,
  serviceTypes,
  team,
  currentUserUid,
  currentUserName,
  canAssignOtherConsultants,
  onClose,
  onSave,
  onValidationError,
}: ClientModalProps) {
  const activeMembers = team.filter((m) => m.active);
  const selectableTeam = canAssignOtherConsultants
    ? activeMembers.length > 0
      ? activeMembers
      : team
    : team.filter((m) => (m.uid ?? m.id) === currentUserUid);

  const [form, setForm] = useState<ClientFormInput>({
    fullName: '',
    email: '',
    phone: '',
    serviceType: serviceTypes[0] ?? 'Skilled Migration',
    assignedConsultant: currentUserName,
    assignedConsultantUid: currentUserUid,
    status: 'New Lead',
    targetCountry: '',
    notes: '',
  });
  const [errors, setErrors] = useState<ClientFormErrors>({});

  useEffect(() => {
    if (!isOpen) return;
    if (editingClient) {
      setForm({
        fullName: editingClient.fullName,
        email: editingClient.email,
        phone: editingClient.phone,
        serviceType: editingClient.serviceType,
        assignedConsultant: editingClient.assignedConsultant,
        assignedConsultantUid: editingClient.assignedConsultantUid ?? currentUserUid,
        status: editingClient.status,
        targetCountry: editingClient.targetCountry,
        notes: editingClient.notes,
      });
    } else {
      const defaultMember = selectableTeam[0];
      setForm({
        fullName: '',
        email: '',
        phone: '',
        serviceType: serviceTypes[0] ?? 'Skilled Migration',
        assignedConsultant: defaultMember?.name ?? currentUserName,
        assignedConsultantUid: defaultMember?.uid ?? defaultMember?.id ?? currentUserUid,
        status: 'New Lead',
        targetCountry: '',
        notes: '',
      });
    }
    setErrors({});
  }, [isOpen, editingClient, serviceTypes, team, currentUserUid, currentUserName, canAssignOtherConsultants]);

  if (!isOpen) return null;

  const handleConsultantChange = (selectedUid: string) => {
    const member = team.find((m) => (m.uid ?? m.id) === selectedUid);
    setForm({
      ...form,
      assignedConsultantUid: selectedUid,
      assignedConsultant: member?.name ?? currentUserName,
    });
    if (errors.assignedConsultant) {
      setErrors({ ...errors, assignedConsultant: undefined });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateClientForm(form);
    if (Object.keys(validation).length > 0) {
      setErrors(validation);
      onValidationError?.('Please complete all required client fields with valid values.');
      return;
    }
    onSave(form, editingClient?.id);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="client-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl shadow-xl w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 id="client-modal-title" className="text-lg font-display font-semibold text-slate-900">
              {editingClient ? 'Edit Client Record' : 'Add New Client'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {editingClient
                ? 'Update contact details, consultant assignment, or stage.'
                : 'Enter client contact information and initial visa inquiry details.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close client form"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-6 space-y-4 overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="client-fullname" className="block text-xs font-medium text-slate-700 mb-1">
                Full Name <span className="text-rose-600">*</span>
              </label>
              <input
                id="client-fullname"
                type="text"
                value={form.fullName}
                onChange={(e) => {
                  setForm({ ...form, fullName: e.target.value });
                  if (errors.fullName) setErrors({ ...errors, fullName: undefined });
                }}
                placeholder="e.g. Clara Jensen"
                className={`w-full h-10 px-3 text-sm rounded-lg border bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 ${
                  errors.fullName ? 'border-rose-400' : 'border-slate-200 focus:border-blue-500'
                }`}
              />
              {errors.fullName && (
                <p className="mt-1 text-xs text-rose-600">{errors.fullName}</p>
              )}
            </div>

            <div>
              <label htmlFor="client-email" className="block text-xs font-medium text-slate-700 mb-1">
                Email Address <span className="text-rose-600">*</span>
              </label>
              <input
                id="client-email"
                type="email"
                value={form.email}
                onChange={(e) => {
                  setForm({ ...form, email: e.target.value });
                  if (errors.email) setErrors({ ...errors, email: undefined });
                }}
                placeholder="clara.jensen@example.com"
                className={`w-full h-10 px-3 text-sm rounded-lg border bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 ${
                  errors.email ? 'border-rose-400' : 'border-slate-200 focus:border-blue-500'
                }`}
              />
              {errors.email && <p className="mt-1 text-xs text-rose-600">{errors.email}</p>}
            </div>

            <div>
              <label htmlFor="client-phone" className="block text-xs font-medium text-slate-700 mb-1">
                Phone Number <span className="text-rose-600">*</span>
              </label>
              <input
                id="client-phone"
                type="tel"
                value={form.phone}
                onChange={(e) => {
                  setForm({ ...form, phone: e.target.value });
                  if (errors.phone) setErrors({ ...errors, phone: undefined });
                }}
                placeholder="+61 412 555 019"
                className={`w-full h-10 px-3 text-sm rounded-lg border bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 ${
                  errors.phone ? 'border-rose-400' : 'border-slate-200 focus:border-blue-500'
                }`}
              />
              {errors.phone && <p className="mt-1 text-xs text-rose-600">{errors.phone}</p>}
            </div>

            <div>
              <label htmlFor="client-country" className="block text-xs font-medium text-slate-700 mb-1">
                Target Country <span className="text-rose-600">*</span>
              </label>
              <input
                id="client-country"
                type="text"
                value={form.targetCountry}
                onChange={(e) => {
                  setForm({ ...form, targetCountry: e.target.value });
                  if (errors.targetCountry) setErrors({ ...errors, targetCountry: undefined });
                }}
                placeholder="e.g. Canada, Australia, UK"
                className={`w-full h-10 px-3 text-sm rounded-lg border bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 ${
                  errors.targetCountry ? 'border-rose-400' : 'border-slate-200 focus:border-blue-500'
                }`}
              />
              {errors.targetCountry && (
                <p className="mt-1 text-xs text-rose-600">{errors.targetCountry}</p>
              )}
            </div>

            <div>
              <label htmlFor="client-service" className="block text-xs font-medium text-slate-700 mb-1">
                Service Type <span className="text-rose-600">*</span>
              </label>
              <select
                id="client-service"
                value={form.serviceType}
                onChange={(e) => {
                  setForm({ ...form, serviceType: e.target.value });
                  if (errors.serviceType) setErrors({ ...errors, serviceType: undefined });
                }}
                className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 bg-white text-slate-900 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
              >
                {serviceTypes.map((service) => (
                  <option key={service} value={service}>
                    {service}
                  </option>
                ))}
              </select>
              {errors.serviceType && (
                <p className="mt-1 text-xs text-rose-600">{errors.serviceType}</p>
              )}
            </div>

            <div>
              <label htmlFor="client-consultant" className="block text-xs font-medium text-slate-700 mb-1">
                Assigned Consultant <span className="text-rose-600">*</span>
              </label>
              <select
                id="client-consultant"
                value={form.assignedConsultantUid ?? ''}
                disabled={!canAssignOtherConsultants}
                onChange={(e) => handleConsultantChange(e.target.value)}
                className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 bg-white disabled:bg-slate-50 text-slate-900 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
              >
                {selectableTeam.map((member) => (
                  <option key={member.uid ?? member.id} value={member.uid ?? member.id}>
                    {member.name}
                  </option>
                ))}
              </select>
              {errors.assignedConsultant && (
                <p className="mt-1 text-xs text-rose-600">{errors.assignedConsultant}</p>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="client-stage" className="block text-xs font-medium text-slate-700 mb-1">
              Application Status
            </label>
            <select
              id="client-stage"
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value as PipelineStage })}
              className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 bg-white text-slate-900 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
            >
              {PIPELINE_STAGES.map((stage) => (
                <option key={stage} value={stage}>
                  {stage}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="client-notes" className="block text-xs font-medium text-slate-700 mb-1">
              Case Notes
            </label>
            <textarea
              id="client-notes"
              rows={3}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Eligibility background, key dates, or next action notes..."
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white text-slate-900 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
            >
              {editingClient ? 'Save Changes' : 'Create Client'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
