import { useEffect, useState } from 'react';
import { Check, Copy, Plus, Save, Trash2 } from 'lucide-react';
import { Client, DocumentItem, FollowUp, MessageTemplate } from '../types/crm';
import { interpolateTemplate } from '../utils/crmLogic';

interface TemplatesViewProps {
  templates: MessageTemplate[];
  clients: Client[];
  followUps: FollowUp[];
  documents: DocumentItem[];
  canManage?: boolean;
  onSaveTemplate: (template: Omit<MessageTemplate, 'updatedAt'>) => void;
  onDeleteTemplate: (id: string) => void;
  onNotifySuccess?: (message: string) => void;
  onValidationError?: (message: string) => void;
}

const TEMPLATE_VARIABLES = [
  '{{first_name}}',
  '{{client_name}}',
  '{{service_type}}',
  '{{target_country}}',
  '{{stage}}',
  '{{consultant_name}}',
  '{{missing_documents}}',
  '{{consultation_date}}',
];

export function TemplatesView({
  templates,
  clients,
  followUps,
  documents,
  canManage = true,
  onSaveTemplate,
  onDeleteTemplate,
  onNotifySuccess,
  onValidationError,
}: TemplatesViewProps) {
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(templates[0]?.id ?? '');
  const [selectedClientId, setSelectedClientId] = useState<string>(clients[0]?.id ?? '');

  const activeTemplate =
    templates.find((t) => t.id === selectedTemplateId) ?? templates[0] ?? null;
  const activeClient = clients.find((c) => c.id === selectedClientId) ?? clients[0];

  const [draftName, setDraftName] = useState(activeTemplate?.name ?? '');
  const [draftCategory, setDraftCategory] = useState<MessageTemplate['category']>(
    activeTemplate?.category ?? 'Custom'
  );
  const [draftSubject, setDraftSubject] = useState(activeTemplate?.subject ?? '');
  const [draftBody, setDraftBody] = useState(activeTemplate?.body ?? '');
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [copiedFeedback, setCopiedFeedback] = useState(false);

  useEffect(() => {
    if (!activeTemplate) return;
    setDraftName(activeTemplate.name);
    setDraftCategory(activeTemplate.category);
    setDraftSubject(activeTemplate.subject);
    setDraftBody(activeTemplate.body);
  }, [activeTemplate?.id]);

  const renderedSubject = interpolateTemplate(draftSubject, activeClient, followUps, documents);
  const renderedBody = interpolateTemplate(draftBody, activeClient, followUps, documents);
  const fullRenderedMessage = `Subject: ${renderedSubject}\n\n${renderedBody}`;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftName.trim() || !draftBody.trim()) {
      onValidationError?.('Template name and message body are required.');
      return;
    }
    const id = activeTemplate?.id ?? `tpl-${Date.now().toString(36)}`;
    onSaveTemplate({
      id,
      name: draftName.trim(),
      category: draftCategory,
      subject: draftSubject.trim(),
      body: draftBody,
    });
    setSelectedTemplateId(id);
    setSavedFeedback(true);
    window.setTimeout(() => setSavedFeedback(false), 2000);
  };

  const handleCreateNew = () => {
    const newId = `tpl-${Date.now().toString(36)}`;
    const newTemplate = {
      id: newId,
      name: 'New Custom Template',
      category: 'Custom' as const,
      subject: 'Update regarding your {{service_type}} file',
      body: `Hi {{first_name}},\n\nI wanted to share a quick update regarding your {{service_type}} case for {{target_country}}.\n\nBest regards,\n{{consultant_name}}`,
    };
    onSaveTemplate(newTemplate);
    setSelectedTemplateId(newId);
    setDraftName(newTemplate.name);
    setDraftCategory(newTemplate.category);
    setDraftSubject(newTemplate.subject);
    setDraftBody(newTemplate.body);
  };

  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(fullRenderedMessage);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = fullRenderedMessage;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedFeedback(true);
    onNotifySuccess?.('Personalized message copied to clipboard.');
    window.setTimeout(() => setCopiedFeedback(false), 2000);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-bold tracking-tight text-slate-900">
            Message Templates
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Customize outreach templates and generate personalized client messages in one click.
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={handleCreateNew}
            className="h-9 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            New Template
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Template Selector */}
        <section className="lg:col-span-3 lg:self-start bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70">
            <h2 className="text-xs font-semibold text-slate-700">Saved Templates</h2>
          </div>
          <div className="divide-y divide-slate-100 flex-1">
            {templates.map((tpl) => {
              const isSelected = activeTemplate?.id === tpl.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => setSelectedTemplateId(tpl.id)}
                  className={`w-full text-left px-4 py-3 transition-colors ${
                    isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                  }`}
                >
                  <div
                    className={`text-sm font-medium truncate ${
                      isSelected ? 'text-blue-700' : 'text-slate-900'
                    }`}
                  >
                    {tpl.name}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5 flex items-center justify-between">
                    <span>{tpl.category}</span>
                    <span className="tabular-nums">{tpl.updatedAt}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Template Editor */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5">
          <form onSubmit={handleSave} className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-display font-semibold text-slate-900">
                {canManage ? 'Edit Template' : 'Template Content'}
              </h2>
              {canManage && templates.length > 1 && activeTemplate && (
                <button
                  type="button"
                  onClick={() => onDeleteTemplate(activeTemplate.id)}
                  aria-label={`Delete template ${activeTemplate.name}`}
                  className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>

            <div>
              <label htmlFor="tpl-name" className="block text-xs font-medium text-slate-700 mb-1">
                Template Name
              </label>
              <input
                id="tpl-name"
                type="text"
                disabled={!canManage}
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                className="w-full h-9 px-3 text-sm rounded-lg border border-slate-200 bg-white disabled:bg-slate-50 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label
                htmlFor="tpl-subject"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Subject Line
              </label>
              <input
                id="tpl-subject"
                type="text"
                disabled={!canManage}
                value={draftSubject}
                onChange={(e) => setDraftSubject(e.target.value)}
                className="w-full h-9 px-3 text-[13px] rounded-lg border border-slate-200 bg-white disabled:bg-slate-50 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label htmlFor="tpl-body" className="block text-xs font-medium text-slate-700 mb-1">
                Message Body
              </label>
              <textarea
                id="tpl-body"
                rows={9}
                disabled={!canManage}
                value={draftBody}
                onChange={(e) => setDraftBody(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white disabled:bg-slate-50 focus:outline-none focus:border-blue-500 leading-relaxed"
              />
            </div>

            {canManage && (
              <>
                <div>
                  <p className="text-[11px] font-medium text-slate-500 mb-1.5">
                    Insert dynamic variable:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {TEMPLATE_VARIABLES.map((token) => (
                      <button
                        key={token}
                        type="button"
                        onClick={() => setDraftBody((prev) => `${prev}${prev.endsWith(' ') || prev.endsWith('\n') ? '' : ' '}${token}`)}
                        className="px-2 py-1 text-[11px] font-mono bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-slate-700 rounded-md transition-colors"
                      >
                        {token}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
                  <button
                    type="submit"
                    className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg inline-flex items-center gap-1.5"
                  >
                    {savedFeedback ? (
                      <>
                        <Check className="w-4 h-4" />
                        Template Saved
                      </>
                    ) : (
                      <>
                        <Save className="w-4 h-4" />
                        Save Template
                      </>
                    )}
                  </button>
                </div>
              </>
            )}
          </form>
        </section>

        {/* Live Personalized Generator */}
        <section className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
          <div className="mb-4">
            <h2 className="text-sm font-display font-semibold text-slate-900">
              Personalized Message Preview
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Select a client to populate contact, visa, and missing document fields.
            </p>
          </div>

          <div className="mb-4">
            <label htmlFor="tpl-client-select" className="block text-xs font-medium text-slate-700 mb-1">
              Generate for Client
            </label>
            <select
              id="tpl-client-select"
              value={activeClient?.id ?? ''}
              onChange={(e) => setSelectedClientId(e.target.value)}
              className="w-full h-9 px-3 text-sm rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-blue-500"
            >
              {clients.map((client) => (
                <option key={client.id} value={client.id}>
                  {client.fullName} — {client.serviceType}
                </option>
              ))}
            </select>
          </div>

          <div className="flex-1 bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3">
            <div>
              <span className="text-[11px] font-medium text-slate-500">Subject</span>
              <p className="text-xs font-semibold text-slate-900 mt-0.5">{renderedSubject}</p>
            </div>
            <div className="border-t border-slate-200 pt-2.5">
              <span className="text-[11px] font-medium text-slate-500">Message</span>
              <pre className="mt-1 text-xs text-slate-800 whitespace-pre-wrap font-sans leading-relaxed">
                {renderedBody}
              </pre>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCopyMessage}
            className={`mt-4 w-full h-10 px-4 rounded-lg text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors ${
              copiedFeedback
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-900 hover:bg-slate-800 text-white'
            }`}
          >
            {copiedFeedback ? (
              <>
                <Check className="w-4 h-4" />
                Copied to Clipboard
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                Copy Message
              </>
            )}
          </button>
        </section>
      </div>
    </div>
  );
}
