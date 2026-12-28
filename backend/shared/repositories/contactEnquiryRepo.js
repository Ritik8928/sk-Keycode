const { withTransaction } = require('../mysqlPool');
const {
  getRunner,
  newRecordId,
  toIdString,
  emptyToNull,
  toDateOrNull,
  buildInPlaceholders,
} = require('./common');
const { escapeLikePattern } = require('./curriculumRepo');

const CANONICAL_ENQUIRY_STATUSES = ['PENDING', 'IN_PROGRESS', 'RESOLVED'];

function normalizeEnquiryStatus(status) {
  const value = String(status || '').trim().toUpperCase();
  if (value === 'NEW') return 'PENDING';
  if (value === 'CONTACTED') return 'IN_PROGRESS';
  if (value === 'CONVERTED' || value === 'CLOSED') return 'RESOLVED';
  if (CANONICAL_ENQUIRY_STATUSES.includes(value)) return value;
  return 'PENDING';
}

function getStatusQueryValues(status) {
  const canonical = normalizeEnquiryStatus(status);
  if (canonical === 'PENDING') return ['PENDING', 'NEW'];
  if (canonical === 'IN_PROGRESS') return ['IN_PROGRESS', 'CONTACTED'];
  return ['RESOLVED', 'CONVERTED', 'CLOSED'];
}

function mapContactMessageRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    userId: row.user_id || null,
    name: row.name,
    email: row.email,
    phone: row.phone || null,
    subject: row.subject,
    message: row.message,
    status: row.status || 'NEW',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapEnquiryRow(row, historyRows = []) {
  if (!row) return null;
  const status = normalizeEnquiryStatus(row.status);
  const subject = row.subject || row.course || 'General Enquiry';
  const course = row.course || row.subject || 'General Enquiry';
  const statusHistory =
    historyRows.length > 0
      ? historyRows.map((h) => ({
          status: normalizeEnquiryStatus(h.status),
          changedAt: h.changed_at || row.created_at,
          changedBy: h.changed_by || 'SYSTEM',
          note: h.note || '',
        }))
      : [
          {
            status,
            changedAt: row.updated_at || row.created_at,
            changedBy: 'SYSTEM',
            note: 'Enquiry recorded',
          },
        ];

  return {
    id: row.id,
    legacyContactMessageId: row.legacy_contact_message_id || null,
    name: row.name,
    email: row.email,
    phone: row.phone || '',
    subject,
    course,
    message: row.message,
    status,
    statusHistory,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function loadHistoryMapForEnquiries(enquiryIds, conn = null) {
  const map = new Map();
  if (!enquiryIds || enquiryIds.length === 0) return map;
  const ph = buildInPlaceholders(enquiryIds);
  const [rows] = await getRunner(conn).execute(
    `SELECT * FROM enquiry_status_history WHERE enquiry_id IN (${ph}) ORDER BY changed_at ASC, id ASC`,
    enquiryIds
  );
  for (const r of rows) {
    if (!map.has(r.enquiry_id)) map.set(r.enquiry_id, []);
    map.get(r.enquiry_id).push(r);
  }
  return map;
}

async function findRecentDuplicateContactMessage({ email, subject, message, sinceDate }, conn = null) {
  const [rows] = await getRunner(conn).execute(
    `SELECT * FROM contact_messages
     WHERE email = ? AND subject = ? AND message = ? AND created_at >= ?
     ORDER BY created_at DESC LIMIT 1`,
    [String(email).toLowerCase().trim(), String(subject).trim(), String(message).trim(), toDateOrNull(sinceDate)]
  );
  return mapContactMessageRow(rows[0]);
}

async function createContactMessage({ userId = null, name, email, phone = null, subject, message }, conn = null) {
  const id = newRecordId();
  const db = getRunner(conn);
  await db.execute(
    `INSERT INTO contact_messages (id, user_id, name, email, phone, subject, message, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'NEW')`,
    [
      id,
      toIdString(userId),
      String(name).trim(),
      String(email).toLowerCase().trim(),
      emptyToNull(phone),
      String(subject).trim(),
      String(message).trim(),
    ]
  );
  const [rows] = await db.execute('SELECT * FROM contact_messages WHERE id = ? LIMIT 1', [id]);
  return mapContactMessageRow(rows[0]);
}

async function listContactMessages(conn = null) {
  const [rows] = await getRunner(conn).execute(
    'SELECT * FROM contact_messages ORDER BY created_at DESC'
  );
  return rows.map(mapContactMessageRow);
}

async function findContactMessageById(id, conn = null, { lock = false } = {}) {
  const cid = toIdString(id);
  if (!cid) return null;
  const lockSql = lock && conn ? ' FOR UPDATE' : '';
  const [rows] = await getRunner(conn).execute(
    `SELECT * FROM contact_messages WHERE id = ? LIMIT 1${lockSql}`,
    [cid]
  );
  return mapContactMessageRow(rows[0]);
}

async function updateContactMessageStatus(id, status, conn = null) {
  const cid = toIdString(id);
  await getRunner(conn).execute('UPDATE contact_messages SET status = ? WHERE id = ?', [
    String(status),
    cid,
  ]);
  return findContactMessageById(cid, conn);
}

async function findRecentDuplicateEnquiry({ email, subject, message, sinceDate }, conn = null) {
  const [rows] = await getRunner(conn).execute(
    `SELECT * FROM enquiries
     WHERE email = ? AND subject = ? AND message = ? AND created_at >= ?
     ORDER BY created_at DESC LIMIT 1`,
    [String(email).toLowerCase().trim(), String(subject).trim(), String(message).trim(), toDateOrNull(sinceDate)]
  );
  if (!rows[0]) return null;
  const hMap = await loadHistoryMapForEnquiries([rows[0].id], conn);
  return mapEnquiryRow(rows[0], hMap.get(rows[0].id) || []);
}

async function findEnquiryById(id, conn = null, { lock = false } = {}) {
  const eid = toIdString(id);
  if (!eid) return null;
  const lockSql = lock && conn ? ' FOR UPDATE' : '';
  const [rows] = await getRunner(conn).execute(
    `SELECT * FROM enquiries WHERE id = ? LIMIT 1${lockSql}`,
    [eid]
  );
  if (!rows[0]) return null;
  const hMap = await loadHistoryMapForEnquiries([rows[0].id], conn);
  return mapEnquiryRow(rows[0], hMap.get(rows[0].id) || []);
}

async function findEnquiryByLegacyContactId(legacyContactMessageId, conn = null, { lock = false } = {}) {
  const cid = toIdString(legacyContactMessageId);
  if (!cid) return null;
  const lockSql = lock && conn ? ' FOR UPDATE' : '';
  const [rows] = await getRunner(conn).execute(
    `SELECT * FROM enquiries WHERE legacy_contact_message_id = ? LIMIT 1${lockSql}`,
    [cid]
  );
  if (!rows[0]) return null;
  const hMap = await loadHistoryMapForEnquiries([rows[0].id], conn);
  return mapEnquiryRow(rows[0], hMap.get(rows[0].id) || []);
}

async function createEnquiry(
  {
    legacyContactMessageId = null,
    name,
    email,
    phone = '',
    subject = '',
    course = 'General Enquiry',
    message,
    status = 'PENDING',
    history = [],
    createdAt = null,
    updatedAt = null,
  },
  externalConn = null
) {
  const run = async (conn) => {
    const id = newRecordId();
    const now = new Date();
    const createdTs = toDateOrNull(createdAt, now);
    const updatedTs = toDateOrNull(updatedAt, createdTs);

    await conn.execute(
      `INSERT INTO enquiries (
        id, legacy_contact_message_id, name, email, phone, subject, course, message, status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        toIdString(legacyContactMessageId),
        String(name).trim(),
        String(email).toLowerCase().trim(),
        String(phone || ''),
        String(subject || ''),
        String(course || 'General Enquiry'),
        String(message).trim(),
        normalizeEnquiryStatus(status),
        createdTs,
        updatedTs,
      ]
    );

    const histItems =
      Array.isArray(history) && history.length > 0
        ? history
        : [
            {
              status: normalizeEnquiryStatus(status),
              changedAt: createdTs,
              changedBy: 'SYSTEM',
              note: 'Enquiry submitted',
            },
          ];

    for (const h of histItems) {
      await conn.execute(
        `INSERT INTO enquiry_status_history (enquiry_id, status, changed_at, changed_by, note)
         VALUES (?, ?, ?, ?, ?)`,
        [
          id,
          normalizeEnquiryStatus(h.status),
          toDateOrNull(h.changedAt, createdTs),
          String(h.changedBy || 'SYSTEM'),
          String(h.note || ''),
        ]
      );
    }

    return findEnquiryById(id, conn);
  };

  if (externalConn) return run(externalConn);
  return withTransaction(run);
}

async function ensureLegacyEnquiry(contactMessage, externalConn = null) {
  const run = async (conn) => {
    const existing = await findEnquiryByLegacyContactId(contactMessage.id, conn, { lock: true });
    if (existing) return existing;

    const initialStatus = contactMessage.status === 'RESOLVED' ? 'RESOLVED' : 'PENDING';
    return createEnquiry(
      {
        legacyContactMessageId: contactMessage.id,
        name: contactMessage.name,
        email: contactMessage.email,
        phone: contactMessage.phone || '',
        subject: contactMessage.subject || 'General Enquiry',
        course: contactMessage.subject || 'General Enquiry',
        message: contactMessage.message,
        status: initialStatus,
        history: [
          {
            status: initialStatus,
            changedAt: contactMessage.createdAt || new Date(),
            changedBy: 'APPLICANT',
            note: 'Contact enquiry submitted',
          },
        ],
        createdAt: contactMessage.createdAt,
        updatedAt: contactMessage.updatedAt,
      },
      conn
    );
  };

  if (externalConn) return run(externalConn);
  return withTransaction(run);
}

async function listEnquiries({ rawStatus = '', search = '', dateFrom = '', dateTo = '' } = {}, conn = null) {
  const conditions = [];
  const params = [];

  const statusUpper = String(rawStatus || '').trim().toUpperCase();
  if (statusUpper && statusUpper !== 'ALL') {
    const vals = getStatusQueryValues(statusUpper);
    conditions.push(`status IN (${buildInPlaceholders(vals)})`);
    params.push(...vals);
  }
  if (dateFrom) {
    const start = new Date(`${dateFrom}T00:00:00.000Z`);
    if (Number.isNaN(start.getTime())) {
      const err = new Error('Invalid start date');
      err.statusCode = 400;
      throw err;
    }
    conditions.push('created_at >= ?');
    params.push(start);
  }
  if (dateTo) {
    const end = new Date(`${dateTo}T23:59:59.999Z`);
    if (Number.isNaN(end.getTime())) {
      const err = new Error('Invalid end date');
      err.statusCode = 400;
      throw err;
    }
    conditions.push('created_at <= ?');
    params.push(end);
  }
  if (search) {
    const pattern = `%${escapeLikePattern(String(search).trim().toLowerCase())}%`;
    conditions.push(
      `(LOWER(name) LIKE ? ESCAPE '\\\\' OR LOWER(email) LIKE ? ESCAPE '\\\\' OR LOWER(phone) LIKE ? ESCAPE '\\\\' OR LOWER(subject) LIKE ? ESCAPE '\\\\' OR LOWER(course) LIKE ? ESCAPE '\\\\' OR LOWER(message) LIKE ? ESCAPE '\\\\')`
    );
    params.push(pattern, pattern, pattern, pattern, pattern, pattern);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const [rows] = await getRunner(conn).execute(
    `SELECT * FROM enquiries ${whereClause} ORDER BY created_at DESC`,
    params
  );
  const hMap = await loadHistoryMapForEnquiries(
    rows.map((r) => r.id),
    conn
  );
  return rows.map((r) => mapEnquiryRow(r, hMap.get(r.id) || []));
}

async function appendEnquiryStatusHistory(enquiryId, { status, changedAt, changedBy, note }, conn = null) {
  await getRunner(conn).execute(
    `INSERT INTO enquiry_status_history (enquiry_id, status, changed_at, changed_by, note)
     VALUES (?, ?, ?, ?, ?)`,
    [
      toIdString(enquiryId),
      normalizeEnquiryStatus(status),
      toDateOrNull(changedAt, new Date()),
      String(changedBy || 'SYSTEM'),
      String(note || ''),
    ]
  );
}

async function syncEnquiryStatusTx(enquiryId, { nextStatus, changedBy, note }) {
  return withTransaction(async (conn) => {
    const eid = toIdString(enquiryId);
    const [rawRows] = await conn.execute('SELECT * FROM enquiries WHERE id = ? LIMIT 1 FOR UPDATE', [eid]);
    if (!rawRows[0]) return null;
    const rawEnq = rawRows[0];
    const hMap = await loadHistoryMapForEnquiries([eid], conn);
    const existingHist = hMap.get(eid) || [];
    const previousStatus = normalizeEnquiryStatus(rawEnq.status);

    let changed = false;
    if (previousStatus !== nextStatus || note) {
      await conn.execute('UPDATE enquiries SET status = ? WHERE id = ?', [nextStatus, eid]);
      if (existingHist.length === 0) {
        await appendEnquiryStatusHistory(
          eid,
          {
            status: previousStatus,
            changedAt: rawEnq.created_at || new Date(),
            changedBy: 'SYSTEM',
            note: 'Initial enquiry logged',
          },
          conn
        );
      }
      await appendEnquiryStatusHistory(
        eid,
        {
          status: nextStatus,
          changedAt: new Date(),
          changedBy,
          note: note || `Status updated from ${previousStatus} to ${nextStatus}`,
        },
        conn
      );

      if (rawEnq.legacy_contact_message_id) {
        await conn.execute('UPDATE contact_messages SET status = ? WHERE id = ?', [
          nextStatus === 'RESOLVED' ? 'RESOLVED' : 'NEW',
          rawEnq.legacy_contact_message_id,
        ]);
      }
      changed = true;
    }

    const updated = await findEnquiryById(eid, conn);
    return { enquiry: updated, previousStatus, nextStatus, changed };
  });
}

async function syncLegacyContactMessagesOnStartup() {
  return withTransaction(async (conn) => {
    const [legacyMessages] = await conn.execute(
      'SELECT * FROM contact_messages ORDER BY created_at ASC'
    );
    for (const msg of legacyMessages) {
      await ensureLegacyEnquiry(mapContactMessageRow(msg), conn);
    }

    const [allEnquiries] = await conn.execute('SELECT * FROM enquiries');
    const hMap = await loadHistoryMapForEnquiries(
      allEnquiries.map((e) => e.id),
      conn
    );

    for (const enq of allEnquiries) {
      const normalized = normalizeEnquiryStatus(enq.status);
      const nextSubject = !enq.subject && enq.course ? enq.course : enq.subject;
      if (enq.status !== normalized || nextSubject !== enq.subject) {
        await conn.execute('UPDATE enquiries SET status = ?, subject = ? WHERE id = ?', [
          normalized,
          nextSubject,
          enq.id,
        ]);
      }
      const hist = hMap.get(enq.id) || [];
      if (hist.length === 0) {
        await appendEnquiryStatusHistory(
          enq.id,
          {
            status: normalized,
            changedAt: enq.created_at || new Date(),
            changedBy: 'SYSTEM',
            note: 'Initial enquiry record',
          },
          conn
        );
      }
    }
  });
}

module.exports = {
  CANONICAL_ENQUIRY_STATUSES,
  normalizeEnquiryStatus,
  getStatusQueryValues,
  mapContactMessageRow,
  mapEnquiryRow,
  findRecentDuplicateContactMessage,
  createContactMessage,
  listContactMessages,
  findContactMessageById,
  updateContactMessageStatus,
  findRecentDuplicateEnquiry,
  findEnquiryById,
  findEnquiryByLegacyContactId,
  createEnquiry,
  ensureLegacyEnquiry,
  listEnquiries,
  appendEnquiryStatusHistory,
  syncEnquiryStatusTx,
  syncLegacyContactMessagesOnStartup,
};
