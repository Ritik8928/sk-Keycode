const { withTransaction } = require('../mysqlPool');
const { getRunner, newRecordId, toIdString, toDateOrNull } = require('./common');

function mapChatSessionRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    sessionId: row.session_id,
    userId: row.user_id || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapChatMessageRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    _id: row.id,
    role: row.role,
    content: row.content,
    pageContext: row.page_context || '/',
    createdAt: row.created_at,
  };
}

async function findChatSessionBySessionId(sessionId, conn = null, { lock = false } = {}) {
  const cleanId = String(sessionId || '').trim();
  if (!cleanId) return null;
  const lockSql = lock && conn ? ' FOR UPDATE' : '';
  const [rows] = await getRunner(conn).execute(
    `SELECT * FROM chat_sessions WHERE session_id = ? LIMIT 1${lockSql}`,
    [cleanId]
  );
  return mapChatSessionRow(rows[0]);
}

async function loadMessagesForChatSession(chatSessionRowId, conn = null) {
  const [rows] = await getRunner(conn).execute(
    'SELECT * FROM chat_messages WHERE chat_session_id = ? ORDER BY sort_order ASC, created_at ASC',
    [toIdString(chatSessionRowId)]
  );
  return rows.map(mapChatMessageRow);
}

async function appendMessagesWithOwnership({ sessionId, reqUser, newMessages, assertOwnership }) {
  return withTransaction(async (conn) => {
    const cleanSid = String(sessionId || '').trim();
    let session = await findChatSessionBySessionId(cleanSid, conn, { lock: true });
    if (session && !assertOwnership(session, reqUser)) {
      const err = new Error('Forbidden chat session');
      err.statusCode = 403;
      throw err;
    }

    const reqUid = toIdString(reqUser?.userId);
    if (!session) {
      const id = newRecordId();
      await conn.execute(
        'INSERT INTO chat_sessions (id, session_id, user_id) VALUES (?, ?, ?)',
        [id, cleanSid, reqUid]
      );
      session = await findChatSessionBySessionId(cleanSid, conn);
    } else if (reqUid && session.userId !== reqUid) {
      await conn.execute('UPDATE chat_sessions SET user_id = ? WHERE id = ?', [reqUid, session.id]);
    }

    const [maxRows] = await conn.execute(
      'SELECT COALESCE(MAX(sort_order), -1) AS maxOrder FROM chat_messages WHERE chat_session_id = ?',
      [session.id]
    );
    let sortOrder = Number(maxRows[0]?.maxOrder ?? -1) + 1;

    for (const msg of newMessages || []) {
      const role = ['user', 'assistant', 'system'].includes(msg.role) ? msg.role : 'user';
      await conn.execute(
        `INSERT INTO chat_messages (id, chat_session_id, role, content, page_context, sort_order, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          newRecordId(),
          session.id,
          role,
          String(msg.content || ''),
          String(msg.pageContext || '/'),
          sortOrder,
          toDateOrNull(msg.createdAt, new Date()),
        ]
      );
      sortOrder += 1;
    }

    return session;
  });
}

async function deleteChatSessionBySessionId(sessionId, conn = null) {
  const cleanSid = String(sessionId || '').trim();
  if (!cleanSid) return 0;
  const [res] = await getRunner(conn).execute(
    'DELETE FROM chat_sessions WHERE session_id = ?',
    [cleanSid]
  );
  return res.affectedRows;
}

module.exports = {
  mapChatSessionRow,
  mapChatMessageRow,
  findChatSessionBySessionId,
  loadMessagesForChatSession,
  appendMessagesWithOwnership,
  deleteChatSessionBySessionId,
};
