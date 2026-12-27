const path = require('path');
const fs = require('fs');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

/**
 * Load environment variables from service .env and workspace root .env
 * without overwriting variables already injected by the host runtime.
 */
function loadBackendEnv() {
  const isAuthStandalone =
    !require.main || (require.main.filename && require.main.filename.includes('auth-service'));
  const candidates = [
    path.resolve(process.cwd(), '.env'),
    path.resolve(__dirname, '..', '..', '.env'),
    ...(isAuthStandalone ? [path.resolve(__dirname, '..', 'auth-service', '.env')] : []),
  ];
  for (const envPath of candidates) {
    if (fs.existsSync(envPath)) {
      dotenv.config({ path: envPath, override: false });
    }
  }
}

loadBackendEnv();

const globalCache =
  global.__skMongoCache || (global.__skMongoCache = { conn: null, promise: null, uri: null });

function resolveMongoConfig() {
  const isProd = process.env.NODE_ENV === 'production';
  const rawUri = isProd
    ? process.env.MONGODB_URI_PROD || process.env.MONGODB_URI
    : process.env.MONGODB_URI_DEV || process.env.MONGODB_URI;

  const fallbackLocal = 'mongodb://127.0.0.1:27017/sk_keycode_dev';
  const uri = (rawUri && rawUri.trim()) || fallbackLocal;

  const explicitDbName =
    process.env.MONGODB_DB_NAME ||
    (isProd ? process.env.MONGODB_DB_NAME_PROD : process.env.MONGODB_DB_NAME_DEV);

  // If using localhost/skchat legacy default from chatbot-service, unify to sk_keycode_*
  const isLegacySkchat = /\/skchat(\?|$)/.test(uri);
  const defaultDbName = isProd ? 'sk_keycode_prod' : 'sk_keycode_dev';
  const dbName = explicitDbName || (isLegacySkchat ? defaultDbName : undefined);

  return { uri, dbName, isProd, isAtlas: uri.startsWith('mongodb+srv://') };
}

/**
 * Reusable singleton Mongoose connection with connection pooling.
 * Avoids opening duplicate connections across hot reloads or shared imports.
 */
async function connectDB() {
  if (globalCache.conn && mongoose.connection.readyState === 1) {
    return globalCache.conn;
  }

  const { uri, dbName, isProd, isAtlas } = resolveMongoConfig();

  if (globalCache.promise && globalCache.uri === uri) {
    return globalCache.promise;
  }

  mongoose.set('strictQuery', true);

  const options = {
    maxPoolSize: isProd ? 15 : 8,
    minPoolSize: 1,
    serverSelectionTimeoutMS: 25000,
    connectTimeoutMS: 25000,
    socketTimeoutMS: 45000,
    family: 4,
    retryWrites: true,
    w: 'majority',
  };
  if (dbName) {
    options.dbName = dbName;
  }

  globalCache.uri = uri;
  globalCache.promise = (async () => {
    let lastErr;
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const m = await mongoose.connect(uri, options);
        globalCache.conn = m;
        const hostInfo = isAtlas ? 'MongoDB Atlas' : m.connection.host;
        console.log(
          `[MongoDB] Connected (${hostInfo} | db=${m.connection.name} | env=${isProd ? 'production' : 'development'})`
        );
        return m;
      } catch (err) {
        lastErr = err;
        if (attempt < 3) {
          await new Promise((r) => setTimeout(r, attempt * 1000));
        }
      }
    }
    throw lastErr;
  })().catch((err) => {
    globalCache.promise = null;
    throw err;
  });

  return globalCache.promise;
}

function getConnectionStatus() {
  const states = ['disconnected', 'connected', 'connecting', 'disconnecting'];
  const { isAtlas, isProd } = resolveMongoConfig();
  return {
    state: states[mongoose.connection.readyState] || 'unknown',
    connected: mongoose.connection.readyState === 1,
    database: mongoose.connection.name || null,
    provider: isAtlas ? 'mongodb-atlas' : 'mongodb',
    environment: isProd ? 'production' : 'development',
  };
}

function requireDbMiddleware(req, res, next) {
  if (req.path === '/health') return next();
  connectDB()
    .then(() => next())
    .catch(() =>
      res.status(503).json({
        error:
          'MongoDB Atlas database is currently unreachable. Please whitelist your active IP (or 0.0.0.0/0) in Atlas Network Access.',
      })
    );
}

function startServiceWithMongo({ app, port, serviceName, onConnected }) {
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
      console.warn(`[${serviceName}] Waiting for MongoDB Atlas (retrying in 5s):`, err.message);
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
  globalCache.promise = null;
  globalCache.conn = null;
  globalCache.uri = null;
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

module.exports = {
  connectDB,
  disconnectDB,
  getConnectionStatus,
  resolveMongoConfig,
  requireDbMiddleware,
  startServiceWithMongo,
  mongoose,
};
