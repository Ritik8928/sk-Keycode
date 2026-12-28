const { getRunner, newRecordId, toIdString, sanitizeLimit } = require('./common');

function mapSnippetRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    language: row.language,
    code: row.code,
    stdin: row.stdin || '',
    output: row.output || '',
    executionTimeMs: row.execution_time_ms !== null && row.execution_time_ms !== undefined
      ? Number(row.execution_time_ms)
      : null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function listSnippetsByUserId(userId, limit = 30, conn = null) {
  const uid = toIdString(userId);
  if (!uid) return [];
  const safeLimit = sanitizeLimit(limit, 30, 100);
  const [rows] = await getRunner(conn).execute(
    `SELECT * FROM code_snippets WHERE user_id = ? ORDER BY updated_at DESC LIMIT ${safeLimit}`,
    [uid]
  );
  return rows.map(mapSnippetRow);
}

async function findSnippetById(id, conn = null) {
  const sid = toIdString(id);
  if (!sid) return null;
  const [rows] = await getRunner(conn).execute(
    'SELECT * FROM code_snippets WHERE id = ? LIMIT 1',
    [sid]
  );
  return mapSnippetRow(rows[0]);
}

async function createSnippet(
  { userId, title, language, code, stdin = '', output = '', executionTimeMs = null },
  conn = null
) {
  const id = newRecordId();
  const uid = toIdString(userId);
  const db = getRunner(conn);
  await db.execute(
    `INSERT INTO code_snippets (id, user_id, title, language, code, stdin, output, execution_time_ms)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      uid,
      String(title).trim(),
      String(language),
      String(code),
      stdin ?? '',
      output ?? '',
      executionTimeMs ?? null,
    ]
  );
  return findSnippetById(id, conn);
}

async function deleteSnippetById(id, conn = null) {
  const sid = toIdString(id);
  if (!sid) return 0;
  const [res] = await getRunner(conn).execute('DELETE FROM code_snippets WHERE id = ?', [sid]);
  return res.affectedRows;
}

module.exports = {
  mapSnippetRow,
  listSnippetsByUserId,
  findSnippetById,
  createSnippet,
  deleteSnippetById,
};
