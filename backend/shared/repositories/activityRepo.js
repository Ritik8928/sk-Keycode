const { getRunner, newRecordId, toIdString, sanitizeLimit } = require('./common');

function mapActivityRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    _id: row.id,
    type: row.type,
    description: row.description,
    relatedRecordId: row.related_record_id,
    actorUserId: row.actor_user_id || null,
    actorRole: row.actor_role || 'SYSTEM',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function createActivity(
  { type, description, relatedRecordId, actorUserId = null, actorRole = 'SYSTEM' },
  conn = null
) {
  const id = newRecordId();
  const db = getRunner(conn);
  const actorId = toIdString(actorUserId);
  const role = ['STUDENT', 'ADMIN', 'SYSTEM'].includes(actorRole) ? actorRole : 'SYSTEM';

  await db.execute(
    `INSERT INTO admin_activities (id, type, description, related_record_id, actor_user_id, actor_role)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      id,
      String(type),
      String(description || '').trim(),
      String(relatedRecordId),
      actorId,
      role,
    ]
  );

  const [rows] = await db.execute('SELECT * FROM admin_activities WHERE id = ? LIMIT 1', [id]);
  return mapActivityRow(rows[0]);
}

async function listRecentActivities(limit = 12, conn = null) {
  const safeLimit = sanitizeLimit(limit, 12, 100);
  const [rows] = await getRunner(conn).execute(
    `SELECT * FROM admin_activities ORDER BY created_at DESC, id DESC LIMIT ${safeLimit}`
  );
  return rows.map(mapActivityRow);
}

module.exports = {
  mapActivityRow,
  createActivity,
  listRecentActivities,
};
