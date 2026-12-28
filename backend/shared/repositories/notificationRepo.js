const {
  getRunner,
  newRecordId,
  emptyToNull,
  toIdString,
  sanitizeLimit,
  parseJsonSafe,
} = require('./common');

function mapNotificationRow(row) {
  if (!row) return null;
  const metadata = parseJsonSafe(row.metadata_json, {});
  return {
    id: row.id,
    _id: row.id,
    recipientUserId: row.recipient_user_id || null,
    recipientEmail: row.recipient_email || null,
    audience: row.audience || 'USER',
    type: row.type,
    title: row.title,
    message: row.message,
    priority: row.priority || 'NORMAL',
    metadata: metadata && typeof metadata === 'object' ? metadata : {},
    createdBy: row.created_by || null,
    isRead: row.is_read_by_viewer !== undefined ? Boolean(row.is_read_by_viewer) : undefined,
    readCount: row.read_count !== undefined ? Number(row.read_count || 0) : undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function normalizeVisibilityUser(reqUserOrFilter) {
  const userId = toIdString(reqUserOrFilter?.userId || reqUserOrFilter?.id || reqUserOrFilter);
  const email = emptyToNull(reqUserOrFilter?.email)?.toLowerCase() || null;
  return { userId, email };
}

function buildVisibilityWhereSql({ userId, email }) {
  if (email) {
    return {
      clause: `(n.audience = 'ALL_STUDENTS' OR (n.audience = 'USER' AND (n.recipient_user_id = ? OR LOWER(n.recipient_email) = ?)))`,
      params: [userId, email],
    };
  }
  return {
    clause: `(n.audience = 'ALL_STUDENTS' OR (n.audience = 'USER' AND n.recipient_user_id = ?))`,
    params: [userId],
  };
}

async function createNotification(
  {
    recipientUserId = null,
    recipientEmail = null,
    audience = 'USER',
    type,
    title,
    message,
    priority = 'NORMAL',
    metadata = {},
    createdBy = null,
  },
  conn = null
) {
  const id = newRecordId();
  const db = getRunner(conn);
  const recUid = toIdString(recipientUserId);
  const recEmail = emptyToNull(recipientEmail)?.toLowerCase() || null;
  const aud = audience === 'ALL_STUDENTS' ? 'ALL_STUDENTS' : 'USER';
  const pri = ['NORMAL', 'IMPORTANT', 'URGENT'].includes(priority) ? priority : 'NORMAL';
  const creatorId = toIdString(createdBy);

  await db.execute(
    `INSERT INTO notifications (
      id, recipient_user_id, recipient_email, audience, type, title, message, priority, metadata_json, created_by
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      recUid,
      recEmail,
      aud,
      String(type),
      String(title || '').trim(),
      String(message || '').trim(),
      pri,
      JSON.stringify(metadata && typeof metadata === 'object' ? metadata : {}),
      creatorId,
    ]
  );

  const [rows] = await db.execute('SELECT * FROM notifications WHERE id = ? LIMIT 1', [id]);
  return mapNotificationRow(rows[0]);
}

async function findVisibleNotificationsForUser(reqUser, { limit = 50 } = {}, conn = null) {
  const { userId, email } = normalizeVisibilityUser(reqUser);
  if (!userId) return [];
  const { clause, params } = buildVisibilityWhereSql({ userId, email });
  const safeLimit = sanitizeLimit(limit, 50, 200);

  const [rows] = await getRunner(conn).execute(
    `SELECT n.*,
            EXISTS(
              SELECT 1 FROM notification_reads nr
              WHERE nr.notification_id = n.id AND nr.user_id = ?
            ) AS is_read_by_viewer
     FROM notifications n
     WHERE ${clause}
     ORDER BY n.created_at DESC
     LIMIT ${safeLimit}`,
    [userId, ...params]
  );
  return rows.map(mapNotificationRow);
}

async function countUnreadForUser(reqUser, conn = null) {
  const { userId, email } = normalizeVisibilityUser(reqUser);
  if (!userId) return 0;
  const { clause, params } = buildVisibilityWhereSql({ userId, email });

  const [rows] = await getRunner(conn).execute(
    `SELECT COUNT(*) AS unreadCount
     FROM notifications n
     LEFT JOIN notification_reads nr ON nr.notification_id = n.id AND nr.user_id = ?
     WHERE ${clause} AND nr.notification_id IS NULL`,
    [userId, ...params]
  );
  return Number(rows[0]?.unreadCount || 0);
}

async function markNotificationReadForUser(notificationId, reqUser, conn = null) {
  const nid = toIdString(notificationId);
  const { userId, email } = normalizeVisibilityUser(reqUser);
  if (!nid || !userId) return null;
  const { clause, params } = buildVisibilityWhereSql({ userId, email });
  const db = getRunner(conn);

  const [found] = await db.execute(
    `SELECT n.* FROM notifications n WHERE n.id = ? AND ${clause} LIMIT 1`,
    [nid, ...params]
  );
  if (!found[0]) return null;

  await db.execute(
    'INSERT IGNORE INTO notification_reads (notification_id, user_id) VALUES (?, ?)',
    [nid, userId]
  );

  const mapped = mapNotificationRow(found[0]);
  mapped.isRead = true;
  return mapped;
}

async function markAllNotificationsReadForUser(reqUser, conn = null) {
  const { userId, email } = normalizeVisibilityUser(reqUser);
  if (!userId) return 0;
  const { clause, params } = buildVisibilityWhereSql({ userId, email });

  const [res] = await getRunner(conn).execute(
    `INSERT IGNORE INTO notification_reads (notification_id, user_id)
     SELECT n.id, ? FROM notifications n WHERE ${clause}`,
    [userId, ...params]
  );
  return res.affectedRows;
}

async function listAnnouncements(limit = 100, conn = null) {
  const safeLimit = sanitizeLimit(limit, 100, 500);
  const [rows] = await getRunner(conn).execute(
    `SELECT n.*, COUNT(nr.user_id) AS read_count
     FROM notifications n
     LEFT JOIN notification_reads nr ON nr.notification_id = n.id
     WHERE n.type = 'ANNOUNCEMENT'
     GROUP BY n.id
     ORDER BY n.created_at DESC
     LIMIT ${safeLimit}`
  );
  return rows.map(mapNotificationRow);
}

async function deleteAnnouncementById(id, conn = null) {
  const nid = toIdString(id);
  if (!nid) return 0;
  const [res] = await getRunner(conn).execute(
    "DELETE FROM notifications WHERE id = ? AND type = 'ANNOUNCEMENT'",
    [nid]
  );
  return res.affectedRows;
}

module.exports = {
  mapNotificationRow,
  normalizeVisibilityUser,
  buildVisibilityWhereSql,
  createNotification,
  findVisibleNotificationsForUser,
  countUnreadForUser,
  markNotificationReadForUser,
  markAllNotificationsReadForUser,
  listAnnouncements,
  deleteAnnouncementById,
};
