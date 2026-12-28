#!/usr/bin/env node
/**
 * Post-import integrity verifier for local/target MySQL SK KeyCode database.
 * Checks expected row counts against the verified BSON EJSON backup merge plan,
 * verifies zero broken foreign keys, admin/student relationships, and bcryptjs compatibility
 * WITHOUT exposing passwords, hashes, or raw PII.
 */
const path = require('path');
const bcrypt = require('bcryptjs');
const {
  resolveMysqlConfig,
  getSafeMysqlSummary,
  getPool,
  closeMysqlPool,
} = require('./mysqlPool');
const {
  ALL_APP_TABLES,
  verifyAndLoadBackup,
  buildMergedDataset,
  verifyTargetMysqlPreconditions,
} = require('./import-from-backup');

const DEFAULT_BACKUP_DIR = path.resolve(
  'd:/SK SuccessCode/backups/mongo-backup-2026-12-28T11-04-38-596Z'
);

const FK_ORPHAN_CHECKS = [
  ['student_profiles', 'user_id', 'users', 'id', false],
  ['portfolios', 'user_id', 'users', 'id', false],
  ['portfolio_skills', 'portfolio_id', 'portfolios', 'id', false],
  ['portfolio_languages', 'portfolio_id', 'portfolios', 'id', false],
  ['portfolio_certificates', 'portfolio_id', 'portfolios', 'id', false],
  ['portfolio_education_details', 'portfolio_id', 'portfolios', 'id', false],
  ['projects', 'user_id', 'users', 'id', false],
  ['projects', 'portfolio_id', 'portfolios', 'id', true],
  ['course_batch_timings', 'course_id', 'courses', 'id', false],
  ['subjects', 'course_id', 'courses', 'id', true],
  ['lessons', 'subject_id', 'subjects', 'id', false],
  ['lessons', 'course_id', 'courses', 'id', true],
  ['assignments', 'course_id', 'courses', 'id', true],
  ['assignments', 'subject_id', 'subjects', 'id', true],
  ['assignments', 'created_by', 'users', 'id', true],
  ['submissions', 'user_id', 'users', 'id', false],
  ['submissions', 'assignment_id', 'assignments', 'id', false],
  ['student_progress', 'user_id', 'users', 'id', false],
  ['completed_lessons', 'user_id', 'users', 'id', false],
  ['completed_lessons', 'lesson_id', 'lessons', 'id', true],
  ['solved_problems', 'user_id', 'users', 'id', false],
  ['progress_activities', 'user_id', 'users', 'id', false],
  ['code_snippets', 'user_id', 'users', 'id', false],
  ['sessions', 'user_id', 'users', 'id', false],
  ['password_reset_tokens', 'user_id', 'users', 'id', false],
  ['admissions', 'submitted_by_user_id', 'users', 'id', true],
  ['contact_messages', 'user_id', 'users', 'id', true],
  ['enquiries', 'legacy_contact_message_id', 'contact_messages', 'id', true],
  ['enquiry_status_history', 'enquiry_id', 'enquiries', 'id', false],
  ['admin_activities', 'actor_user_id', 'users', 'id', true],
  ['chat_sessions', 'user_id', 'users', 'id', true],
  ['chat_messages', 'chat_session_id', 'chat_sessions', 'id', false],
  ['notifications', 'recipient_user_id', 'users', 'id', true],
  ['notifications', 'created_by', 'users', 'id', true],
  ['notification_reads', 'notification_id', 'notifications', 'id', false],
  ['notification_reads', 'user_id', 'users', 'id', false],
];

async function runVerification(backupDir = DEFAULT_BACKUP_DIR) {
  const { data, verification } = verifyAndLoadBackup(backupDir);
  const { tables, summary } = buildMergedDataset(data);

  const cfg = resolveMysqlConfig();
  const pool = getPool();

  try {
    const pre = await verifyTargetMysqlPreconditions(pool, cfg, { requireEmpty: false });

    // 1. Verify exact row counts on all 31 tables
    const countMismatches = [];
    const actualCounts = {};
    for (const tbl of ALL_APP_TABLES) {
      const [[row]] = await pool.query(`SELECT COUNT(*) AS c FROM \`${tbl}\``);
      const actual = Number(row.c);
      const expected = tables[tbl].length;
      actualCounts[tbl] = actual;
      if (actual !== expected) {
        countMismatches.push({ table: tbl, expected, actual });
      }
    }

    // 2. Verify zero orphan foreign keys across all 36 FK relationships
    const orphanErrors = [];
    for (const [childTbl, childCol, parentTbl, parentCol, nullable] of FK_ORPHAN_CHECKS) {
      const whereNull = nullable ? `c.\`${childCol}\` IS NOT NULL AND ` : '';
      const [[row]] = await pool.query(
        `SELECT COUNT(*) AS orphans FROM \`${childTbl}\` c LEFT JOIN \`${parentTbl}\` p ON c.\`${childCol}\` = p.\`${parentCol}\` WHERE ${whereNull}p.\`${parentCol}\` IS NULL`
      );
      if (Number(row.orphans) > 0) {
        orphanErrors.push({ childTbl, childCol, parentTbl, orphanCount: Number(row.orphans) });
      }
    }

    // 3. Verify canonical Admin, 7 students, and remapped FKs
    const [[adminRow]] = await pool.query(
      "SELECT id, student_id, admin_user_id, name, role, password_changed_at, password_hash FROM users WHERE role = 'ADMIN'"
    );
    const canonicalId = summary.adminMerge.canonicalAdminId;
    const [[adminFkCounts]] = await pool.query(
      `SELECT
        (SELECT COUNT(*) FROM assignments WHERE created_by = ?) AS assignmentsCreated,
        (SELECT COUNT(*) FROM notifications WHERE created_by = ?) AS notificationsCreated,
        (SELECT COUNT(*) FROM admin_activities WHERE actor_user_id = ?) AS adminActivities,
        (SELECT COUNT(*) FROM chat_sessions WHERE user_id = ?) AS adminChats`,
      [canonicalId, canonicalId, canonicalId, canonicalId]
    );

    // 4. Verify bcryptjs compatibility WITHOUT printing hashes or passwords
    const [allUserHashes] = await pool.query(
      'SELECT id, role, auth_provider, has_password, password_hash FROM users'
    );
    const bcryptChecks = [];
    for (const u of allUserHashes) {
      const hash = String(u.password_hash || '');
      const isBcryptPrefix = /^\$2[aby]\$\d{2}\$.{53}$/.test(hash);
      const rounds = isBcryptPrefix ? bcrypt.getRounds(hash) : 0;
      const compareRejectsWrong = isBcryptPrefix ? bcrypt.compareSync('__invalid_probe__', hash) === false : false;
      bcryptChecks.push({
        id: u.id,
        role: u.role,
        authProvider: u.auth_provider,
        validBcryptFormat: isBcryptPrefix,
        costRounds: rounds,
        compareRejectsProbe: compareRejectsWrong,
      });
    }

    let adminMatchesInitialEnvPw = null;
    if (process.env.ADMIN_INITIAL_PASSWORD && adminRow?.password_hash) {
      adminMatchesInitialEnvPw = bcrypt.compareSync(
        process.env.ADMIN_INITIAL_PASSWORD,
        adminRow.password_hash
      );
    }

    // 5. Verify contact_messages orphan repair & chat guests
    const [[contactCheck]] = await pool.query(
      'SELECT COUNT(*) AS total, SUM(CASE WHEN user_id IS NULL THEN 1 ELSE 0 END) AS nullUserIds FROM contact_messages'
    );
    const [[chatCheck]] = await pool.query(
      'SELECT COUNT(*) AS totalSessions, SUM(CASE WHEN user_id IS NULL THEN 1 ELSE 0 END) AS guestSessions FROM chat_sessions'
    );

    const passed = countMismatches.length === 0 && orphanErrors.length === 0 && bcryptChecks.every((b) => b.validBcryptFormat && b.compareRejectsProbe);

    return {
      passed,
      mysqlTarget: {
        summary: getSafeMysqlSummary(cfg),
        database: pre.meta.db,
        schemaVersion: pre.mig001.version,
      },
      backupVerification: verification,
      actualCounts,
      expectedCounts: summary.expectedCounts,
      countMismatches,
      orphanFkChecksRun: FK_ORPHAN_CHECKS.length,
      orphanErrors,
      adminCheck: {
        id: adminRow?.id || null,
        matchesCanonicalProdId: adminRow?.id === canonicalId,
        studentId: adminRow?.student_id || null,
        passwordChangedAt: adminRow?.password_changed_at ? new Date(adminRow.password_changed_at).toISOString() : null,
        matchesProdInitialEnvPassword: adminMatchesInitialEnvPw,
        remappedFks: adminFkCounts,
      },
      contactCheck: {
        total: Number(contactCheck.total || 0),
        nullUserIds: Number(contactCheck.nullUserIds || 0),
      },
      chatCheck: {
        totalSessions: Number(chatCheck.totalSessions || 0),
        guestSessions: Number(chatCheck.guestSessions || 0),
      },
      bcryptChecks,
    };
  } finally {
    await closeMysqlPool();
  }
}

if (require.main === module) {
  runVerification()
    .then((report) => {
      console.log(JSON.stringify(report, null, 2));
      process.exit(report.passed ? 0 : 1);
    })
    .catch((err) => {
      console.error('[Verify] Failed:', err.message || err);
      process.exit(1);
    });
}

module.exports = { runVerification, FK_ORPHAN_CHECKS };
