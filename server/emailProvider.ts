import nodemailer from 'nodemailer';
import type { EmailProviderStatus } from '../src/types/crm.ts';

function cleanEnvValue(value: string | undefined): string {
  const trimmed = (value ?? '').trim();
  if (!trimmed || trimmed.startsWith('MY_')) return '';
  return trimmed;
}

export function getEmailProviderStatus(
  env: Record<string, string | undefined> = process.env
): EmailProviderStatus {
  const resendKey = cleanEnvValue(env.RESEND_API_KEY);
  const emailFrom = cleanEnvValue(env.EMAIL_FROM) || cleanEnvValue(env.SMTP_FROM);

  if (resendKey && emailFrom) {
    return {
      configured: true,
      provider: 'resend',
      fromAddress: emailFrom,
      message: 'Resend email integration is configured on the server.',
    };
  }

  const smtpHost = cleanEnvValue(env.SMTP_HOST);
  const smtpUser = cleanEnvValue(env.SMTP_USER);
  const smtpPass = cleanEnvValue(env.SMTP_PASS);
  const smtpFrom = emailFrom || smtpUser;

  if (smtpHost && smtpUser && smtpPass && smtpFrom) {
    return {
      configured: true,
      provider: 'smtp',
      fromAddress: smtpFrom,
      message: `SMTP email integration (${smtpHost}) is configured on the server.`,
    };
  }

  return {
    configured: false,
    provider: 'none',
    fromAddress: '',
    message:
      'No email provider is configured on the server. Set RESEND_API_KEY + EMAIL_FROM or SMTP_HOST, SMTP_USER, and SMTP_PASS environment variables to enable delivery.',
  };
}

export interface EmailSendResult {
  delivered: boolean;
  configured: boolean;
  provider: 'smtp' | 'resend' | 'none';
  error?: string;
}

export async function sendEmailNotification(
  payload: {
    to: string;
    subject: string;
    text: string;
  },
  env: Record<string, string | undefined> = process.env
): Promise<EmailSendResult> {
  const status = getEmailProviderStatus(env);
  if (!status.configured) {
    return {
      delivered: false,
      configured: false,
      provider: 'none',
      error: status.message,
    };
  }

  const subject = payload.subject.replace(/[\r\n]+/g, ' ').trim().slice(0, 200);
  const text = payload.text.trim().slice(0, 4000);
  const to = payload.to.replace(/[\r\n]+/g, '').trim().toLowerCase();

  if (status.provider === 'resend') {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cleanEnvValue(env.RESEND_API_KEY)}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: status.fromAddress,
          to: [to],
          subject,
          text,
        }),
      });
      if (!res.ok) {
        const bodyText = await res.text();
        return {
          delivered: false,
          configured: true,
          provider: 'resend',
          error: `Resend API rejected request (${res.status}): ${bodyText.slice(0, 200)}`,
        };
      }
      return {
        delivered: true,
        configured: true,
        provider: 'resend',
      };
    } catch (err) {
      return {
        delivered: false,
        configured: true,
        provider: 'resend',
        error: err instanceof Error ? err.message : 'Resend delivery failed.',
      };
    }
  }

  // SMTP provider via Nodemailer
  try {
    const port = Number(cleanEnvValue(env.SMTP_PORT) || '587');
    const secure = cleanEnvValue(env.SMTP_SECURE) === 'true' || port === 465;
    const transporter = nodemailer.createTransport({
      host: cleanEnvValue(env.SMTP_HOST),
      port: Number.isFinite(port) ? port : 587,
      secure,
      auth: {
        user: cleanEnvValue(env.SMTP_USER),
        pass: cleanEnvValue(env.SMTP_PASS),
      },
    });
    await transporter.sendMail({
      from: status.fromAddress,
      to,
      subject,
      text,
    });
    return {
      delivered: true,
      configured: true,
      provider: 'smtp',
    };
  } catch (err) {
    return {
      delivered: false,
      configured: true,
      provider: 'smtp',
      error: err instanceof Error ? err.message : 'SMTP delivery failed.',
    };
  }
}

export interface VerifiedFirebaseCaller {
  uid: string;
  email: string;
  emailVerified: boolean;
}

export async function verifyFirebaseIdToken(
  idToken: string,
  firebaseApiKey: string
): Promise<VerifiedFirebaseCaller | null> {
  if (!idToken || !firebaseApiKey) return null;
  try {
    const response = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseApiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!response.ok) return null;
    const data = (await response.json()) as {
      users?: Array<{
        localId?: string;
        email?: string;
        emailVerified?: boolean;
      }>;
    };
    const user = data.users?.[0];
    if (!user?.localId || !user?.email) return null;
    return {
      uid: user.localId,
      email: user.email.toLowerCase(),
      emailVerified: Boolean(user.emailVerified),
    };
  } catch {
    return null;
  }
}
