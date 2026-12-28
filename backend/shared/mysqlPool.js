const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');
const mysql = require('mysql2/promise');

/**
 * Loads backend environment variables without overwriting runtime variables
 * injected by GoDaddy Airo or the shell.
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

const globalMysqlCache =
  global.__skMysqlCache || (global.__skMysqlCache = { pool: null, key: null });

function pickFirstEnv(keys) {
  for (const key of keys) {
    const val = process.env[key];
    if (val !== undefined && String(val).trim() !== '') {
      return String(val).trim();
    }
  }
  return '';
}

function parseBoolEnv(raw, defaultValue) {
  if (raw === undefined || raw === null || String(raw).trim() === '') return defaultValue;
  const norm = String(raw).trim().toLowerCase();
  if (['1', 'true', 'yes', 'required', 'on'].includes(norm)) return true;
  if (['0', 'false', 'no', 'off'].includes(norm)) return false;
  return defaultValue;
}

function parseSslModeEnv(raw) {
  if (raw === undefined || raw === null || String(raw).trim() === '') return undefined;
  const norm = String(raw).trim().toLowerCase();
  if (['1', 'true', 'yes', 'required', 'preferred', 'verify_ca', 'verify_identity', 'on'].includes(norm)) {
    return true;
  }
  if (['0', 'false', 'no', 'disabled', 'off'].includes(norm)) {
    return false;
  }
  return undefined;
}

function parseDsnFallback(suffix = '') {
  const rawDsn = pickFirstEnv([
    ...(suffix ? [`MYSQL_URL${suffix}`] : []),
    'MYSQL_URL',
    ...(suffix ? [`DB_URL${suffix}`] : []),
    'DB_URL',
    'DATABASE_URL',
  ]);
  if (!rawDsn || !/^mysql2?:\/\//i.test(rawDsn)) return null;
  try {
    const u = new URL(rawDsn);
    const sslParam =
      u.searchParams.get('ssl') ||
      u.searchParams.get('ssl-mode') ||
      u.searchParams.get('sslmode') ||
      '';
    return {
      host: u.hostname || '',
      port: u.port ? Number.parseInt(u.port, 10) : 3306,
      database: u.pathname ? u.pathname.replace(/^\//, '') : '',
      user: u.username ? decodeURIComponent(u.username) : '',
      password: u.password ? decodeURIComponent(u.password) : '',
      sslRequested: Boolean(
        sslParam && !['false', '0', 'disabled', 'off', 'no'].includes(sslParam.toLowerCase())
      ),
    };
  } catch {
    return null;
  }
}

function resolveSslOptions(dsnSslRequested, suffix = '') {
  const rawSsl = pickFirstEnv([
    ...(suffix ? [`MYSQL_SSL${suffix}`] : []),
    'MYSQL_SSL',
    ...(suffix ? [`MYSQL_SSL_MODE${suffix}`] : []),
    'MYSQL_SSL_MODE',
    ...(suffix ? [`DB_SSL${suffix}`] : []),
    'DB_SSL',
    ...(suffix ? [`DB_SSL_MODE${suffix}`] : []),
    'DB_SSL_MODE',
  ]);
  const parsedMode = rawSsl ? parseSslModeEnv(rawSsl) : undefined;
  const useSsl = parsedMode !== undefined ? parsedMode : Boolean(dsnSslRequested);
  if (!useSsl) return undefined;

  const rejectUnauthorized = parseBoolEnv(
    pickFirstEnv([
      ...(suffix ? [`MYSQL_SSL_REJECT_UNAUTHORIZED${suffix}`] : []),
      'MYSQL_SSL_REJECT_UNAUTHORIZED',
      ...(suffix ? [`DB_SSL_REJECT_UNAUTHORIZED${suffix}`] : []),
      'DB_SSL_REJECT_UNAUTHORIZED',
    ]),
    true
  );
  const sslOpts = { rejectUnauthorized };

  const caPath = pickFirstEnv([
    ...(suffix ? [`MYSQL_SSL_CA_PATH${suffix}`] : []),
    'MYSQL_SSL_CA_PATH',
    ...(suffix ? [`DB_SSL_CA_PATH${suffix}`] : []),
    'DB_SSL_CA_PATH',
  ]);
  if (caPath && fs.existsSync(caPath)) {
    sslOpts.ca = fs.readFileSync(caPath, 'utf8');
  }
  return sslOpts;
}

/**
 * Resolves MySQL connection configuration without logging or returning secrets
 * outside the returned config object.
 * Priority: MYSQL_<KEY>_(PROD|DEV) -> MYSQL_<KEY> -> DB_<KEY>_(PROD|DEV) -> DB_<KEY> -> DSN URL.
 */
function resolveMysqlConfig() {
  const isProd = process.env.NODE_ENV === 'production';
  const suffix = isProd ? '_PROD' : '_DEV';
  const dsn = parseDsnFallback(suffix);

  const host =
    pickFirstEnv([`MYSQL_HOST${suffix}`, 'MYSQL_HOST', `DB_HOST${suffix}`, 'DB_HOST']) ||
    dsn?.host ||
    '';
  const portRaw = pickFirstEnv([`MYSQL_PORT${suffix}`, 'MYSQL_PORT', `DB_PORT${suffix}`, 'DB_PORT']);
  const parsedPort = portRaw ? Number.parseInt(portRaw, 10) : dsn?.port || 3306;
  const database =
    pickFirstEnv([
      `MYSQL_DATABASE${suffix}`,
      'MYSQL_DATABASE',
      `MYSQL_DB_NAME${suffix}`,
      'MYSQL_DB_NAME',
      `DB_NAME${suffix}`,
      'DB_NAME',
      `DB_DATABASE${suffix}`,
      'DB_DATABASE',
    ]) ||
    dsn?.database ||
    (isProd ? 'sk_keycode_prod' : 'sk_keycode_dev');
  const user =
    pickFirstEnv([`MYSQL_USER${suffix}`, 'MYSQL_USER', `DB_USER${suffix}`, 'DB_USER']) ||
    dsn?.user ||
    '';
  const password =
    pickFirstEnv([`MYSQL_PASSWORD${suffix}`, 'MYSQL_PASSWORD', `DB_PASSWORD${suffix}`, 'DB_PASSWORD']) ||
    dsn?.password ||
    '';

  const limitRaw = pickFirstEnv([
    `MYSQL_CONNECTION_LIMIT${suffix}`,
    'MYSQL_CONNECTION_LIMIT',
    `DB_CONNECTION_LIMIT${suffix}`,
    'DB_CONNECTION_LIMIT',
  ]);
  const parsedLimit = limitRaw ? Number.parseInt(limitRaw, 10) : isProd ? 15 : 8;
  const connectionLimit = Number.isFinite(parsedLimit) && parsedLimit >= 1 ? Math.min(parsedLimit, 50) : 10;

  return {
    host,
    port: Number.isFinite(parsedPort) && parsedPort > 0 ? parsedPort : 3306,
    database,
    user,
    password,
    ssl: resolveSslOptions(dsn?.sslRequested, suffix),
    connectionLimit,
    isProd,
  };
}

function isMysqlConfigured(cfg = resolveMysqlConfig()) {
  return Boolean(cfg.host && cfg.user && cfg.database);
}

function getSafeMysqlSummary(cfg = resolveMysqlConfig()) {
  return {
    provider: 'mysql',
    host: cfg.host || null,
    port: cfg.port,
    database: cfg.database || null,
    sslEnabled: Boolean(cfg.ssl),
    connectionLimit: cfg.connectionLimit,
    environment: cfg.isProd ? 'production' : 'development',
    configured: isMysqlConfigured(cfg),
  };
}

/**
 * Returns the single shared mysql2/promise connection pool for this Node process.
 */
function getPool() {
  const cfg = resolveMysqlConfig();
  if (!cfg.host || !cfg.user || !cfg.database) {
    throw new Error(
      'MySQL configuration is incomplete. Set MYSQL_HOST, MYSQL_PORT, MYSQL_DATABASE, MYSQL_USER, and MYSQL_PASSWORD (or DB_HOST, DB_PORT, DB_NAME, DB_USER, and DB_PASSWORD).'
    );
  }

  const cacheKey = `${cfg.host}:${cfg.port}:${cfg.database}:${cfg.user}:${cfg.isProd}:${Boolean(cfg.ssl)}:${
    cfg.ssl ? Boolean(cfg.ssl.rejectUnauthorized) : 'none'
  }`;
  if (globalMysqlCache.pool && globalMysqlCache.key === cacheKey) {
    return globalMysqlCache.pool;
  }

  const pool = mysql.createPool({
    host: cfg.host,
    port: cfg.port,
    database: cfg.database,
    user: cfg.user,
    password: cfg.password,
    ssl: cfg.ssl,
    waitForConnections: true,
    connectionLimit: cfg.connectionLimit,
    maxIdle: Math.min(cfg.connectionLimit, 5),
    idleTimeout: 60000,
    enableKeepAlive: true,
    keepAliveInitialDelay: 10000,
    connectTimeout: 15000,
    charset: 'utf8mb4',
    timezone: 'Z',
    multipleStatements: false,
  });

  // Ensure server-side NOW(), DEFAULT CURRENT_TIMESTAMP(3), and ON UPDATE CURRENT_TIMESTAMP(3)
  // always execute in UTC regardless of host OS timezone (e.g., Windows IST vs Airo UTC).
  pool.on('connection', (rawConn) => {
    rawConn.query("SET time_zone = '+00:00'");
  });

  globalMysqlCache.pool = pool;
  globalMysqlCache.key = cacheKey;
  return pool;
}

/**
 * Opens a short-lived direct connection for migration commands (optionally without selecting a DB yet).
 */
async function createMigrationConnection({ includeDatabase = true } = {}) {
  const cfg = resolveMysqlConfig();
  if (!cfg.host || !cfg.user) {
    throw new Error(
      'MySQL configuration is incomplete. Set MYSQL_HOST, MYSQL_PORT, MYSQL_USER, and MYSQL_PASSWORD (or DB_HOST, DB_PORT, DB_USER, and DB_PASSWORD).'
    );
  }
  const conn = await mysql.createConnection({
    host: cfg.host,
    port: cfg.port,
    ...(includeDatabase && cfg.database ? { database: cfg.database } : {}),
    user: cfg.user,
    password: cfg.password,
    ssl: cfg.ssl,
    connectTimeout: 15000,
    charset: 'utf8mb4',
    timezone: 'Z',
    multipleStatements: false,
  });
  await conn.query("SET time_zone = '+00:00'");
  return conn;
}

async function pingMysql() {
  const pool = getPool();
  const [rows] = await pool.query('SELECT 1 AS ok');
  return Boolean(rows && rows[0] && rows[0].ok === 1);
}

async function query(sql, params = []) {
  const pool = getPool();
  const [rows] = await pool.execute(sql, params);
  return rows;
}

async function withTransaction(fn) {
  const pool = getPool();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (err) {
    try {
      await conn.rollback();
    } catch {
      // ignore rollback failure after primary error
    }
    throw err;
  } finally {
    conn.release();
  }
}

async function closeMysqlPool() {
  const pool = globalMysqlCache.pool;
  globalMysqlCache.pool = null;
  globalMysqlCache.key = null;
  if (pool) {
    await pool.end();
  }
}

module.exports = {
  loadBackendEnv,
  resolveMysqlConfig,
  isMysqlConfigured,
  getSafeMysqlSummary,
  getPool,
  createMigrationConnection,
  pingMysql,
  query,
  withTransaction,
  closeMysqlPool,
  mysql,
};
