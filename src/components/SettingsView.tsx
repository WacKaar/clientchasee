import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Building2,
  Check,
  ImagePlus,
  Mail,
  Plus,
  RefreshCw,
  Save,
  Send,
  Shield,
  Trash2,
  X,
} from 'lucide-react';
import {
  AppSettings,
  EmailProviderStatus,
  NavSection,
  NotificationPreferences,
  Organization,
  OrganizationMember,
} from '../types/crm';
import { sanitizeSafeImageUrl, validateOrganizationForm } from '../utils/crmLogic';
import { InitialsAvatar } from './StatusLabel';

const COMMON_COUNTRIES = [
  'Australia',
  'Canada',
  'United Kingdom',
  'United States',
  'New Zealand',
  'Germany',
  'Singapore',
  'United Arab Emirates',
  'India',
  'Ireland',
];

const COMMON_TIMEZONES = [
  'UTC',
  'America/New_York',
  'America/Toronto',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Berlin',
  'Asia/Dubai',
  'Asia/Kolkata',
  'Asia/Singapore',
  'Australia/Sydney',
  'Australia/Melbourne',
  'Pacific/Auckland',
];

interface SettingsViewProps {
  organization: Organization;
  settings: AppSettings;
  members: OrganizationMember[];
  canManageOrg: boolean;
  orgTimeZone: string;
  orgToday: string;
  notificationPreferences: NotificationPreferences;
  emailProviderStatus: EmailProviderStatus;
  onUpdateOrganization: (patch: Partial<AppSettings & {
    name: string;
    businessEmail: string;
    businessPhone: string;
    country: string;
    timeZone: string;
    logoUrl: string;
  }>) => Promise<void>;
  onUpdateNotificationPreferences: (prefs: NotificationPreferences) => Promise<void>;
  onRefreshEmailProviderStatus: () => Promise<EmailProviderStatus>;
  onSendTestEmail: () => Promise<{ delivered: boolean; configured: boolean; error?: string }>;
  onNavigate: (section: NavSection) => void;
  onNotifySuccess?: (message: string) => void;
  onValidationError?: (message: string) => void;
}

async function compressLogoFile(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read selected image file.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Invalid image format.'));
    el.src = dataUrl;
  });

  const maxDim = 256;
  const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable in this browser.');
  ctx.drawImage(img, 0, 0, w, h);

  const out = canvas.toDataURL('image/png');
  if (out.length <= 140000) return out;
  return canvas.toDataURL('image/jpeg', 0.82);
}

export function SettingsView({
  organization,
  settings,
  members,
  canManageOrg,
  orgTimeZone,
  orgToday,
  notificationPreferences,
  emailProviderStatus,
  onUpdateOrganization,
  onUpdateNotificationPreferences,
  onRefreshEmailProviderStatus,
  onSendTestEmail,
  onNavigate,
  onNotifySuccess,
  onValidationError,
}: SettingsViewProps) {
  const [name, setName] = useState(organization.name);
  const [businessEmail, setBusinessEmail] = useState(organization.businessEmail);
  const [businessPhone, setBusinessPhone] = useState(organization.businessPhone);
  const [country, setCountry] = useState(organization.country || 'Canada');
  const [timeZone, setTimeZone] = useState(organization.timeZone || 'UTC');
  const [logoUrl, setLogoUrl] = useState(organization.logoUrl || '');
  const [reminderDays, setReminderDays] = useState(settings.defaultReminderDays);
  const [autoAssign, setAutoAssign] = useState(settings.autoAssignFollowUps);
  const [emailDigest, setEmailDigest] = useState(settings.emailDigestEnabled);
  const [newService, setNewService] = useState('');
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [prefsForm, setPrefsForm] = useState<NotificationPreferences>(notificationPreferences);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [savedPrefs, setSavedPrefs] = useState(false);
  const [testingEmail, setTestingEmail] = useState(false);
  const [emailTestFeedback, setEmailTestFeedback] = useState<{
    variant: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    setName(organization.name);
    setBusinessEmail(organization.businessEmail);
    setBusinessPhone(organization.businessPhone);
    setCountry(organization.country || 'Canada');
    setTimeZone(organization.timeZone || 'UTC');
    setLogoUrl(organization.logoUrl || '');
    setReminderDays(organization.defaultReminderDays);
    setAutoAssign(organization.autoAssignFollowUps);
    setEmailDigest(organization.emailDigestEnabled);
  }, [organization]);

  useEffect(() => {
    setPrefsForm(notificationPreferences);
  }, [notificationPreferences]);

  const handleSavePrefs = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPrefs(true);
    try {
      await onUpdateNotificationPreferences(prefsForm);
      setSavedPrefs(true);
      onNotifySuccess?.('Saved notification preferences.');
      window.setTimeout(() => setSavedPrefs(false), 2000);
    } catch (err) {
      onValidationError?.(
        err instanceof Error ? err.message : 'Unable to save notification preferences.'
      );
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleTestEmail = async () => {
    setTestingEmail(true);
    setEmailTestFeedback(null);
    try {
      const res = await onSendTestEmail();
      if (res.delivered) {
        const msg = 'Test notification email delivered.';
        setEmailTestFeedback({ variant: 'success', text: msg });
        onNotifySuccess?.(msg);
      } else {
        const msg =
          res.error ??
          'Email provider is not configured on the server. Configure SMTP or Resend credentials first.';
        setEmailTestFeedback({ variant: 'error', text: msg });
        onValidationError?.(msg);
      }
    } finally {
      setTestingEmail(false);
    }
  };

  const timeZoneOptions = COMMON_TIMEZONES.includes(timeZone)
    ? COMMON_TIMEZONES
    : [timeZone, ...COMMON_TIMEZONES];

  const countryOptions = COMMON_COUNTRIES.includes(country)
    ? COMMON_COUNTRIES
    : [country, ...COMMON_COUNTRIES];

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageOrg) return;

    const validation = validateOrganizationForm({
      name,
      businessEmail,
      businessPhone,
      country,
      timeZone,
    });
    const firstError = Object.values(validation)[0];
    if (firstError) {
      onValidationError?.(firstError);
      return;
    }

    setSaving(true);
    try {
      await onUpdateOrganization({
        name: name.trim(),
        businessEmail: businessEmail.trim().toLowerCase(),
        businessPhone: businessPhone.trim(),
        country: country.trim(),
        timeZone: timeZone.trim(),
        logoUrl,
        defaultReminderDays: Math.max(1, Math.min(30, Number(reminderDays) || 3)),
        autoAssignFollowUps: autoAssign,
        emailDigestEnabled: emailDigest,
      });
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2000);
    } finally {
      setSaving(false);
    }
  };

  const handleLogoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onValidationError?.('Please choose an image file (PNG, JPG, WebP, or SVG).');
      return;
    }
    try {
      const compressed = await compressLogoFile(file);
      if (compressed.length > 145000) {
        onValidationError?.('Logo image is too large even after compression. Choose a smaller image.');
        return;
      }
      setLogoUrl(compressed);
    } catch (err) {
      onValidationError?.(err instanceof Error ? err.message : 'Unable to process logo image.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleAddServiceType = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageOrg) return;
    const trimmed = newService.trim();
    if (!trimmed) {
      onValidationError?.('Enter a service type name before adding.');
      return;
    }
    if (settings.serviceTypes.includes(trimmed)) {
      onValidationError?.(`"${trimmed}" already exists in service types.`);
      return;
    }
    if (settings.serviceTypes.length >= 20) {
      onValidationError?.('Maximum of 20 service types reached.');
      return;
    }
    await onUpdateOrganization({ serviceTypes: [...settings.serviceTypes, trimmed] });
    setNewService('');
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-bold tracking-tight text-slate-900">
            Organization Settings
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Manage your consultancy profile, branding, regional defaults, and team overview.
          </p>
        </div>
        {!canManageOrg && (
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 border border-slate-200 text-xs font-medium text-slate-700 self-start">
            <Shield className="w-3.5 h-3.5 text-slate-500" />
            Read-only (Owner or Admin required)
          </div>
        )}
      </div>

      {/* Organization Profile, Branding & Preferences */}
      <form
        onSubmit={handleSaveProfile}
        noValidate
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-6"
      >
        {/* Logo & Identity header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div className="flex items-center gap-4">
            {sanitizeSafeImageUrl(logoUrl) ? (
              <img
                src={sanitizeSafeImageUrl(logoUrl)}
                alt={`${name} logo preview`}
                className="w-16 h-16 rounded-xl object-cover border border-slate-200 bg-white shrink-0"
              />
            ) : (
              <div className="w-16 h-16 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0">
                <Building2 className="w-7 h-7" />
              </div>
            )}
            <div>
              <h2 className="text-base font-display font-semibold text-slate-900">
                Organization Logo &amp; Profile
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Displayed across your workspace sidebar and team headers.
              </p>
            </div>
          </div>

          {canManageOrg && (
            <div className="flex items-center gap-2 shrink-0">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleLogoFileChange}
                className="hidden"
                aria-label="Upload organization logo"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="h-9 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                {logoUrl ? 'Change Logo' : 'Upload Logo'}
              </button>
              {logoUrl && (
                <button
                  type="button"
                  onClick={() => setLogoUrl('')}
                  aria-label="Remove organization logo"
                  className="h-9 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 text-xs font-medium text-rose-600 inline-flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remove
                </button>
              )}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label htmlFor="set-agency" className="block text-xs font-medium text-slate-700 mb-1">
              Organization Name
            </label>
            <input
              id="set-agency"
              type="text"
              disabled={!canManageOrg}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 bg-white disabled:bg-slate-50 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label htmlFor="set-email" className="block text-xs font-medium text-slate-700 mb-1">
              Business Email
            </label>
            <input
              id="set-email"
              type="email"
              disabled={!canManageOrg}
              value={businessEmail}
              onChange={(e) => setBusinessEmail(e.target.value)}
              className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 bg-white disabled:bg-slate-50 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label htmlFor="set-phone" className="block text-xs font-medium text-slate-700 mb-1">
              Business Phone
            </label>
            <input
              id="set-phone"
              type="tel"
              disabled={!canManageOrg}
              value={businessPhone}
              onChange={(e) => setBusinessPhone(e.target.value)}
              placeholder="+1 416 555 0190"
              className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 bg-white disabled:bg-slate-50 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label htmlFor="set-country" className="block text-xs font-medium text-slate-700 mb-1">
              Country
            </label>
            <select
              id="set-country"
              disabled={!canManageOrg}
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 bg-white disabled:bg-slate-50 focus:outline-none focus:border-blue-500"
            >
              {countryOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="set-timezone" className="block text-xs font-medium text-slate-700 mb-1">
              Time Zone
            </label>
            <select
              id="set-timezone"
              disabled={!canManageOrg}
              value={timeZone}
              onChange={(e) => setTimeZone(e.target.value)}
              className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 bg-white disabled:bg-slate-50 focus:outline-none focus:border-blue-500"
            >
              {timeZoneOptions.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="set-reminder" className="block text-xs font-medium text-slate-700 mb-1">
              Default Follow-up Reminder Window (Days)
            </label>
            <input
              id="set-reminder"
              type="number"
              disabled={!canManageOrg}
              min={1}
              max={30}
              value={reminderDays}
              onChange={(e) => setReminderDays(Number(e.target.value))}
              className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 bg-white disabled:bg-slate-50 tabular-nums focus:outline-none focus:border-blue-500"
            />
          </div>
        </div>

        <div className="space-y-3 pt-3 border-t border-slate-100">
          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <div className="text-sm font-medium text-slate-900">
                Auto-assign follow-ups to client consultant
              </div>
              <div className="text-xs text-slate-500">
                Automatically assign new follow-ups to the client&apos;s primary advisor.
              </div>
            </div>
            <input
              type="checkbox"
              disabled={!canManageOrg}
              checked={autoAssign}
              onChange={(e) => setAutoAssign(e.target.checked)}
              className="w-4 h-4 accent-blue-600 rounded"
            />
          </label>

          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <div className="text-sm font-medium text-slate-900">Daily overdue task digest</div>
              <div className="text-xs text-slate-500">
                Summarize overdue follow-ups and pending documents each morning.
              </div>
            </div>
            <input
              type="checkbox"
              disabled={!canManageOrg}
              checked={emailDigest}
              onChange={(e) => setEmailDigest(e.target.checked)}
              className="w-4 h-4 accent-blue-600 rounded"
            />
          </label>
        </div>

        {canManageOrg && (
          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-lg inline-flex items-center gap-1.5"
            >
              {saved ? (
                <>
                  <Check className="w-4 h-4" />
                  Organization Saved
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  {saving ? 'Saving...' : 'Save Organization Settings'}
                </>
              )}
            </button>
          </div>
        )}
      </form>

      {/* Personal Notification Preferences & Optional Email Integration */}
      <form
        onSubmit={(e) => void handleSavePrefs(e)}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-display font-semibold text-slate-900 flex items-center gap-2">
              <Bell className="w-4 h-4 text-blue-600" />
              Notification Preferences
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Reminder dates and overdue checks run in your organization&apos;s configured time zone (
              <span className="font-medium text-slate-700">{orgTimeZone}</span> · Today {orgToday}).
            </p>
          </div>
          <span className="text-[11px] font-medium px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 self-start">
            Deduplicated daily
          </span>
        </div>

        {/* In-App Notifications */}
        <div className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            In-App Notifications
          </h3>

          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <div className="text-sm font-medium text-slate-900">Follow-ups due today</div>
              <div className="text-xs text-slate-500">
                Notify when assigned follow-ups fall on today&apos;s date in {orgTimeZone}.
              </div>
            </div>
            <input
              type="checkbox"
              checked={prefsForm.inAppDueToday}
              onChange={(e) => setPrefsForm({ ...prefsForm, inAppDueToday: e.target.checked })}
              className="w-4 h-4 accent-blue-600 rounded"
            />
          </label>

          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <div className="text-sm font-medium text-slate-900">Overdue follow-ups</div>
              <div className="text-xs text-slate-500">
                Notify once per day for uncompleted tasks past their due date.
              </div>
            </div>
            <input
              type="checkbox"
              checked={prefsForm.inAppOverdue}
              onChange={(e) => setPrefsForm({ ...prefsForm, inAppOverdue: e.target.checked })}
              className="w-4 h-4 accent-blue-600 rounded"
            />
          </label>

          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <div className="text-sm font-medium text-slate-900">Newly assigned clients</div>
              <div className="text-xs text-slate-500">
                Notify immediately when a new or reassigned client is routed to you.
              </div>
            </div>
            <input
              type="checkbox"
              checked={prefsForm.inAppNewAssignedClient}
              onChange={(e) =>
                setPrefsForm({ ...prefsForm, inAppNewAssignedClient: e.target.checked })
              }
              className="w-4 h-4 accent-blue-600 rounded"
            />
          </label>

          <div className="space-y-2">
            <label className="flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <div className="text-sm font-medium text-slate-900">Pending document reminders</div>
                <div className="text-xs text-slate-500">
                  Summarize missing, requested, or rejected documents for your active clients.
                </div>
              </div>
              <input
                type="checkbox"
                checked={prefsForm.inAppPendingDocuments}
                onChange={(e) =>
                  setPrefsForm({ ...prefsForm, inAppPendingDocuments: e.target.checked })
                }
                className="w-4 h-4 accent-blue-600 rounded"
              />
            </label>

            {prefsForm.inAppPendingDocuments && (
              <div className="pl-0 sm:pl-4 flex items-center gap-3">
                <label htmlFor="pref-doc-days" className="text-xs text-slate-600">
                  Remind after document has been pending for:
                </label>
                <select
                  id="pref-doc-days"
                  value={prefsForm.documentReminderAfterDays}
                  onChange={(e) =>
                    setPrefsForm({
                      ...prefsForm,
                      documentReminderAfterDays: Number(e.target.value),
                    })
                  }
                  className="h-8 px-2.5 text-xs rounded-lg border border-slate-200 bg-white text-slate-900"
                >
                  <option value={0}>Same day (0 days)</option>
                  <option value={1}>1 day</option>
                  <option value={2}>2 days</option>
                  <option value={3}>3 days</option>
                  <option value={5}>5 days</option>
                  <option value={7}>7 days</option>
                  <option value={14}>14 days</option>
                </select>
              </div>
            )}
          </div>
        </div>

        {/* Email Notification Integration (Separate Backend Service) */}
        <div className="space-y-4 pt-4 border-t border-slate-100">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-slate-500" />
              Email Notification Integration
            </h3>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void onRefreshEmailProviderStatus()}
                className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md inline-flex items-center gap-1"
              >
                <RefreshCw className="w-3 h-3" />
                Check Provider
              </button>
              <button
                type="button"
                disabled={testingEmail}
                onClick={() => void handleTestEmail()}
                className="px-2.5 py-1 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md inline-flex items-center gap-1 disabled:opacity-60"
              >
                <Send className="w-3 h-3" />
                {testingEmail ? 'Sending...' : 'Send Test Email'}
              </button>
            </div>
          </div>

          {emailProviderStatus.configured ? (
            <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-start gap-2.5">
              <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">
                  Email provider active ({emailProviderStatus.provider.toUpperCase()})
                </p>
                <p className="text-emerald-800 mt-0.5">
                  Sending from <span className="font-medium">{emailProviderStatus.fromAddress}</span>.{' '}
                  {emailProviderStatus.message}
                </p>
              </div>
            </div>
          ) : (
            <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-950 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Email provider not configured</p>
                <p className="text-amber-900 mt-0.5">
                  {emailProviderStatus.message} Email alerts will not be delivered until server
                  environment variables (<code className="font-mono">SMTP_HOST</code> or{' '}
                  <code className="font-mono">RESEND_API_KEY</code> +{' '}
                  <code className="font-mono">EMAIL_FROM</code>) are configured. In-app notifications
                  work independently.
                </p>
              </div>
            </div>
          )}

          {emailTestFeedback && (
            <div
              className={`px-3 py-2 rounded-lg text-xs border ${
                emailTestFeedback.variant === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              {emailTestFeedback.text}
            </div>
          )}

          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <div className="text-sm font-medium text-slate-900">
                Enable email copies of notifications
              </div>
              <div className="text-xs text-slate-500">
                When a server email provider is configured, send email alerts for checked events.
              </div>
            </div>
            <input
              type="checkbox"
              checked={prefsForm.emailEnabled}
              onChange={(e) => setPrefsForm({ ...prefsForm, emailEnabled: e.target.checked })}
              className="w-4 h-4 accent-blue-600 rounded"
            />
          </label>

          {prefsForm.emailEnabled && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pl-3 border-l-2 border-slate-200">
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={prefsForm.emailDueToday}
                  onChange={(e) => setPrefsForm({ ...prefsForm, emailDueToday: e.target.checked })}
                  className="w-4 h-4 accent-blue-600 rounded"
                />
                Follow-ups due today
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={prefsForm.emailOverdue}
                  onChange={(e) => setPrefsForm({ ...prefsForm, emailOverdue: e.target.checked })}
                  className="w-4 h-4 accent-blue-600 rounded"
                />
                Overdue follow-ups
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={prefsForm.emailNewAssignedClient}
                  onChange={(e) =>
                    setPrefsForm({ ...prefsForm, emailNewAssignedClient: e.target.checked })
                  }
                  className="w-4 h-4 accent-blue-600 rounded"
                />
                Newly assigned clients
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={prefsForm.emailPendingDocuments}
                  onChange={(e) =>
                    setPrefsForm({ ...prefsForm, emailPendingDocuments: e.target.checked })
                  }
                  className="w-4 h-4 accent-blue-600 rounded"
                />
                Pending document reminders
              </label>
            </div>
          )}
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={savingPrefs}
            className="px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-lg inline-flex items-center gap-1.5"
          >
            {savedPrefs ? (
              <>
                <Check className="w-4 h-4" />
                Preferences Saved
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                {savingPrefs ? 'Saving...' : 'Save Notification Preferences'}
              </>
            )}
          </button>
        </div>
      </form>

      {/* Organization Team Members Summary */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-display font-semibold text-slate-900">
              Team Members ({members.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Active and inactive accounts belonging to {organization.name}.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('team')}
            className="text-xs font-medium text-blue-600 hover:text-blue-700 inline-flex items-center gap-1 whitespace-nowrap"
          >
            Manage Team
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="divide-y divide-slate-100">
          {members.map((member) => (
            <div
              key={member.uid}
              className="px-6 py-3.5 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <InitialsAvatar name={member.name} size="sm" />
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-900 truncate">
                    {member.name}
                  </div>
                  <div className="text-xs text-slate-500 truncate">
                    {member.email} · {member.jobTitle || member.specialty}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="px-2 py-0.5 text-xs font-medium rounded border border-slate-200 bg-slate-50 text-slate-700">
                  {member.role}
                </span>
                <span
                  className={`px-2 py-0.5 text-xs font-medium rounded border ${
                    member.active
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-slate-100 text-slate-600 border-slate-200'
                  }`}
                >
                  {member.active ? 'Active' : 'Deactivated'}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Service Types */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div>
          <h2 className="text-base font-display font-semibold text-slate-900">Service Types</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Visa and consultancy categories available when adding or filtering clients.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {settings.serviceTypes.map((service) => (
            <span
              key={service}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-200 bg-slate-50 text-xs font-medium text-slate-800"
            >
              <span>{service}</span>
              {canManageOrg && settings.serviceTypes.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    void onUpdateOrganization({
                      serviceTypes: settings.serviceTypes.filter((s) => s !== service),
                    })
                  }
                  aria-label={`Remove ${service}`}
                  className="text-slate-400 hover:text-rose-600"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </span>
          ))}
        </div>

        {canManageOrg && (
          <form onSubmit={handleAddServiceType} className="flex items-center gap-2 max-w-sm">
            <input
              type="text"
              value={newService}
              onChange={(e) => setNewService(e.target.value)}
              placeholder="Add service type (e.g. Graduate Visa)"
              aria-label="New service type"
              className="flex-1 h-9 px-3 text-sm rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-blue-500"
            />
            <button
              type="submit"
              className="h-9 px-3.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg inline-flex items-center gap-1 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Add
            </button>
          </form>
        )}
      </section>
    </div>
  );
}
