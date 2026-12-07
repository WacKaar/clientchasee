import { auth } from '../firebase';
import type { EmailProviderStatus } from '../types/crm';

export async function fetchEmailProviderStatus(): Promise<EmailProviderStatus> {
  const user = auth.currentUser;
  if (!user) {
    return {
      configured: false,
      provider: 'none',
      fromAddress: '',
      message: 'Sign in required to check email integration status.',
    };
  }

  try {
    const token = await user.getIdToken();
    const res = await fetch('/api/notifications/email/status', {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    if (!res.ok) {
      return {
        configured: false,
        provider: 'none',
        fromAddress: '',
        message: 'Unable to verify server email provider status.',
      };
    }
    return (await res.json()) as EmailProviderStatus;
  } catch {
    return {
      configured: false,
      provider: 'none',
      fromAddress: '',
      message: 'Email notification service is unreachable.',
    };
  }
}

export async function dispatchEmailNotification(params: {
  subject: string;
  text: string;
}): Promise<{
  delivered: boolean;
  configured: boolean;
  error?: string;
}> {
  const user = auth.currentUser;
  if (!user || !user.email) {
    return {
      delivered: false,
      configured: false,
      error: 'Signed-in verified user email is required.',
    };
  }

  try {
    const token = await user.getIdToken();
    const res = await fetch('/api/notifications/email', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        to: user.email,
        subject: params.subject,
        text: params.text,
      }),
    });
    const data = (await res.json()) as {
      delivered?: boolean;
      configured?: boolean;
      error?: string;
    };
    return {
      delivered: Boolean(data.delivered && res.ok),
      configured: Boolean(data.configured),
      error: data.error,
    };
  } catch (err) {
    return {
      delivered: false,
      configured: false,
      error: err instanceof Error ? err.message : 'Network error calling email API.',
    };
  }
}
