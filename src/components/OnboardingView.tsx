import { useState } from 'react';
import { Building2, Check, LogOut, MailCheck, Shield } from 'lucide-react';
import { OrganizationFormInput, OrganizationInvite } from '../types/crm';
import { validateOrganizationForm } from '../utils/crmLogic';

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

interface OnboardingViewProps {
  userEmail: string;
  displayName: string;
  deactivatedNotice: string | null;
  pendingInvites: OrganizationInvite[];
  onCreateOrganization: (input: OrganizationFormInput, includeSampleData: boolean) => Promise<void>;
  onAcceptInvite: (invite: OrganizationInvite) => Promise<void>;
  onLogout: () => Promise<void>;
}

export function OnboardingView({
  userEmail,
  displayName,
  deactivatedNotice,
  pendingInvites,
  onCreateOrganization,
  onAcceptInvite,
  onLogout,
}: OnboardingViewProps) {
  const detectedTz = (() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    } catch {
      return 'UTC';
    }
  })();

  const timeZoneOptions = COMMON_TIMEZONES.includes(detectedTz)
    ? COMMON_TIMEZONES
    : [detectedTz, ...COMMON_TIMEZONES];

  const [name, setName] = useState('');
  const [businessEmail, setBusinessEmail] = useState(userEmail);
  const [businessPhone, setBusinessPhone] = useState('');
  const [country, setCountry] = useState('Canada');
  const [timeZone, setTimeZone] = useState(detectedTz);
  const [includeSampleData, setIncludeSampleData] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');
    const validation = validateOrganizationForm({
      name,
      businessEmail,
      businessPhone,
      country,
      timeZone,
    });
    if (Object.keys(validation).length > 0) {
      setErrors(validation as Record<string, string>);
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      await onCreateOrganization(
        {
          name: name.trim(),
          businessEmail: businessEmail.trim(),
          businessPhone: businessPhone.trim(),
          country: country.trim(),
          timeZone: timeZone.trim(),
          logoUrl: '',
        },
        includeSampleData
      );
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to create organization.');
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async (invite: OrganizationInvite) => {
    setSubmitError('');
    setBusy(true);
    try {
      await onAcceptInvite(invite);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to accept invitation.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] py-8 px-4 sm:px-6">
      <div className="max-w-2xl mx-auto space-y-6">
        {/* Header Bar */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-blue-600 flex items-center justify-center">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M4 6.5L12 3L20 6.5V12.5C20 17.2 16.5 20.6 12 22C7.5 20.6 4 17.2 4 12.5V6.5Z" stroke="white" strokeWidth="1.9" />
                <path d="M8.5 12.2L11 14.7L15.8 9.8" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <div>
              <div className="text-base font-display font-bold text-slate-900">ClientChase</div>
              <div className="text-xs text-slate-500">
                Signed in as {displayName} ({userEmail})
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void onLogout()}
            className="h-9 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>

        {deactivatedNotice && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs text-amber-900 leading-relaxed">
            {deactivatedNotice}
          </div>
        )}

        {submitError && (
          <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 text-xs text-rose-700">
            {submitError}
          </div>
        )}

        {/* Pending Invitations */}
        {pendingInvites.length > 0 && (
          <section className="bg-white border border-blue-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                <MailCheck className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-display font-semibold text-slate-900">
                  Organization Invitations ({pendingInvites.length})
                </h2>
                <p className="text-xs text-slate-500">
                  You have been invited to join an existing consultancy workspace.
                </p>
              </div>
            </div>

            <div className="space-y-3">
              {pendingInvites.map((invite) => (
                <div
                  key={invite.id}
                  className="border border-slate-200 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/60"
                >
                  <div>
                    <div className="text-sm font-semibold text-slate-900">{invite.orgName}</div>
                    <div className="text-xs text-slate-600 mt-0.5">
                      Role: <strong className="text-slate-900">{invite.role}</strong> ·{' '}
                      {invite.jobTitle || invite.specialty || 'Consultancy Team'}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleJoin(invite)}
                    className="h-9 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap self-start sm:self-auto"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Accept &amp; Join Workspace
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Create Organization Form */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5 shadow-xs">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-display font-bold text-slate-900">
                Create your organization
              </h1>
              <p className="text-xs text-slate-600 mt-1">
                Set up your consultancy workspace. You will become the organization{' '}
                <strong className="text-slate-900">Owner</strong> and can invite Admins and
                Consultants at any time.
              </p>
            </div>
          </div>

          <form onSubmit={handleCreate} noValidate className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label htmlFor="org-name" className="block text-xs font-medium text-slate-700 mb-1">
                  Organization Name *
                </label>
                <input
                  id="org-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Meridian Migration & Education"
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-blue-500"
                />
                {errors.name && <p className="text-xs text-rose-600 mt-1">{errors.name}</p>}
              </div>

              <div>
                <label htmlFor="org-email" className="block text-xs font-medium text-slate-700 mb-1">
                  Business Email *
                </label>
                <input
                  id="org-email"
                  type="email"
                  value={businessEmail}
                  onChange={(e) => setBusinessEmail(e.target.value)}
                  placeholder="hello@meridianadvisory.com"
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-blue-500"
                />
                {errors.businessEmail && (
                  <p className="text-xs text-rose-600 mt-1">{errors.businessEmail}</p>
                )}
              </div>

              <div>
                <label htmlFor="org-phone" className="block text-xs font-medium text-slate-700 mb-1">
                  Business Phone
                </label>
                <input
                  id="org-phone"
                  type="tel"
                  value={businessPhone}
                  onChange={(e) => setBusinessPhone(e.target.value)}
                  placeholder="+1 416 555 0190"
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-blue-500"
                />
                {errors.businessPhone && (
                  <p className="text-xs text-rose-600 mt-1">{errors.businessPhone}</p>
                )}
              </div>

              <div>
                <label htmlFor="org-country" className="block text-xs font-medium text-slate-700 mb-1">
                  Country *
                </label>
                <select
                  id="org-country"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-blue-500"
                >
                  {COMMON_COUNTRIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                {errors.country && <p className="text-xs text-rose-600 mt-1">{errors.country}</p>}
              </div>

              <div>
                <label htmlFor="org-tz" className="block text-xs font-medium text-slate-700 mb-1">
                  Time Zone *
                </label>
                <select
                  id="org-tz"
                  value={timeZone}
                  onChange={(e) => setTimeZone(e.target.value)}
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-blue-500"
                >
                  {timeZoneOptions.map((tz) => (
                    <option key={tz} value={tz}>
                      {tz}
                    </option>
                  ))}
                </select>
                {errors.timeZone && <p className="text-xs text-rose-600 mt-1">{errors.timeZone}</p>}
              </div>
            </div>

            <label className="flex items-start gap-2.5 pt-2 cursor-pointer">
              <input
                type="checkbox"
                checked={includeSampleData}
                onChange={(e) => setIncludeSampleData(e.target.checked)}
                className="w-4 h-4 mt-0.5 accent-blue-600 rounded"
              />
              <span className="text-xs text-slate-600 leading-relaxed">
                Include starter sample clients, follow-ups, and tracked documents so you can explore
                the pipeline immediately (message templates are always included).
              </span>
            </label>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <Shield className="w-3.5 h-3.5 text-blue-600" />
                <span>You will be assigned the Owner role</span>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="h-10 px-5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-medium whitespace-nowrap"
              >
                {busy ? 'Creating Workspace...' : 'Create Organization'}
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
