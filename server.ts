import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  getEmailProviderStatus,
  sendEmailNotification,
  verifyFirebaseIdToken,
} from './server/emailProvider.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const firebaseConfigPath = path.resolve(__dirname, 'firebase-applet-config.json');
let firebaseApiKey = '';
if (fs.existsSync(firebaseConfigPath)) {
  try {
    const raw = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf8')) as { apiKey?: string };
    firebaseApiKey = raw.apiKey ?? '';
  } catch {
    firebaseApiKey = '';
  }
}

const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_MAX_EMAILS = 30;
const emailRateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkEmailRateLimit(uid: string): boolean {
  const now = Date.now();
  const existing = emailRateBuckets.get(uid);
  if (!existing || existing.resetAt <= now) {
    emailRateBuckets.set(uid, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (existing.count >= RATE_MAX_EMAILS) {
    return false;
  }
  existing.count += 1;
  return true;
}

async function authenticateRequest(req: express.Request): Promise<{
  uid: string;
  email: string;
  emailVerified: boolean;
} | null> {
  const authHeader = req.headers.authorization ?? '';
  if (!authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) return null;
  return verifyFirebaseIdToken(token, firebaseApiKey);
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/notifications/email/status', async (req, res) => {
    const caller = await authenticateRequest(req);
    if (!caller || !caller.emailVerified) {
      res.status(401).json({ error: 'Verified Firebase authentication required.' });
      return;
    }
    const status = getEmailProviderStatus();
    res.json({
      configured: status.configured,
      provider: status.provider,
      fromAddress: status.configured ? status.fromAddress : '',
      message: status.message,
    });
  });

  app.post('/api/notifications/email', async (req, res) => {
    const caller = await authenticateRequest(req);
    if (!caller || !caller.emailVerified) {
      res.status(401).json({ error: 'Verified Firebase authentication required.' });
      return;
    }

    if (!checkEmailRateLimit(caller.uid)) {
      res.status(429).json({
        delivered: false,
        configured: true,
        error: 'Email notification rate limit reached. Please wait a few minutes.',
      });
      return;
    }

    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      res.status(400).json({ delivered: false, error: 'Invalid JSON request body.' });
      return;
    }

    const body = req.body as {
      to?: unknown;
      subject?: unknown;
      text?: unknown;
    };

    const subject = typeof body.subject === 'string' ? body.subject.trim() : '';
    const text = typeof body.text === 'string' ? body.text.trim() : '';
    const requestedTo =
      typeof body.to === 'string' ? body.to.trim().toLowerCase() : caller.email;

    if (!subject || subject.length < 2 || subject.length > 200) {
      res.status(400).json({ delivered: false, error: 'Valid subject (2-200 chars) is required.' });
      return;
    }
    if (!text || text.length < 2 || text.length > 4000) {
      res.status(400).json({ delivered: false, error: 'Valid message body is required.' });
      return;
    }
    // Restrict delivery strictly to the authenticated caller's verified email to prevent relay abuse
    if (requestedTo !== caller.email) {
      res.status(403).json({
        delivered: false,
        error: 'Email notifications can only be dispatched to your own verified account email.',
      });
      return;
    }

    const result = await sendEmailNotification({
      to: caller.email,
      subject,
      text,
    });

    if (!result.configured) {
      res.status(503).json(result);
      return;
    }
    if (!result.delivered) {
      res.status(502).json(result);
      return;
    }
    res.json(result);
  });

  const distDir = path.resolve(__dirname, 'dist');
  const useStaticProd =
    process.env.NODE_ENV === 'production' && fs.existsSync(path.join(distDir, 'index.html'));

  if (useStaticProd) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: disableHmr ? false : { server: httpServer },
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const port = Number(process.env.PORT) || 3000;
  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`ClientChase server listening on port ${port}`);
  });
}

void startServer();
