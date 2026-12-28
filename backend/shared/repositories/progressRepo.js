const { withTransaction } = require('../mysqlPool');
const { getRunner, newRecordId, toIdString, emptyToNull } = require('./common');
const curriculumRepo = require('./curriculumRepo');
const submissionRepo = require('./submissionRepo');

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function calcNextStreak(doc) {
  const today = todayStr();
  if (doc.lastActiveDate === today) return doc.streakDays || 1;
  const prev = new Date(doc.lastActiveDate);
  const curr = new Date(today);
  const diffDays = Math.round((curr - prev) / (1000 * 60 * 60 * 24));
  return diffDays === 1 ? (doc.streakDays || 0) + 1 : 1;
}

function mapProgressStats(row) {
  if (!row) return null;
  return {
    id: row.id,
    userId: row.user_id,
    streakDays: Number(row.streak_days ?? 1),
    lastActiveDate: row.last_active_date,
    totalSolved: Number(row.total_solved || 0),
    totalNotesRead: Number(row.total_notes_read || 0),
    xp: Number(row.xp || 0),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function ensureProgressStatsRow(conn, userId, { lock = false } = {}) {
  const uid = toIdString(userId);
  const selectSql = lock
    ? 'SELECT * FROM student_progress WHERE user_id = ? LIMIT 1 FOR UPDATE'
    : 'SELECT * FROM student_progress WHERE user_id = ? LIMIT 1';
  let [rows] = await conn.execute(selectSql, [uid]);
  if (rows.length === 0) {
    await conn.execute(
      `INSERT IGNORE INTO student_progress (id, user_id, streak_days, last_active_date, total_solved, total_notes_read, xp)
       VALUES (?, ?, 1, ?, 0, 0, 0)`,
      [newRecordId(), uid, todayStr()]
    );
    [rows] = await conn.execute(selectSql, [uid]);
  }
  return mapProgressStats(rows[0]);
}

async function loadProgressBundle(userId, externalConn = null) {
  const uid = toIdString(userId);
  if (!uid) return null;

  const loadWith = async (conn) => {
    const stats = await ensureProgressStatsRow(conn, uid, { lock: false });
    const [lessonRows] = await conn.execute(
      'SELECT * FROM completed_lessons WHERE user_id = ? ORDER BY completed_at ASC',
      [uid]
    );
    const [problemRows] = await conn.execute(
      'SELECT * FROM solved_problems WHERE user_id = ? ORDER BY solved_at ASC',
      [uid]
    );
    const [actRows] = await conn.execute(
      'SELECT * FROM progress_activities WHERE user_id = ? ORDER BY created_at DESC LIMIT 20',
      [uid]
    );

    return {
      ...stats,
      completedLessons: lessonRows.map((r) => ({
        id: r.id,
        subjectSlug: r.subject_slug,
        topicSlug: r.topic_slug,
        lessonId: r.lesson_id || null,
        completedAt: r.completed_at,
      })),
      solvedProblems: problemRows.map((r) => ({
        id: r.id,
        problemSlug: r.problem_slug,
        difficulty: r.difficulty || 'Medium',
        solvedAt: r.solved_at,
      })),
      activities: actRows.map((r) => ({
        id: r.id,
        type: r.type,
        title: r.title,
        xpEarned: Number(r.xp_earned ?? 10),
        createdAt: r.created_at,
      })),
    };
  };

  if (externalConn) return loadWith(externalConn);
  return loadWith(getRunner(null));
}

async function updateTotalSolved(userId, totalSolved, conn = null) {
  await getRunner(conn).execute(
    'UPDATE student_progress SET total_solved = ? WHERE user_id = ?',
    [Number(totalSolved || 0), toIdString(userId)]
  );
}

async function listAllProgressOverview(conn = null) {
  const [rows] = await getRunner(conn).execute(
    'SELECT user_id, xp, streak_days, total_notes_read, total_solved, last_active_date FROM student_progress ORDER BY xp DESC'
  );
  return rows.map((r) => ({
    userId: r.user_id,
    xp: Number(r.xp || 0),
    streakDays: Number(r.streak_days ?? 1),
    totalNotesRead: Number(r.total_notes_read || 0),
    totalSolved: Number(r.total_solved || 0),
    lastActiveDate: r.last_active_date,
  }));
}

async function recordNoteCompletionTx(userId, { subjectSlug, topicSlug, topicTitle }) {
  const uid = toIdString(userId);
  const subj = String(subjectSlug).trim();
  const topic = String(topicSlug).trim();

  return withTransaction(async (conn) => {
    const stats = await ensureProgressStatsRow(conn, uid, { lock: true });
    const [existing] = await conn.execute(
      'SELECT id FROM completed_lessons WHERE user_id = ? AND subject_slug = ? AND topic_slug = ? LIMIT 1',
      [uid, subj, topic]
    );
    if (existing.length > 0) {
      return { alreadyCompleted: true, bundle: await loadProgressBundle(uid, conn) };
    }

    const lessonId = await curriculumRepo.findLessonIdBySlugs(subj, topic, conn);
    await conn.execute(
      `INSERT INTO completed_lessons (id, user_id, subject_slug, topic_slug, lesson_id, completed_at)
       VALUES (?, ?, ?, ?, ?, UTC_TIMESTAMP(3))`,
      [newRecordId(), uid, subj, topic, lessonId]
    );
    await conn.execute(
      `INSERT INTO progress_activities (id, user_id, type, title, xp_earned, created_at)
       VALUES (?, ?, 'NOTE_COMPLETED', ?, 25, UTC_TIMESTAMP(3))`,
      [newRecordId(), uid, `Completed note: ${topicTitle || topic}`]
    );

    const nextStreak = calcNextStreak(stats);
    const today = todayStr();
    const nextXp = (stats.xp || 0) + 25;
    const nextNotes = (stats.totalNotesRead || 0) + 1;

    await conn.execute(
      `UPDATE student_progress
       SET streak_days = ?, last_active_date = ?, xp = ?, total_notes_read = ?
       WHERE user_id = ?`,
      [nextStreak, today, nextXp, nextNotes, uid]
    );

    return { alreadyCompleted: false, bundle: await loadProgressBundle(uid, conn) };
  });
}

async function recordProblemSolvedTx(userId, { problemSlug, problemTitle, difficulty = 'Medium' }) {
  const uid = toIdString(userId);
  const slug = String(problemSlug).trim();

  return withTransaction(async (conn) => {
    const stats = await ensureProgressStatsRow(conn, uid, { lock: true });
    const [existing] = await conn.execute(
      'SELECT id FROM solved_problems WHERE user_id = ? AND problem_slug = ? LIMIT 1',
      [uid, slug]
    );
    if (existing.length > 0) {
      return { alreadySolved: true, bundle: await loadProgressBundle(uid, conn) };
    }

    const accepted = await submissionRepo.hasAcceptedSubmissionForProblem(uid, slug, conn);
    if (!accepted) {
      const err = new Error(
        'An accepted submission in Challenges is required before recording problem completion.'
      );
      err.statusCode = 403;
      throw err;
    }

    const problemDoc = await curriculumRepo.findAssignmentBySlug(slug, {}, conn);
    const resolvedDifficulty = problemDoc?.difficulty || difficulty || 'Medium';
    const resolvedTitle = problemDoc?.title || problemTitle || slug;
    const xpMap = { Easy: 30, Medium: 60, Hard: 100, Difficult: 120 };
    const xp = xpMap[resolvedDifficulty] || 50;

    await conn.execute(
      `INSERT INTO solved_problems (id, user_id, problem_slug, difficulty, solved_at)
       VALUES (?, ?, ?, ?, UTC_TIMESTAMP(3))`,
      [newRecordId(), uid, slug, resolvedDifficulty]
    );
    await conn.execute(
      `INSERT INTO progress_activities (id, user_id, type, title, xp_earned, created_at)
       VALUES (?, ?, 'PROBLEM_SOLVED', ?, ?, UTC_TIMESTAMP(3))`,
      [newRecordId(), uid, `Solved: ${resolvedTitle} (${resolvedDifficulty})`, xp]
    );

    const nextStreak = calcNextStreak(stats);
    const today = todayStr();
    const nextXp = (stats.xp || 0) + xp;
    const nextSolved = (stats.totalSolved || 0) + 1;

    await conn.execute(
      `UPDATE student_progress
       SET streak_days = ?, last_active_date = ?, xp = ?, total_solved = ?
       WHERE user_id = ?`,
      [nextStreak, today, nextXp, nextSolved, uid]
    );

    return { alreadySolved: false, bundle: await loadProgressBundle(uid, conn) };
  });
}

module.exports = {
  todayStr,
  calcNextStreak,
  mapProgressStats,
  ensureProgressStatsRow,
  loadProgressBundle,
  updateTotalSolved,
  listAllProgressOverview,
  recordNoteCompletionTx,
  recordProblemSolvedTx,
};
