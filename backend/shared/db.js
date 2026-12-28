const {
  loadBackendEnv,
  resolveMysqlConfig,
  getSafeMysqlSummary,
  getPool,
  pingMysql,
  query,
  withTransaction,
  closeMysqlPool,
} = require('./mysqlPool');

loadBackendEnv();

const globalDbState =
  global.__skDbState ||
  (global.__skDbState = {
    connected: false,
    promise: null,
    key: null,
    lastError: null,
  });

/**
 * Establishes and validates the shared singleton MySQL connection pool.
 */
async function connectDB() {
  const cfg = resolveMysqlConfig();
  const key = `${cfg.host}:${cfg.port}:${cfg.database}:${cfg.isProd}`;

  if (globalDbState.connected && globalDbState.key === key) {
    return getPool();
  }
  if (globalDbState.promise && globalDbState.key === key) {
    return globalDbState.promise;
  }

  globalDbState.key = key;
  globalDbState.promise = (async () => {
    let lastErr;
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      try {
        const ok = await pingMysql();
        if (!ok) throw new Error('MySQL ping query failed');
        globalDbState.connected = true;
        globalDbState.lastError = null;
        console.log(
          `[MySQL] Connected (${cfg.host}:${cfg.port} | db=${cfg.database} | env=${cfg.isProd ? 'production' : 'development'})`
        );
        return getPool();
      } catch (err) {
        lastErr = err;
        globalDbState.connected = false;
        globalDbState.lastError = err && err.message ? err.message : 'MySQL connection failed';
        if (attempt < 3) {
          await new Promise((r) => setTimeout(r, attempt * 1000));
        }
      }
    }
    throw lastErr;
  })().catch((err) => {
    globalDbState.promise = null;
    globalDbState.connected = false;
    throw err;
  });

  return globalDbState.promise;
}

function getConnectionStatus() {
  const summary = getSafeMysqlSummary();
  const state = globalDbState.connected
    ? 'connected'
    : globalDbState.promise
    ? 'connecting'
    : 'disconnected';
  return {
    state,
    connected: Boolean(globalDbState.connected),
    database: summary.database,
    provider: 'mysql',
    environment: summary.environment,
    host: summary.host,
    port: summary.port,
    sslEnabled: summary.sslEnabled,
  };
}

function requireDbMiddleware(req, res, next) {
  if (req.path === '/health') return next();
  connectDB()
    .then(() => next())
    .catch(() =>
      res.status(503).json({
        error: 'MySQL database is currently unreachable. Verify database configuration and server connectivity.',
      })
    );
}

function startServiceWithDb({ app, port, serviceName, onConnected }) {
  let didRunOnConnected = false;
  let timer = null;

  const tryConnect = async () => {
    try {
      await connectDB();
      if (onConnected && !didRunOnConnected) {
        didRunOnConnected = true;
        await onConnected();
      }
    } catch (err) {
      console.warn(`[${serviceName}] Waiting for MySQL database (retrying in 5s):`, err.message);
      if (!timer) {
        timer = setTimeout(() => {
          timer = null;
          tryConnect();
        }, 5000);
      }
    }
  };

  app.listen(port, () => {
    console.log(`${serviceName} running on http://localhost:${port}`);
    tryConnect();
  });
}

async function disconnectDB() {
  globalDbState.promise = null;
  globalDbState.connected = false;
  globalDbState.key = null;
  await closeMysqlPool();
}

module.exports = {
  connectDB,
  disconnectDB,
  getConnectionStatus,
  getPool,
  pingMysql,
  query,
  withTransaction,
  resolveMysqlConfig,
  requireDbMiddleware,
  startServiceWithDb,
};
