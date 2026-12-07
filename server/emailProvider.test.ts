import test from 'node:test';
import assert from 'node:assert/strict';
import { getEmailProviderStatus, sendEmailNotification } from './emailProvider.ts';

test('getEmailProviderStatus reports unconfigured when no provider or only placeholders exist', () => {
  const emptyStatus = getEmailProviderStatus({});
  assert.equal(emptyStatus.configured, false);
  assert.equal(emptyStatus.provider, 'none');

  const placeholderStatus = getEmailProviderStatus({
    RESEND_API_KEY: 'MY_RESEND_API_KEY',
    EMAIL_FROM: 'MY_EMAIL_FROM',
    SMTP_HOST: 'MY_SMTP_HOST',
  });
  assert.equal(placeholderStatus.configured, false);
  assert.equal(placeholderStatus.provider, 'none');
});

test('getEmailProviderStatus detects Resend and SMTP configurations accurately', () => {
  const resendStatus = getEmailProviderStatus({
    RESEND_API_KEY: 're_test_12345',
    EMAIL_FROM: 'notifications@clientchase.example',
  });
  assert.equal(resendStatus.configured, true);
  assert.equal(resendStatus.provider, 'resend');
  assert.equal(resendStatus.fromAddress, 'notifications@clientchase.example');

  const smtpStatus = getEmailProviderStatus({
    SMTP_HOST: 'smtp.mailtrap.io',
    SMTP_USER: 'mailer@clientchase.example',
    SMTP_PASS: 'secret-pass',
  });
  assert.equal(smtpStatus.configured, true);
  assert.equal(smtpStatus.provider, 'smtp');
  assert.equal(smtpStatus.fromAddress, 'mailer@clientchase.example');
});

test('sendEmailNotification never fakes delivery when provider is unconfigured', async () => {
  const result = await sendEmailNotification(
    {
      to: 'consultant@clientchase.example',
      subject: 'Test notification',
      text: 'Hello from ClientChase',
    },
    {}
  );

  assert.equal(result.delivered, false);
  assert.equal(result.configured, false);
  assert.equal(result.provider, 'none');
  assert.ok(result.error && result.error.length > 0);
});

test('sendEmailNotification strips CR/LF header injection sequences before Resend dispatch', async () => {
  const originalFetch = globalThis.fetch;
  const capturedBodies: Array<{ to?: string[]; subject?: string; text?: string }> = [];
  globalThis.fetch = (async (_url: unknown, init?: RequestInit) => {
    capturedBodies.push(JSON.parse(String(init?.body ?? '{}')));
    return new Response(JSON.stringify({ id: 'email_123' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as typeof fetch;

  try {
    const result = await sendEmailNotification(
      {
        to: 'Consultant@Example.com\r\nBcc: attacker@evil.test',
        subject: 'Follow-up Due\r\nBcc: attacker@evil.test',
        text: 'Reminder body',
      },
      {
        RESEND_API_KEY: 're_test_key',
        EMAIL_FROM: 'alerts@clientchase.example',
      }
    );

    assert.equal(result.delivered, true);
    assert.equal(capturedBodies.length, 1);
    const body = capturedBodies[0];
    assert.equal(body.subject?.includes('\r'), false);
    assert.equal(body.subject?.includes('\n'), false);
    assert.equal(body.to?.[0].includes('\r'), false);
    assert.equal(body.to?.[0].includes('\n'), false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

