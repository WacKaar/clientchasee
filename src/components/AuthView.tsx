import { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import { Building2, CheckCircle2, Lock, Mail, RefreshCw, ShieldCheck, Users } from 'lucide-react';
import { auth, firebaseConfig, googleProvider } from '../firebase';

interface AuthViewProps {
  unverifiedUser: User | null;
  onRefreshVerification: () => Promise<void>;
}

export function AuthView({ unverifiedUser, onRefreshVerification }: AuthViewProps) {
  const [mode, setMode] = useState<'login' | 'register' | 'reset'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [emailProviderDisabled, setEmailProviderDisabled] = useState(false);

  const handleGoogleAuth = async () => {
    setError('');
    setInfoMessage('');
    setBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user') {
        setError('Google sign-in popup was closed before completing.');
      } else {
        setError(err instanceof Error ? err.message : 'Unable to sign in with Google.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');
    setEmailProviderDisabled(false);

    if (mode === 'register' && fullName.trim().length < 2) {
      setError('Enter your full name (at least 2 characters).');
      return;
    }

    const trimmedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Enter a valid work email address.');
      return;
    }

    if (mode === 'reset') {
      setBusy(true);
      try {
        await sendPasswordResetEmail(auth, trimmedEmail);
        setInfoMessage(
          `If an account exists for ${trimmedEmail}, a password reset link has been sent. Check your inbox and spam folder.`
        );
      } catch (err: unknown) {
        const code = (err as { code?: string })?.code ?? '';
        if (code === 'auth/user-not-found') {
          setInfoMessage(
            `If an account exists for ${trimmedEmail}, a password reset link has been sent. Check your inbox and spam folder.`
          );
        } else if (code === 'auth/too-many-requests') {
          setError('Too many reset attempts. Please wait a few minutes before trying again.');
        } else if (code === 'auth/invalid-email') {
          setError('Enter a valid work email address.');
        } else if (code === 'auth/operation-not-allowed') {
          setEmailProviderDisabled(true);
          setError(
            'Email/Password sign-in is not yet enabled in Firebase Authentication for this project.'
          );
        } else {
          setError(err instanceof Error ? err.message : 'Unable to send password reset email.');
        }
      } finally {
        setBusy(false);
      }
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (mode === 'register' && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'register') {
        const cred = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
        await updateProfile(cred.user, { displayName: fullName.trim() });
        await sendEmailVerification(cred.user);
        setInfoMessage('Verification email sent. Please check your inbox and verify your address.');
      } else {
        await signInWithEmailAndPassword(auth, trimmedEmail, password);
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/operation-not-allowed') {
        setEmailProviderDisabled(true);
        setError(
          'Email/Password sign-in is not yet enabled in Firebase Authentication for this project.'
        );
      } else if (code === 'auth/email-already-in-use') {
        setError('An account with this email already exists. Switch to Sign In.');
      } else if (code === 'auth/too-many-requests') {
        setError('Too many failed sign-in attempts. Please wait or reset your password.');
      } else if (code === 'auth/invalid-email') {
        setError('Enter a valid work email address.');
      } else if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found'
      ) {
        setError('Invalid email or password.');
      } else {
        setError(err instanceof Error ? err.message : 'Authentication failed.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleResendVerification = async () => {
    if (!unverifiedUser) return;
    setBusy(true);
    setError('');
    try {
      await sendEmailVerification(unverifiedUser);
      setInfoMessage(`Verification email resent to ${unverifiedUser.email}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to resend verification email.');
    } finally {
      setBusy(false);
    }
  };

  if (unverifiedUser) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 shrink-0">
              <Mail className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-display font-bold text-slate-900">
                Verify your email address
              </h1>
              <p className="text-xs text-slate-500">
                Required before creating or joining an organization.
              </p>
            </div>
          </div>

          <p className="text-sm text-slate-700 leading-relaxed">
            We sent a verification link to{' '}
            <strong className="text-slate-900">{unverifiedUser.email}</strong>. Open the link in
            your inbox, then click Continue below.
          </p>

          {error && (
            <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-3">
              {error}
            </div>
          )}
          {infoMessage && (
            <div className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg p-3">
              {infoMessage}
            </div>
          )}

          <div className="flex flex-col gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await onRefreshVerification();
                } finally {
                  setBusy(false);
                }
              }}
              className="h-10 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-medium inline-flex items-center justify-center gap-2"
            >
              <RefreshCw className="w-4 h-4" />
              I&apos;ve Verified — Continue
            </button>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                disabled={busy}
                onClick={handleResendVerification}
                className="text-xs font-medium text-blue-600 hover:text-blue-700"
              >
                Resend verification link
              </button>
              <button
                type="button"
                onClick={() => signOut(auth)}
                className="text-xs font-medium text-slate-500 hover:text-slate-800"
              >
                Sign out
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] grid grid-cols-1 lg:grid-cols-12">
      {/* Left Brand Overview (below auth card on mobile, left column on desktop) */}
      <div className="order-2 lg:order-1 lg:col-span-5 bg-[#0F172A] text-white p-8 lg:p-12 flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-blue-600 flex items-center justify-center">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M4 6.5L12 3L20 6.5V12.5C20 17.2 16.5 20.6 12 22C7.5 20.6 4 17.2 4 12.5V6.5Z" stroke="white" strokeWidth="1.9" />
                <path d="M8.5 12.2L11 14.7L15.8 9.8" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <div>
              <span className="font-display font-bold text-lg tracking-tight">ClientChase</span>
              <span className="block text-[11px] text-slate-400">Consultancy CRM SaaS</span>
            </div>
          </div>

          <h1 className="text-2xl lg:text-3xl font-display font-bold tracking-tight mt-10 leading-snug">
            Multi-tenant client management for immigration &amp; education teams.
          </h1>
          <p className="text-sm text-slate-300 mt-3 leading-relaxed max-w-md">
            Create an isolated organization workspace, invite consultants with granular access
            permissions, and track every visa case from lead intake to approval.
          </p>

          <ul className="mt-8 space-y-4">
            <li className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center shrink-0 text-blue-400">
                <Building2 className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-medium text-white">Isolated Organization Workspaces</div>
                <div className="text-xs text-slate-400">
                  Every client, follow-up, and document belongs strictly to one consultancy.
                </div>
              </div>
            </li>
            <li className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center shrink-0 text-blue-400">
                <Users className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-medium text-white">Owner, Admin &amp; Consultant Roles</div>
                <div className="text-xs text-slate-400">
                  Invite team members with individual logins and tailored case permissions.
                </div>
              </div>
            </li>
            <li className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center shrink-0 text-blue-400">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-medium text-white">Database-Enforced Security Rules</div>
                <div className="text-xs text-slate-400">
                  Server-verified tenant isolation and role authorization on every request.
                </div>
              </div>
            </li>
          </ul>
        </div>

        <p className="text-xs text-slate-500 mt-10">
          ClientChase Workspace · Secure Multi-Tenant Platform
        </p>
      </div>

      {/* Right Auth Card (first on mobile) */}
      <div className="order-1 lg:order-2 lg:col-span-7 flex flex-col items-center justify-center p-5 sm:p-10">
        <div className="lg:hidden w-full max-w-md flex items-center gap-2.5 mb-5">
          <div className="w-8 h-8 rounded-lg bg-[#0F172A] flex items-center justify-center">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M4 6.5L12 3L20 6.5V12.5C20 17.2 16.5 20.6 12 22C7.5 20.6 4 17.2 4 12.5V6.5Z" stroke="white" strokeWidth="1.9" />
              <path d="M8.5 12.2L11 14.7L15.8 9.8" stroke="#3B82F6" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <span className="font-display font-bold text-base text-slate-900">ClientChase</span>
        </div>
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 sm:p-8 shadow-sm space-y-6">
          <div>
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1 w-full">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                  setInfoMessage('');
                }}
                className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  mode === 'login' || mode === 'reset'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError('');
                  setInfoMessage('');
                }}
                className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  mode === 'register'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Create Account
              </button>
            </div>

            <h2 className="text-xl font-display font-bold text-slate-900 mt-5">
              {mode === 'login'
                ? 'Sign in to your workspace'
                : mode === 'reset'
                  ? 'Reset your password'
                  : 'Register your ClientChase account'}
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              {mode === 'login'
                ? 'Access your consultancy clients, follow-ups, and team dashboard.'
                : mode === 'reset'
                  ? 'Enter your work email address to receive a Firebase password reset link.'
                  : 'Register first, then create your organization or accept an employee invitation.'}
            </p>
          </div>

          {mode !== 'reset' && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={handleGoogleAuth}
                className="w-full h-10 px-4 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-sm font-medium text-slate-800 inline-flex items-center justify-center gap-2.5 disabled:opacity-60"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
                {mode === 'login' ? 'Continue with Google' : 'Sign up with Google'}
              </button>

              <div className="relative flex items-center justify-center">
                <span className="border-t border-slate-200 w-full" />
                <span className="bg-white px-3 text-[11px] uppercase tracking-wider text-slate-400 font-medium whitespace-nowrap">
                  Or with email
                </span>
                <span className="border-t border-slate-200 w-full" />
              </div>
            </>
          )}

          {error && (
            <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-3 space-y-1.5">
              <p>{error}</p>
              {emailProviderDisabled && (
                <p className="text-[11px] text-rose-600">
                  Enable <strong>Email/Password</strong> under Authentication &rarr; Sign-in method
                  in Firebase Console ({firebaseConfig.projectId}), or use{' '}
                  <strong>Continue with Google</strong> above.
                </p>
              )}
            </div>
          )}

          {infoMessage && (
            <div className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg p-3 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{infoMessage}</span>
            </div>
          )}

          <form onSubmit={handleEmailAuth} noValidate className="space-y-4">
            {mode === 'register' && (
              <div>
                <label htmlFor="auth-name" className="block text-xs font-medium text-slate-700 mb-1">
                  Full Name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Elena Vance"
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-blue-500"
                />
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-xs font-medium text-slate-700 mb-1">
                Work Email
              </label>
              <input
                id="auth-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@consultancy.com"
                className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-blue-500"
              />
            </div>

            {mode !== 'reset' && (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="auth-password" className="block text-xs font-medium text-slate-700">
                    Password
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => {
                        setMode('reset');
                        setError('');
                        setInfoMessage('');
                      }}
                      className="text-xs font-medium text-blue-600 hover:text-blue-700"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <input
                  id="auth-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-blue-500"
                />
              </div>
            )}

            {mode === 'register' && (
              <div>
                <label
                  htmlFor="auth-confirm-password"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Confirm Password
                </label>
                <input
                  id="auth-confirm-password"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-blue-500"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full h-10 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-medium inline-flex items-center justify-center gap-2"
            >
              {mode === 'reset' ? <Mail className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
              {busy
                ? 'Please wait...'
                : mode === 'login'
                  ? 'Sign In with Email'
                  : mode === 'reset'
                    ? 'Send Password Reset Link'
                    : 'Create Account'}
            </button>

            {mode === 'reset' && (
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                  setInfoMessage('');
                }}
                className="w-full text-center text-xs font-medium text-slate-600 hover:text-slate-900 pt-1"
              >
                Back to Sign In
              </button>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
