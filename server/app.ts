import { existsSync } from 'node:fs';
import path from 'node:path';
import express, { type ErrorRequestHandler } from 'express';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { createAiService, type Generate } from './lib/gemini.js';
import { SYSTEM_PROMPT } from './lib/prompts.js';
import { aiRouter } from './routes/ai.js';

export const PERMISSIONS_POLICY = 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=(), browsing-topics=()';

export interface AppOptions {
  generate: Generate | null;
  /** Built client to serve (dist/client). Skipped when missing, e.g. in dev. */
  staticDir?: string;
  rateLimitPerMinute?: number;
  timeoutMs?: number;
  production?: boolean;
}

/** Builds the Express app: security headers, JSON limits, rate-limited AI routes, static client and a safe error handler. */
export function createApp(opts: AppOptions): express.Express {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1); // Cloud Run sits behind one proxy; needed for per-IP rate limits.

  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: true,
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com'],
          imgSrc: ["'self'", 'data:'],
          connectSrc: ["'self'"],
          objectSrc: ["'none'"],
          baseUri: ["'self'"],
          frameAncestors: ["'none'"],
          formAction: ["'self'"],
          upgradeInsecureRequests: opts.production ? [] : null,
        },
      },
      crossOriginEmbedderPolicy: false,
      frameguard: { action: 'deny' }, // matches frame-ancestors 'none'
    }),
  );
  // The app needs no device features: deny them all, so even injected code couldn't use them.
  app.use((_req, res, next) => {
    res.setHeader('Permissions-Policy', PERMISSIONS_POLICY);
    next();
  });

  const ai = createAiService({ generate: opts.generate, system: SYSTEM_PROMPT, timeoutMs: opts.timeoutMs });

  const api = express.Router();
  // API answers are personal: never let a shared cache or the browser's back/forward cache keep them.
  api.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  api.use(
    rateLimit({
      windowMs: 60_000,
      limit: opts.rateLimitPerMinute ?? 20,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      message: { error: 'Too many requests, please slow down' },
    }),
  );
  api.use(express.json({ limit: '10kb' }));
  api.get('/health', (_req, res) => {
    res.json({ ok: true });
  });
  api.use(aiRouter(ai));
  api.use((_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });
  app.use('/api', api);

  if (opts.staticDir && existsSync(opts.staticDir)) {
    const dir = opts.staticDir;
    app.use(
      '/assets',
      express.static(path.join(dir, 'assets'), { immutable: true, maxAge: '1y', fallthrough: false }),
    );
    app.use(express.static(dir, { index: false, maxAge: '1h' }));
    // SPA fallback: every other GET gets the app shell.
    app.use((req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') return next();
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(dir, 'index.html'));
    });
  }

  // Generic errors only: no stack traces or details reach the client.
  const onError: ErrorRequestHandler = (err: { status?: number; type?: string }, _req, res, next) => {
    void next;
    if (err.type === 'entity.too.large') {
      res.status(413).json({ error: 'Request too large' });
      return;
    }
    const status = err.status && err.status >= 400 && err.status < 500 ? err.status : 500;
    res.status(status).json({ error: status === 500 ? 'Something went wrong' : 'Invalid request' });
  };
  app.use(onError);

  return app;
}
