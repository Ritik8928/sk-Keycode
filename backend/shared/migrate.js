#!/usr/bin/env node
/**
 * Idempotent, versioned SQL migration runner for SK KeyCode (MySQL 8.0).
 *
 * Modes:
 *   node backend/shared/migrate.js            Apply pending SQL migrations
 *   node backend/shared/migrate.js --status   Inspect applied vs. pending migrations
 *   node backend/shared/migrate.js --dry-run  Parse & validate SQL files offline without DB connection
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const {
  resolveMysqlConfig,
  getSafeMysqlSummary,
  createMigrationConnection,
} = require('./mysqlPool');

const MIGRATIONS_DIR = path.join(__dirname, 'migrations');
const MIGRATION_FILE_RE = /^(\d+)_(.+)\.sql$/i;

const ENSURE_MIGRATIONS_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS _schema_migrations (
  version VARCHAR(64) NOT NULL,
  name VARCHAR(255) NOT NULL,
  checksum_sha256 CHAR(64) NOT NULL,
  applied_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (version)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
`.trim();

/**
 * Splits a SQL script into individual statements while respecting quoted strings and comments.
 */
function splitSqlStatements(sql) {
  const statements = [];
  let buf = '';
  let quote = null;
  let inLineComment = false;
  let inBlockComment = false;

  for (let i = 0; i < sql.length; i += 1) {
    const ch = sql[i];
    const next = sql[i + 1];

    if (inLineComment) {
      if (ch === '\n') inLineComment = false;
      continue;
    }
    if (inBlockComment) {
      if (ch === '*' && next === '/') {
        inBlockComment = false;
        i += 1;
      }
      continue;
    }
    if (quote) {
      buf += ch;
      if (ch === '\\' && quote !== '`') {
        if (next !== undefined) {
          buf += next;
          i += 1;
        }
        continue;
      }
      if (ch === quote) {
        if (next === quote) {
          buf += next;
          i += 1;
        } else {
          quote = null;
        }
      }
      continue;
    }

    if (ch === '-' && next === '-' && (sql[i + 2] === ' ' || sql[i + 2] === '\t' || sql[i + 2] === '\r' || sql[i + 2] === '\n')) {
      inLineComment = true;
      i += 1;
      continue;
    }
    if (ch === '/' && next === '*') {
      inBlockComment = true;
      i += 1;
      continue;
    }
    if (ch === '\'' || ch === '"' || ch === '`') {
      quote = ch;
      buf += ch;
      continue;
    }
    if (ch === ';') {
      const trimmed = buf.trim();
      if (trimmed) statements.push(trimmed);
      buf = '';
      continue;
    }
    buf += ch;
  }

  const tail = buf.trim();
  if (tail) statements.push(tail);
  return statements;
}

function loadMigrationFiles() {
  if (!fs.existsSync(MIGRATIONS_DIR)) {
    throw new Error(`Migrations directory not found: ${MIGRATIONS_DIR}`);
  }
  const files = fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((f) => MIGRATION_FILE_RE.test(f))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

  return files.map((fileName) => {
    const match = fileName.match(MIGRATION_FILE_RE);
    const fullPath = path.join(MIGRATIONS_DIR, fileName);
    const content = fs.readFileSync(fullPath, 'utf8');
    const checksum = crypto.createHash('sha256').update(content, 'utf8').digest('hex');
    const statements = splitSqlStatements(content);
    const tableNames = statements
      .map((s) => {
        const m = s.match(/CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?`?([a-zA-Z0-9_]+)`?/i);
        return m ? m[1] : null;
      })
      .filter(Boolean);

    return {
      version: match[1],
      name: fileName,
      fullPath,
      checksum,
      statements,
      tableNames,
    };
  });
}

function runDryRun() {
  const migrations = loadMigrationFiles();
  const configSummary = getSafeMysqlSummary();
  const tableSet = new Set();

  for (const m of migrations) {
    if (m.statements.length === 0) {
      throw new Error(`Migration ${m.name} contains zero executable SQL statements.`);
    }
    for (const tbl of m.tableNames) tableSet.add(tbl);
    console.log(
      `[Migrate:DryRun] ${m.name} | version=${m.version} | statements=${m.statements.length} | tables=${m.tableNames.length} | sha256=${m.checksum}`
    );
  }

  console.log(
    `[Migrate:DryRun] Summary: ${migrations.length} migration file(s), ${tableSet.size} application table(s) (+ _schema_migrations = ${tableSet.size + 1} total)`
  );
  console.log(`[Migrate:DryRun] Target config (redacted): ${JSON.stringify(configSummary)}`);
  return { migrations, tableCount: tableSet.size };
}

async function ensureDatabaseAndConnect() {
  const cfg = resolveMysqlConfig();
  if (!/^[a-zA-Z0-9_]+$/.test(cfg.database)) {
    throw new Error(`Unsafe MySQL database identifier: ${cfg.database}`);
  }

  let adminConn = null;
  try {
    adminConn = await createMigrationConnection({ includeDatabase: false });
    await adminConn.query(
      `CREATE DATABASE IF NOT EXISTS \`${cfg.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
  } catch (err) {
    if (err && (err.code === 'ER_DBACCESS_DENIED_ERROR' || err.code === 'ER_SPECIFIC_ACCESS_DENIED_ERROR')) {
      console.log(`[Migrate] Skipping CREATE DATABASE (pre-provisioned DB assumed): ${cfg.database}`);
    } else {
      throw err;
    }
  } finally {
    if (adminConn) await adminConn.end().catch(() => {});
  }

  const conn = await createMigrationConnection({ includeDatabase: true });
  await conn.query(ENSURE_MIGRATIONS_TABLE_SQL);
  return { conn, cfg };
}

async function getAppliedMigrations(conn) {
  const [rows] = await conn.query(
    'SELECT version, name, checksum_sha256, applied_at FROM _schema_migrations ORDER BY version ASC'
  );
  const map = new Map();
  for (const row of rows) {
    map.set(row.version, row);
  }
  return map;
}

async function runMigrate({ statusOnly = false } = {}) {
  const migrations = loadMigrationFiles();
  const { conn, cfg } = await ensureDatabaseAndConnect();

  try {
    const applied = await getAppliedMigrations(conn);

    for (const m of migrations) {
      const existing = applied.get(m.version);
      if (existing) {
        if (existing.checksum_sha256 !== m.checksum) {
          throw new Error(
            `Checksum mismatch for already-applied migration ${m.name} (expected ${existing.checksum_sha256}, found ${m.checksum}). Create a new numbered migration instead.`
          );
        }
        console.log(`[Migrate] [APPLIED] ${m.name} (applied_at=${new Date(existing.applied_at).toISOString()})`);
        continue;
      }

      if (statusOnly) {
        console.log(`[Migrate] [PENDING] ${m.name} (${m.statements.length} statements)`);
        continue;
      }

      console.log(`[Migrate] Applying ${m.name} (${m.statements.length} statements) to ${cfg.database}...`);
      for (const stmt of m.statements) {
        await conn.query(stmt);
      }

      await conn.execute(
        'INSERT INTO _schema_migrations (version, name, checksum_sha256) VALUES (?, ?, ?)',
        [m.version, m.name, m.checksum]
      );
      console.log(`[Migrate] [OK] Applied ${m.name}`);
    }

    const [tableRows] = await conn.query(
      'SELECT COUNT(*) AS tableCount FROM information_schema.tables WHERE table_schema = ?',
      [cfg.database]
    );
    const totalTables = tableRows[0]?.tableCount || 0;
    console.log(`[Migrate] Verified database "${cfg.database}" currently contains ${totalTables} table(s).`);
    return { totalTables, database: cfg.database };
  } finally {
    await conn.end();
  }
}

async function main() {
  const args = new Set(process.argv.slice(2));
  if (args.has('--dry-run')) {
    runDryRun();
    return;
  }
  const statusOnly = args.has('--status');
  await runMigrate({ statusOnly });
}

if (require.main === module) {
  main()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[Migrate] Failed:', err.message || err);
      process.exit(1);
    });
}

module.exports = {
  splitSqlStatements,
  loadMigrationFiles,
  runDryRun,
  runMigrate,
};
