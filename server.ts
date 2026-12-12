
import express, { NextFunction, Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import { AppStore } from './server/store';
import {
  checkAiRateLimit,
  classifyAiError,
  getAiClientWithMeta,
  isOriginAllowedForClientApi,
  solveMathWithGemini,
} from './server/aiClient';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket.remoteAddress || '127.0.0.1';
}

const OFFLINE_CURRENCY_RATES: Record<string, number> = {
  USD: 1,
  EUR: 0.92,
  GBP: 0.79,
  JPY: 152.4,
  CHF: 0.88,
  CAD: 1.39,
  AUD: 1.52,
  CNY: 7.24,
  TRY: 34.4,
  AED: 3.6725,
  SAR: 3.75,
  INR: 84.4,
  KRW: 1395,
  IRR: 685000,
};

async function startServer() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '65mb' }));

  const store = new AppStore(__dirname);
  store.ensureInitialProjectZip(__dirname);

  const requireOwnerAuth = (
    req: Request,
    res: Response,
    next: NextFunction
  ) => {
    if (!store.verifySession(req.headers.authorization)) {
      return res.status(401).json({
        error: 'Unauthorized owner session.',
      });
    }
    return next();
  };

  // CORS: allow authorized application origins, including owner routes.
  app.use((req, res, next) => {
    const origin = req.headers.origin;

    if (origin && isOriginAllowedForClientApi(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader(
        'Access-Control-Allow-Methods',
        'GET, POST, PATCH, DELETE, OPTIONS'
      );
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Content-Type, Authorization, x-client-id'
      );

      if (req.method === 'OPTIONS') {
        return res.status(204).end();
      }
    }

    return next();
  });

  app.get('/api/health', (_req, res) => {
    const { ai, source } = getAiClientWithMeta();

    res.json({
      ok: true,
      aiConfigured: Boolean(ai),
      aiKeySource: source,
    });
  });

  // Public client sync, telemetry and asset routes

  app.get('/api/remote-config', (_req, res) => {
    const config = store.getRemoteConfig();
    const activeRelease = store.getActiveRelease();

    res.json({
      config,
      activeRelease: activeRelease
        ? {
            id: activeRelease.id,
            version: activeRelease.version,
            buildNumber: activeRelease.buildNumber,
            fileType: activeRelease.fileType,
            sizeBytes: activeRelease.sizeBytes,
            sha256: activeRelease.sha256,
            changelog: activeRelease.changelog,
            mandatory: activeRelease.mandatory,
            downloadUrl: `/api/releases/${encodeURIComponent(activeRelease.id)}/download`,
          }
        : null,
    });
  });

  app.post('/api/telemetry/event', (req, res) => {
    const body = req.body ?? {};

    store.recordTelemetry({
      clientId: String(body.clientId || ''),
      eventType: body.eventType || 'heartbeat',
      version: body.version ? String(body.version) : undefined,
      language: body.language ? String(body.language) : undefined,
      platform: body.platform ? String(body.platform) : undefined,
      notificationPermission: body.notificationPermission,
      errorMessage: body.errorMessage
        ? String(body.errorMessage)
        : undefined,
    });

    res.json({ ok: true });
  });

  app.get('/api/notifications/feed', (req, res) => {
    const clientId = req.query.clientId
      ? String(req.query.clientId)
      : undefined;
    const language = req.query.language
      ? String(req.query.language)
      : undefined;
    const version = req.query.version
      ? String(req.query.version)
      : undefined;

    const notifications = store.pollNotificationsForClient(
      clientId,
      language,
      version
    );

    res.json({ notifications });
  });

  app.post('/api/notifications/opened', (req, res) => {
    const body = req.body ?? {};

    const ok = store.recordNotificationOpened(
      String(body.announcementId || ''),
      String(body.clientId || '')
    );

    res.json({ ok });
  });

  app.get('/api/backgrounds/:filename', (req, res) => {
    const resolved = store.getBackgroundFilePath(req.params.filename);

    if (!resolved) {
      return res.status(404).json({
        error: 'Background image not found.',
      });
    }

    return res.sendFile(resolved);
  });

  app.get('/api/releases/:id/download', (req, res) => {
    const found = store.recordReleaseDownload(req.params.id, false);

    if (!found) {
      return res.status(404).json({
        error: 'Release package not found or unauthorized.',
      });
    }

    return res.download(
      found.filePath,
      found.release.originalName
    );
  });

  // Currency

  app.get('/api/currency', async (req, res) => {
    const remoteCfg = store.getRemoteConfig();
    const base = String(req.query.base || 'USD').toUpperCase();

    if (remoteCfg.features.currencyOnlineEnabled) {
      let timeout: ReturnType<typeof setTimeout> | undefined;

      try {
        const controller = new AbortController();

        timeout = setTimeout(() => {
          controller.abort();
        }, 3500);

        const upstream = await fetch(
          `https://open.er-api.com/v6/latest/${encodeURIComponent(base)}`,
          { signal: controller.signal }
        );

        clearTimeout(timeout);
        timeout = undefined;

        if (upstream.ok) {
          const data = (await upstream.json()) as {
            result?: string;
            rates?: Record<string, number>;
            time_last_update_utc?: string;
          };

          if (data.result === 'success' && data.rates) {
            return res.json({
              base,
              rates: data.rates,
              source: 'live',
              updatedAt:
                data.time_last_update_utc || new Date().toISOString(),
            });
          }
        }
      } catch {
        // Fall through to offline reference rates.
      } finally {
        if (timeout) clearTimeout(timeout);
      }
    }

    const baseRate = OFFLINE_CURRENCY_RATES[base] ?? 1;
    const normalized: Record<string, number> = {};

    for (const [key, value] of Object.entries(OFFLINE_CURRENCY_RATES)) {
      normalized[key] = Number((value / baseRate).toFixed(6));
    }

    return res.json({
      base,
      rates: normalized,
      source: 'offline-reference',
      updatedAt: 'Reference Table',
    });
  });

  // AI math solver

  app.post('/api/ai/math-solve', async (req, res) => {
    const clientIp = getClientIp(req);

    const clientId = req.headers['x-client-id']
      ? String(req.headers['x-client-id'])
      : undefined;

    if (!store.isClientAiAllowed(clientId)) {
      return res.status(403).json({
        code: 'ADMIN_DISABLED',
        error: 'Online AI math solver is currently disabled by administrator.',
      });
    }

    const rateCheck = checkAiRateLimit(clientId || clientIp);

    if (!rateCheck.allowed) {
      res.setHeader(
        'Retry-After',
        String(rateCheck.retryAfterSeconds)
      );

      return res.status(429).json({
        code: 'RATE_LIMITED',
        retryAfterSeconds: rateCheck.retryAfterSeconds,
        error: `Too many requests. Please wait ${rateCheck.retryAfterSeconds} seconds before trying again.`,
      });
    }

    const { ai } = getAiClientWithMeta();

    if (!ai) {
      return res.status(503).json({
        code: 'NOT_CONFIGURED',
        error: 'Gemini API key is not configured in server environment secrets.',
      });
    }

    const {
      prompt,
      mode = 'explain',
      language = 'fa',
      depth = 'detailed',
      imageBase64,
      imageMimeType,
      chatHistory = [],
    } = req.body ?? {};

    if (!prompt && !imageBase64) {
      return res.status(400).json({
        code: 'INVALID_INPUT',
        error: 'Please provide a math question, problem, or formula image.',
      });
    }

    try {
      const parsed = await solveMathWithGemini(ai, {
        prompt,
        mode,
        language,
        depth,
        imageBase64,
        imageMimeType,
        chatHistory,
      });

      return res.json(parsed);
    } catch (err) {
      const classified = classifyAiError(err);

      // Log diagnostic information on the server, not in the client response.
      const rawMessage =
        err instanceof Error ? err.message : String(err || 'Unknown error');

      const safeMessage = rawMessage
        .replace(/AIza[0-9A-Za-z_-]{20,}/g, '[REDACTED_API_KEY]')
        .slice(0, 1000);

      console.error('[AI request failed]', {
        code: classified.code,
        status: classified.status,
        details: safeMessage,
      });

      store.recordError(
        'ai',
        `${classified.code}: ${classified.message}`,
        clientId
      );

      return res.status(classified.status).json({
        code: classified.code,
        retryable: classified.retryable,
        error: classified.message,
      });
    }
  });

  // Owner authentication routes

  app.get('/api/owner/auth-status', (_req, res) => {
    res.json(store.getAuthStatus());
  });

  app.post('/api/owner/setup', (req, res) => {
    const { username, password } = req.body ?? {};

    if (String(username || '').trim() !== 'Reza') {
      return res.status(400).json({
        error: 'Invalid owner username.',
      });
    }

    const result = store.setupInitialPassword(
      String(password || ''),
      getClientIp(req)
    );

    if (!result.ok) {
      return res.status(400).json({
        error: result.error,
      });
    }

    return res.json({ ok: true });
  });

  app.post('/api/owner/login', (req, res) => {
    const { username, password } = req.body ?? {};

    const result = store.loginOwner(
      String(username || '').trim(),
      String(password || ''),
      getClientIp(req),
      String(req.headers['user-agent'] || '')
    );

    if (!result.ok) {
      return res.status(result.status).json({
        error: result.error,
        lockedMinutes: result.lockedMinutes,
      });
    }

    return res.json({
      token: result.token,
      expiresAt: result.expiresAt,
    });
  });

  app.post('/api/owner/logout', requireOwnerAuth, (req, res) => {
    store.logoutSession(
      req.headers.authorization,
      getClientIp(req)
    );

    res.json({ ok: true });
  });

  app.post('/api/owner/logout-all', requireOwnerAuth, (_req, res) => {
    const revokedCount = store.logoutAllSessions(getClientIp(_req));

    res.json({
      ok: true,
      revokedCount,
    });
  });

  app.post('/api/owner/change-password', requireOwnerAuth, (req, res) => {
    const { currentPassword, newPassword } = req.body ?? {};

    const result = store.changeOwnerPassword(
      String(currentPassword || ''),
      String(newPassword || ''),
      getClientIp(req)
    );

    if (!result.ok) {
      return res.status(400).json({
        error: result.error,
      });
    }

    return res.json({ ok: true });
  });

  // Owner protected management routes

  app.get('/api/owner/analytics', requireOwnerAuth, (_req, res) => {
    res.json(store.getAnalyticsSummary());
  });

  app.get('/api/owner/releases', requireOwnerAuth, (_req, res) => {
    res.json({
      releases: store.listReleases(),
    });
  });

  app.post('/api/owner/releases', requireOwnerAuth, (req, res) => {
    const body = req.body ?? {};

    const result = store.createRelease(
      {
        version: String(body.version || ''),
        buildNumber: Number(body.buildNumber),
        originalName: String(body.originalName || ''),
        base64Data: String(body.base64Data || ''),
        changelog: String(body.changelog || ''),
        mandatory: Boolean(body.mandatory),
        activateImmediately: Boolean(body.activateImmediately),
      },
      getClientIp(req)
    );

    if (!result.ok) {
      return res.status(400).json({
        error: result.error,
      });
    }

    return res.json({
      release: result.release,
    });
  });

  app.post('/api/owner/zip/build-project', requireOwnerAuth, (req, res) => {
    const result = store.buildAndStoreProjectZip(
      __dirname,
      getClientIp(req)
    );

    if (!result.ok) {
      return res.status(500).json({
        error: result.error,
      });
    }

    return res.json({
      release: result.release,
      fileCount: result.fileCount,
    });
  });

  app.get('/api/owner/releases/:id/download', requireOwnerAuth, (req, res) => {
    const found = store.recordReleaseDownload(req.params.id, true);

    if (!found) {
      return res.status(404).json({
        error: 'Archive not found or failed integrity check.',
      });
    }

    return res.download(
      found.filePath,
      found.release.originalName
    );
  });

  app.patch('/api/owner/releases/:id', requireOwnerAuth, (req, res) => {
    const body = req.body ?? {};

    const result = store.updateReleaseStatus(
      req.params.id,
      {
        active:
          typeof body.active === 'boolean'
            ? body.active
            : undefined,
        mandatory:
          typeof body.mandatory === 'boolean'
            ? body.mandatory
            : undefined,
      },
      getClientIp(req)
    );

    if (!result.ok) {
      return res.status(400).json({
        error: result.error,
      });
    }

    return res.json({
      release: result.release,
    });
  });

  app.post('/api/owner/background-upload', requireOwnerAuth, (req, res) => {
    const { base64Data, originalName } = req.body ?? {};

    const result = store.saveBackgroundImage(
      String(base64Data || ''),
      String(originalName || 'bg.png'),
      getClientIp(req)
    );

    if (!result.ok) {
      return res.status(400).json({
        error: result.error,
      });
    }

    return res.json({
      imageUrl: result.imageUrl,
    });
  });

  app.post('/api/owner/remote-config', requireOwnerAuth, (req, res) => {
    const result = store.updateRemoteConfig(
      req.body ?? {},
      getClientIp(req)
    );

    if (!result.ok) {
      return res.status(400).json({
        error: result.error,
      });
    }

    return res.json({
      config: result.config,
    });
  });

  app.post('/api/owner/remote-config/rollback', requireOwnerAuth, (_req, res) => {
    const result = store.rollbackRemoteConfig(getClientIp(_req));

    if (!result.ok) {
      return res.status(400).json({
        error: result.error,
      });
    }

    return res.json({
      config: result.config,
    });
  });

  app.get('/api/owner/notifications', requireOwnerAuth, (_req, res) => {
    res.json({
      notifications: store.listAnnouncements(),
    });
  });

  app.post('/api/owner/notifications', requireOwnerAuth, (req, res) => {
    const body = req.body ?? {};

    const result = store.createAnnouncement(
      {
        title: String(body.title || ''),
        message: String(body.message || ''),
        imageUrl: body.imageUrl
          ? String(body.imageUrl)
          : undefined,
        linkUrl: body.linkUrl
          ? String(body.linkUrl)
          : undefined,
        targetAudience: body.targetAudience || 'all',
        targetValue: body.targetValue
          ? String(body.targetValue)
          : undefined,
        scheduledAt: body.scheduledAt
          ? String(body.scheduledAt)
          : undefined,
      },
      getClientIp(req)
    );

    if (!result.ok) {
      return res.status(400).json({
        error: result.error,
      });
    }

    return res.json({
      notification: result.announcement,
    });
  });

  app.delete('/api/owner/notifications/:id', requireOwnerAuth, (req, res) => {
    const ok = store.cancelAnnouncement(
      req.params.id,
      getClientIp(req)
    );

    if (!ok) {
      return res.status(404).json({
        error: 'Announcement not found.',
      });
    }

    return res.json({ ok: true });
  });

  app.get('/api/owner/clients', requireOwnerAuth, (_req, res) => {
    res.json({
      clients: store.listClients(),
    });
  });

  app.patch('/api/owner/clients/:clientId', requireOwnerAuth, (req, res) => {
    const updated = store.setClientAiAccess(
      req.params.clientId,
      Boolean(req.body?.onlineAiAllowed),
      getClientIp(req)
    );

    if (!updated) {
      return res.status(404).json({
        error: 'Client not found.',
      });
    }

    return res.json({
      client: updated,
    });
  });

  app.get('/api/owner/health', requireOwnerAuth, (_req, res) => {
    res.json(store.getHealthInfo());
  });

  app.get('/api/owner/backup', requireOwnerAuth, (_req, res) => {
    res.json({
      backup: store.exportBackup(),
      exportedAt: new Date().toISOString(),
    });
  });

  app.post('/api/owner/restore', requireOwnerAuth, (req, res) => {
    const result = store.restoreBackup(
      req.body?.backup ?? req.body,
      getClientIp(req)
    );

    if (!result.ok) {
      return res.status(400).json({
        error: result.error,
      });
    }

    return res.json({ ok: true });
  });

  // Frontend

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
      },
      appType: 'spa',
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');

    app.use(express.static(distPath));

    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `Calculator server listening on http://0.0.0.0:${PORT}`
    );
  });
}

startServer();
