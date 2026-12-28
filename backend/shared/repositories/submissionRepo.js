const { getRunner, newRecordId, toIdString, emptyToNull, sanitizeLimit } = require('./common');

function mapSubmissionRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    userId: row.user_id,
    assignmentId: row.assignment_id,
    problemSlug: row.problem_slug || null,
    language: row.language || 'javascript',
    code: row.code || '',
    notes: row.notes || '',
    attachmentUrl: row.attachment_url || '',
    status: row.status || 'SUBMITTED',
    passedCount: Number(row.passed_count || 0),
    totalCount: Number(row.total_count || 0),
    runtimeMs: Number(row.runtime_ms || 0),
    score: row.score !== null && row.score !== undefined ? Number(row.score) : null,
    feedback: row.feedback || '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function createSubmission(
  {
    userId,
    assignmentId,
    problemSlug = null,
    language = 'javascript',
    code = '',
    notes = '',
    attachmentUrl = '',
    status = 'SUBMITTED',
    passedCount = 0,
    totalCount = 0,
    runtimeMs = 0,
    score = null,
    feedback = '',
  },
  conn = null
) {
  const id = newRecordId();
  const uid = toIdString(userId);
  const aid = toIdString(assignmentId);
  const db = getRunner(conn);

  await db.execute(
    `INSERT INTO submissions (
      id, user_id, assignment_id, problem_slug, language, code, notes, attachment_url,
      status, passed_count, total_count, runtime_ms, score, feedback
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      uid,
      aid,
      emptyToNull(problemSlug),
      String(language || 'javascript'),
      String(code || ''),
      String(notes || ''),
      String(attachmentUrl || ''),
      String(status || 'SUBMITTED'),
      Number(passedCount || 0),
      Number(totalCount || 0),
      Number(runtimeMs || 0),
      score ?? null,
      String(feedback || ''),
    ]
  );

  const [rows] = await db.execute('SELECT * FROM submissions WHERE id = ? LIMIT 1', [id]);
  return mapSubmissionRow(rows[0]);
}

async function findSubmissionsByUser(userId, limit = 30, conn = null) {
  const uid = toIdString(userId);
  if (!uid) return [];
  const safeLimit = sanitizeLimit(limit, 30, 100);
  const [rows] = await getRunner(conn).execute(
    `SELECT * FROM submissions WHERE user_id = ? ORDER BY created_at DESC LIMIT ${safeLimit}`,
    [uid]
  );
  return rows.map(mapSubmissionRow);
}

async function findSubmissionsByUserWithAssignment(userId, limit = 30, conn = null) {
  const uid = toIdString(userId);
  if (!uid) return [];
  const safeLimit = sanitizeLimit(limit, 30, 100);
  const [rows] = await getRunner(conn).execute(
    `SELECT s.*,
            a.slug AS assignment_slug,
            a.title AS assignment_title,
            a.difficulty AS assignment_difficulty
     FROM submissions s
     LEFT JOIN assignments a ON a.id = s.assignment_id
     WHERE s.user_id = ?
     ORDER BY s.created_at DESC
     LIMIT ${safeLimit}`,
    [uid]
  );

  return rows.map((r) => {
    const base = mapSubmissionRow(r);
    if (r.assignment_slug) {
      base.problem = {
        slug: r.assignment_slug,
        title: r.assignment_title,
        difficulty: r.assignment_difficulty,
      };
    }
    return base;
  });
}

async function findAcceptedProblemSlugsByUser(userId, conn = null) {
  const uid = toIdString(userId);
  if (!uid) return [];
  const [rows] = await getRunner(conn).execute(
    "SELECT DISTINCT problem_slug FROM submissions WHERE user_id = ? AND status = 'ACCEPTED' AND problem_slug IS NOT NULL",
    [uid]
  );
  return rows.map((r) => r.problem_slug).filter(Boolean);
}

async function hasAcceptedSubmissionForProblem(userId, problemSlug, conn = null) {
  const uid = toIdString(userId);
  const slug = emptyToNull(problemSlug);
  if (!uid || !slug) return false;
  const [rows] = await getRunner(conn).execute(
    "SELECT 1 FROM submissions WHERE user_id = ? AND problem_slug = ? AND status = 'ACCEPTED' LIMIT 1",
    [uid, slug]
  );
  return rows.length > 0;
}

module.exports = {
  mapSubmissionRow,
  createSubmission,
  findSubmissionsByUser,
  findSubmissionsByUserWithAssignment,
  findAcceptedProblemSlugsByUser,
  hasAcceptedSubmissionForProblem,
};
