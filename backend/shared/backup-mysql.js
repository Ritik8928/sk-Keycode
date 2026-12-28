#!/usr/bin/env node
/**
 * Creates a read-only SQL snapshot of the target MySQL database outside the Git repo
 * using mysqldump without exposing credentials in CLI arguments or stdout.
 *
 * Usage:
 *   node backend/shared/backup-mysql.js [--label=pre-import] [--out-dir=...]
 */
const { execFileSync } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { resolveMysqlConfig, getSafeMysqlSummary } = require('./mysqlPool');

const DEFAULT_MYSQLDUMP = 'C:\\Program Files\\MySQL\\MySQL Server 8.0\\bin\\mysqldump.exe';
const DEFAULT_OUT_DIR = path.resolve('d:/SK SuccessCode/backups');

function resolveMysqldumpBin() {
  if (process.env.MYSQLDUMP_BIN && fs.existsSync(process.env.MYSQLDUMP_BIN)) {
    return process.env.MYSQLDUMP_BIN;
  }
  if (fs.existsSync(DEFAULT_MYSQLDUMP)) return DEFAULT_MYSQLDUMP;
  return 'mysqldump';
}

function runMysqlBackup({ label = 'snapshot', outDir = DEFAULT_OUT_DIR } = {}) {
  const cfg = resolveMysqlConfig();
  if (!cfg.host || !cfg.user || !cfg.database) {
    throw new Error('MySQL configuration incomplete in .env; cannot run backup.');
  }

  fs.mkdirSync(outDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const safeLabel = String(label || 'snapshot').replace(/[^a-zA-Z0-9_-]/g, '-');
  const fileName = `mysql-${safeLabel}-${cfg.database}-${stamp}.sql`;
  const outPath = path.join(outDir, fileName);
  const shaPath = `${outPath}.sha256`;

  const args = [
    `--host=${cfg.host}`,
    `--port=${cfg.port}`,
    `--user=${cfg.user}`,
    '--single-transaction',
    '--routines',
    '--triggers',
    '--set-gtid-purged=OFF',
    '--default-character-set=utf8mb4',
    cfg.database,
  ];
  if (cfg.ssl) {
    args.unshift('--ssl-mode=REQUIRED');
  }

  const dumpBuf = execFileSync(resolveMysqldumpBin(), args, {
    env: { ...process.env, MYSQL_PWD: cfg.password },
    maxBuffer: 128 * 1024 * 1024,
  });

  fs.writeFileSync(outPath, dumpBuf);
  const sha256 = crypto.createHash('sha256').update(dumpBuf).digest('hex');
  fs.writeFileSync(shaPath, `${sha256}  ${fileName}\n`, 'utf8');

  const sqlText = dumpBuf.toString('utf8');
  const createCount = (sqlText.match(/CREATE TABLE/gi) || []).length;
  const insertCount = (sqlText.match(/INSERT INTO/gi) || []).length;

  return {
    backupPath: outPath,
    checksumPath: shaPath,
    bytes: dumpBuf.length,
    sha256,
    createTableStatements: createCount,
    insertStatements: insertCount,
    target: getSafeMysqlSummary(cfg),
  };
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const labelArg = args.find((a) => a.startsWith('--label='));
  const outArg = args.find((a) => a.startsWith('--out-dir='));
  try {
    const result = runMysqlBackup({
      label: labelArg ? labelArg.slice('--label='.length) : 'snapshot',
      outDir: outArg ? path.resolve(outArg.slice('--out-dir='.length)) : DEFAULT_OUT_DIR,
    });
    console.log(JSON.stringify(result, null, 2));
  } catch (err) {
    console.error('[MySQLBackup] Failed:', err.message || err);
    process.exit(1);
  }
}

module.exports = { runMysqlBackup };
