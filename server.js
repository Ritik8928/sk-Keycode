/**
 * Unified Production Server for SK-KeyCode (GoDaddy Managed Node.js / Airo)
 *
 * Runs Next.js (production build) and all 8 Express microservices in a single
 * Node.js process bound to 0.0.0.0:${PORT}, sharing one Mongoose connection pool.
 */
const http = require('http');
const path = require('path');

require('dotenv').config({ path: path.join(__dirname, '.env'), override: false });

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';

const express = require('express');
const next = require(require.resolve('next', { paths: [path.join(__dirname, 'frontend'), __dirname] }));

const { connectDB, disconnectDB, getConnectionStatus, mongoose } = require('./backend/shared/db');

const { app: authApp, onConnected: initAuth } = require('./backend/auth-service/src/index');
const { app: notesApp, onConnected: initNotes } = require('./backend/notes-service/src/index');
const { app: editorApp } = require('./backend/editor-service/src/index');
const { app: progressApp } = require('./backend/progress-service/src/index');
const { app: practiceApp } = require('./backend/practice-service/src/index');
const { app: contactApp, onConnected: initContact } = require('./backend/contact-service/src/index');
const { app: chatbotApp } = require('./backend/chatbot-service/src/index');
const { app: admissionApp } = require('./backend/admission-service/src/index');

const SERVICES = [
  { name: 'auth', app: authApp },
  { name: 'notes', app: notesApp },
  { name: 'editor', app: editorApp },
  { name: 'progress', app: progressApp },
  { name: 'practice', app: practiceApp },
  { name: 'contact', app: contactApp },
  { name: 'chatbot', app: chatbotApp },
  { name: 'admission', app: admissionApp },
];

const nextApp = next({
  dev: false,
  dir: path.join(__dirname, 'frontend'),
});

let httpServer = null;
let isShuttingDown = false;
let shutdownPromise = null;
let nextReady = false;
let hooksCompleted = false;
let hooksPromise = null;
let lastDbError = null;
let reconnectTimer = null;
let reconnectAttempts = 0;

function runStartupHooksOnce() {
  if (hooksCompleted) return Promise.resolve();
  if (hooksPromise) return hooksPromise;

  hooksPromise = (async () => {
    await initNotes();
    await initAuth();
    await initContact();
    hooksCompleted = true;
    console.log('[UnifiedServer] Database startup hooks completed');
  })().catch((err) => {
    hooksPromise = null;
    throw err;
  });

  return hooksPromise;
}

function scheduleReconnect(delayMs) {
  if (isShuttingDown || reconnectTimer) return;
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    initDatabaseWithRetry();
  }, delayMs);
}

async function initDatabaseWithRetry() {
  if (isShuttingDown) return;
  try {
    await connectDB();
    lastDbError = null;
    reconnectAttempts = 0;
    await runStartupHooksOnce();
  } catch (err) {
    reconnectAttempts += 1;
    lastDbError = err && err.message ? err.message : 'MongoDB connection failed';
    const delayMs = Math.min(5000 * Math.pow(1.5, Math.min(reconnectAttempts - 1, 4)), 30000);
    console.warn(
      `[UnifiedServer] MongoDB unavailable (attempt ${reconnectAttempts}, retrying in ${Math.round(delayMs / 1000)}s): ${lastDbError}`
    );
    scheduleReconnect(delayMs);
  }
}

function buildReadinessPayload() {
  const dbStatus = getConnectionStatus();
  const ready = !isShuttingDown && nextReady && dbStatus.connected && hooksCompleted;
  const status = isShuttingDown ? 'shutting_down' : ready ? 'ok' : 'not_ready';
  return {
    ready,
    payload: {
      status,
      ready,
      nextReady,
      hooksCompleted,
      database: dbStatus,
      lastDbError,
      services: SERVICES.map((s) => s.name),
      uptimeSec: Math.round(process.uptime()),
    },
  };
}

function createGatewayApp() {
  const rootApp = express();
  rootApp.set('trust proxy', 1);
  rootApp.disable('x-powered-by');

  rootApp.get('/livez', (_req, res) => {
    if (isShuttingDown || !nextReady) {
      return res.status(503).json({
        status: isShuttingDown ? 'shutting_down' : 'starting',
        nextReady,
      });
    }
    return res.status(200).json({
      status: 'alive',
      nextReady: true,
      uptimeSec: Math.round(process.uptime()),
    });
  });

  const handleReadiness = (_req, res) => {
    const { ready, payload } = buildReadinessPayload();
    return res.status(ready ? 200 : 503).json(payload);
  };

  rootApp.get('/readyz', handleReadiness);
  rootApp.get('/health', handleReadiness);

  for (const svc of SERVICES) {
    rootApp.use(`/svc/${svc.name}`, svc.app);
  }

  rootApp.use('/svc', (req, res) => {
    res.status(404).json({ error: `Unknown backend service route: /svc${req.path}` });
  });

  rootApp.use('/svc', (err, req, res, _next) => {
    if (res.headersSent) return;
    const status = err?.status || err?.statusCode || 500;
    console.error(`[Gateway /svc Error] ${req.method} ${req.originalUrl}:`, err);
    res.status(status).json({
      error:
        status >= 500 && process.env.NODE_ENV === 'production'
          ? 'Internal server error'
          : err?.message || 'Internal server error',
    });
  });

  const nextHandle = nextApp.getRequestHandler();
  rootApp.use((req, res, nextFn) => {
    Promise.resolve(nextHandle(req, res)).catch(nextFn);
  });

  rootApp.use((err, req, res, _next) => {
    if (res.headersSent) return;
    console.error(`[Gateway Error] ${req.method} ${req.originalUrl}:`, err);
    res.status(500).send('Internal Server Error');
  });

  return rootApp;
}

function gracefulShutdown(signal) {
  if (shutdownPromise) return shutdownPromise;
  isShuttingDown = true;
  console.log(`[UnifiedServer] ${signal} received. Draining active requests...`);

  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }

  let forcedExit = false;
  const forceTimer = setTimeout(async () => {
    forcedExit = true;
    console.error('[UnifiedServer] Graceful shutdown timed out after 10s; forcing exit.');
    if (httpServer && typeof httpServer.closeAllConnections === 'function') {
      httpServer.closeAllConnections();
    }
    try {
      await disconnectDB();
    } catch {
      // ignore disconnect error during forced exit
    }
    process.exit(1);
  }, 10000);
  forceTimer.unref();

  shutdownPromise = (async () => {
    if (httpServer) {
      await new Promise((resolve) => {
        httpServer.close((err) => {
          if (err) console.error('[UnifiedServer] HTTP close error:', err);
          resolve();
        });
        if (typeof httpServer.closeIdleConnections === 'function') {
          httpServer.closeIdleConnections();
        }
      });
    }

    if (forcedExit) return;

    try {
      await disconnectDB();
      console.log('[UnifiedServer] MongoDB disconnected.');
    } catch (err) {
      console.error('[UnifiedServer] MongoDB disconnect error:', err);
    }

    try {
      if (typeof nextApp.close === 'function') {
        await nextApp.close();
      }
    } catch (err) {
      console.error('[UnifiedServer] Next.js close error:', err);
    }

    clearTimeout(forceTimer);
    console.log('[UnifiedServer] Shutdown complete.');
    process.exit(0);
  })();

  return shutdownPromise;
}

mongoose.connection.on('connected', () => {
  lastDbError = null;
});

mongoose.connection.on('error', (err) => {
  lastDbError = err && err.message ? err.message : 'MongoDB connection error';
  console.error('[UnifiedServer] MongoDB error:', lastDbError);
});

mongoose.connection.on('disconnected', () => {
  if (!isShuttingDown) {
    lastDbError = lastDbError || 'MongoDB disconnected';
    console.warn('[UnifiedServer] MongoDB disconnected; scheduling reconnect.');
    scheduleReconnect(5000);
  }
});

process.once('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.once('SIGINT', () => gracefulShutdown('SIGINT'));

process.on('unhandledRejection', (reason) => {
  console.error('[UnifiedServer] Unhandled rejection:', reason);
});

process.on('uncaughtException', (err) => {
  console.error('[UnifiedServer] Uncaught exception:', err);
  gracefulShutdown('UNCAUGHT_EXCEPTION');
});

async function start() {
  console.log('[UnifiedServer] Preparing Next.js production application...');
  await nextApp.prepare();
  nextReady = true;

  const rootApp = createGatewayApp();
  httpServer = http.createServer(rootApp);
  httpServer.keepAliveTimeout = 65000;
  httpServer.headersTimeout = 66000;

  httpServer.on('request', (_req, res) => {
    res.on('finish', () => {
      if (isShuttingDown && typeof httpServer.closeIdleConnections === 'function') {
        httpServer.closeIdleConnections();
      }
    });
  });

  await new Promise((resolve, reject) => {
    httpServer.once('error', reject);
    httpServer.listen(PORT, HOST, () => {
      httpServer.removeListener('error', reject);
      resolve();
    });
  });

  console.log(
    `[UnifiedServer] Listening on http://${HOST}:${PORT} (env=${process.env.NODE_ENV || 'development'})`
  );
  initDatabaseWithRetry();
}

start().catch(async (err) => {
  console.error('[UnifiedServer] Fatal startup failure:', err);
  try {
    await disconnectDB();
  } catch {
    // ignore
  }
  process.exit(1);
});
