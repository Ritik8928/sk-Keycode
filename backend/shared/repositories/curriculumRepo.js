const { withTransaction } = require('../mysqlPool');
const {
  getRunner,
  newRecordId,
  toIdString,
  emptyToNull,
  toDateOrNull,
  dedupeStringsCI,
} = require('./common');

function escapeLikePattern(str) {
  return String(str || '').replace(/[\\%_]/g, (m) => `\\${m}`);
}

function mapCourseRow(row, batchTimings = []) {
  if (!row) return null;
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    category: row.category || 'Full Stack',
    description: row.description || '',
    level: row.level || 'Beginner to Pro',
    duration: row.duration || '12 Weeks',
    batchTimings,
    isPublished: Boolean(row.is_published),
    order: Number(row.sort_order || 0),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapSubjectRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    legacyId: row.legacy_id || null,
    courseId: row.course_id || null,
    slug: row.slug,
    name: row.name,
    category: row.category || 'Languages',
    description: row.description || '',
    icon: row.icon || 'Code2',
    color: row.color || '#6366f1',
    order: Number(row.sort_order || 0),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapLessonRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    legacyId: row.legacy_id || null,
    courseId: row.course_id || null,
    subjectId: row.subject_id,
    subjectSlug: row.subject_slug,
    slug: row.slug,
    title: row.title,
    difficulty: row.difficulty || 'Beginner',
    readTime: row.read_time || '10 min read',
    summary: row.summary || '',
    contentMarkdown: row.content_markdown,
    codeExample: row.code_example || '',
    language: row.language || 'javascript',
    order: Number(row.sort_order || 0),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapAssignmentRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    legacyId: row.legacy_id || null,
    courseId: row.course_id || null,
    subjectId: row.subject_id || null,
    slug: row.slug,
    title: row.title,
    difficulty: row.difficulty || 'Medium',
    category: row.category || 'Arrays',
    description: row.description,
    instructions: row.instructions || '',
    examplesJson: row.examples_json || '[]',
    constraints: row.constraints_text || '',
    starterCodeJson: row.starter_code_json || '{}',
    testCasesJson: row.test_cases_json || '[]',
    functionName: row.function_name || 'solve',
    hints: row.hints || '',
    dueDate: row.due_date || null,
    maxMarks: Number(row.max_marks ?? 100),
    isCodingChallenge: Boolean(row.is_coding_challenge),
    order: Number(row.sort_order || 0),
    createdBy: row.created_by || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function listCourses(conn = null) {
  const db = getRunner(conn);
  const [courseRows] = await db.execute(
    'SELECT * FROM courses ORDER BY sort_order ASC, created_at ASC'
  );
  if (courseRows.length === 0) return [];
  const [batchRows] = await db.execute(
    'SELECT course_id, batch_timing FROM course_batch_timings ORDER BY sort_order ASC, id ASC'
  );
  const batchesByCourse = new Map();
  for (const b of batchRows) {
    if (!batchesByCourse.has(b.course_id)) batchesByCourse.set(b.course_id, []);
    batchesByCourse.get(b.course_id).push(b.batch_timing);
  }
  return courseRows.map((c) => mapCourseRow(c, batchesByCourse.get(c.id) || []));
}

async function createCourse(
  { slug, title, category = 'Full Stack', description = '', level = 'Beginner to Pro', duration = '12 Weeks', batchTimings = ['Morning', 'Evening', 'Weekend'], order = 10 },
  externalConn = null
) {
  const run = async (conn) => {
    const id = newRecordId();
    const cleanSlug = String(slug).toLowerCase().trim();
    await conn.execute(
      `INSERT INTO courses (id, slug, title, category, description, level, duration, is_published, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)`,
      [
        id,
        cleanSlug,
        String(title).trim(),
        String(category || 'Full Stack'),
        String(description || ''),
        String(level || 'Beginner to Pro'),
        String(duration || '12 Weeks'),
        Number(order || 10),
      ]
    );
    const batches = dedupeStringsCI(batchTimings);
    for (let i = 0; i < batches.length; i += 1) {
      await conn.execute(
        'INSERT IGNORE INTO course_batch_timings (course_id, batch_timing, sort_order) VALUES (?, ?, ?)',
        [id, batches[i].slice(0, 80), i]
      );
    }
    const [rows] = await conn.execute('SELECT * FROM courses WHERE id = ? LIMIT 1', [id]);
    return mapCourseRow(rows[0], batches);
  };
  if (externalConn) return run(externalConn);
  return withTransaction(run);
}

async function deleteCourseById(id, conn = null) {
  const cid = toIdString(id);
  if (!cid) return 0;
  const [res] = await getRunner(conn).execute('DELETE FROM courses WHERE id = ?', [cid]);
  return res.affectedRows;
}

async function listSubjectsWithTopicsSummary(conn = null) {
  const db = getRunner(conn);
  const [subjectRows] = await db.execute(
    'SELECT * FROM subjects ORDER BY sort_order ASC, created_at ASC'
  );
  const [lessonRows] = await db.execute(
    'SELECT id, subject_id, slug, title, difficulty, read_time FROM lessons ORDER BY sort_order ASC'
  );

  const bySubject = new Map();
  for (const l of lessonRows) {
    if (!bySubject.has(l.subject_id)) bySubject.set(l.subject_id, []);
    bySubject.get(l.subject_id).push({
      id: l.id,
      slug: l.slug,
      title: l.title,
      difficulty: l.difficulty || 'Beginner',
      readTime: l.read_time || '10 min read',
    });
  }

  return subjectRows.map((s) => {
    const topics = bySubject.get(s.id) || [];
    return {
      ...mapSubjectRow(s),
      _count: { topics: topics.length },
      topics,
    };
  });
}

async function findSubjectBySlug(slug, conn = null) {
  const clean = emptyToNull(slug)?.toLowerCase();
  if (!clean) return null;
  const [rows] = await getRunner(conn).execute(
    'SELECT * FROM subjects WHERE slug = ? LIMIT 1',
    [clean]
  );
  return mapSubjectRow(rows[0]);
}

async function findSubjectById(id, conn = null) {
  const sid = toIdString(id);
  if (!sid) return null;
  const [rows] = await getRunner(conn).execute(
    'SELECT * FROM subjects WHERE id = ? LIMIT 1',
    [sid]
  );
  return mapSubjectRow(rows[0]);
}

async function countSubjects(conn = null) {
  const [rows] = await getRunner(conn).execute('SELECT COUNT(*) AS cnt FROM subjects');
  return Number(rows[0]?.cnt || 0);
}

async function createSubject(
  { slug, name, courseId = null, category = 'Languages', description = '', icon = 'Code2', color = '#6366f1', order = null },
  conn = null
) {
  const id = newRecordId();
  const db = getRunner(conn);
  const nextOrder = order !== null && order !== undefined ? Number(order) : (await countSubjects(conn)) + 1;
  await db.execute(
    `INSERT INTO subjects (id, course_id, slug, name, category, description, icon, color, sort_order)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      toIdString(courseId),
      String(slug).toLowerCase().trim(),
      String(name).trim(),
      String(category || 'Languages'),
      String(description || `${String(name).trim()} structured curriculum notes.`),
      String(icon || 'Code2'),
      String(color || '#6366f1'),
      nextOrder,
    ]
  );
  return findSubjectById(id, conn);
}

async function deleteSubjectCascade(subjectId, externalConn = null) {
  const sid = toIdString(subjectId);
  if (!sid) return 0;
  const run = async (conn) => {
    await conn.execute('DELETE FROM lessons WHERE subject_id = ?', [sid]);
    const [res] = await conn.execute('DELETE FROM subjects WHERE id = ?', [sid]);
    return res.affectedRows;
  };
  if (externalConn) return run(externalConn);
  return withTransaction(run);
}

async function listLessonsSummaryBySubjectId(subjectId, conn = null) {
  const sid = toIdString(subjectId);
  if (!sid) return [];
  const [rows] = await getRunner(conn).execute(
    `SELECT id, slug, title, difficulty, read_time, summary, language, sort_order
     FROM lessons WHERE subject_id = ? ORDER BY sort_order ASC`,
    [sid]
  );
  return rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    title: r.title,
    difficulty: r.difficulty || 'Beginner',
    readTime: r.read_time || '10 min read',
    summary: r.summary || '',
    language: r.language || 'javascript',
    order: Number(r.sort_order || 0),
  }));
}

async function listLessonSiblingsBySubjectId(subjectId, conn = null) {
  const sid = toIdString(subjectId);
  if (!sid) return [];
  const [rows] = await getRunner(conn).execute(
    'SELECT id, slug, title, sort_order FROM lessons WHERE subject_id = ? ORDER BY sort_order ASC',
    [sid]
  );
  return rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    title: r.title,
    order: Number(r.sort_order || 0),
  }));
}

async function findLessonBySubjectAndSlug(subjectId, topicSlug, conn = null) {
  const sid = toIdString(subjectId);
  const slug = emptyToNull(topicSlug)?.toLowerCase();
  if (!sid || !slug) return null;
  const [rows] = await getRunner(conn).execute(
    'SELECT * FROM lessons WHERE subject_id = ? AND slug = ? LIMIT 1',
    [sid, slug]
  );
  return mapLessonRow(rows[0]);
}

async function findLessonById(id, conn = null) {
  const lid = toIdString(id);
  if (!lid) return null;
  const [rows] = await getRunner(conn).execute('SELECT * FROM lessons WHERE id = ? LIMIT 1', [lid]);
  return mapLessonRow(rows[0]);
}

async function findLessonIdBySlugs(subjectSlug, topicSlug, conn = null) {
  const subj = emptyToNull(subjectSlug)?.toLowerCase();
  const topic = emptyToNull(topicSlug)?.toLowerCase();
  if (!subj || !topic) return null;
  const [rows] = await getRunner(conn).execute(
    'SELECT id FROM lessons WHERE subject_slug = ? AND slug = ? LIMIT 1',
    [subj, topic]
  );
  return rows[0]?.id || null;
}

async function countLessonsBySubjectId(subjectId, conn = null) {
  const [rows] = await getRunner(conn).execute(
    'SELECT COUNT(*) AS cnt FROM lessons WHERE subject_id = ?',
    [toIdString(subjectId)]
  );
  return Number(rows[0]?.cnt || 0);
}

async function createLesson(
  { subjectId, subjectSlug, courseId = null, slug, title, difficulty = 'Beginner', readTime = '10 min read', summary = '', contentMarkdown, codeExample = '// Practice in CodeLab', language = 'javascript', order = null },
  conn = null
) {
  const id = newRecordId();
  const sid = toIdString(subjectId);
  const nextOrder =
    order !== null && order !== undefined ? Number(order) : (await countLessonsBySubjectId(sid, conn)) + 1;
  await getRunner(conn).execute(
    `INSERT INTO lessons (
      id, course_id, subject_id, subject_slug, slug, title, difficulty, read_time,
      summary, content_markdown, code_example, language, sort_order
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      toIdString(courseId),
      sid,
      String(subjectSlug).toLowerCase().trim(),
      String(slug).toLowerCase().trim(),
      String(title).trim(),
      String(difficulty || 'Beginner'),
      String(readTime || '10 min read'),
      String(summary || title),
      String(contentMarkdown),
      String(codeExample || '// Practice in CodeLab'),
      String(language || 'javascript'),
      nextOrder,
    ]
  );
  return findLessonById(id, conn);
}

async function updateLessonById(id, updates = {}, conn = null) {
  const lid = toIdString(id);
  if (!lid) return null;
  const sets = [];
  const params = [];
  if (updates.title !== undefined) {
    sets.push('title = ?');
    params.push(String(updates.title).trim());
  }
  if (updates.difficulty !== undefined) {
    sets.push('difficulty = ?');
    params.push(String(updates.difficulty));
  }
  if (updates.summary !== undefined) {
    sets.push('summary = ?');
    params.push(String(updates.summary));
  }
  if (updates.contentMarkdown !== undefined) {
    sets.push('content_markdown = ?');
    params.push(String(updates.contentMarkdown));
  }
  if (updates.codeExample !== undefined) {
    sets.push('code_example = ?');
    params.push(String(updates.codeExample));
  }
  if (sets.length > 0) {
    params.push(lid);
    await getRunner(conn).execute(`UPDATE lessons SET ${sets.join(', ')} WHERE id = ?`, params);
  }
  return findLessonById(lid, conn);
}

async function deleteLessonById(id, conn = null) {
  const lid = toIdString(id);
  if (!lid) return 0;
  const [res] = await getRunner(conn).execute('DELETE FROM lessons WHERE id = ?', [lid]);
  return res.affectedRows;
}

async function searchLessons(queryText, conn = null) {
  const q = String(queryText || '').trim();
  if (!q) return [];
  const pattern = `%${escapeLikePattern(q.toLowerCase())}%`;
  const [rows] = await getRunner(conn).execute(
    `SELECT l.id, l.slug, l.title, l.difficulty, l.subject_slug,
            s.slug AS s_slug, s.name AS s_name
     FROM lessons l
     LEFT JOIN subjects s ON s.id = l.subject_id
     WHERE LOWER(l.title) LIKE ? ESCAPE '\\\\'
        OR LOWER(COALESCE(l.summary, '')) LIKE ? ESCAPE '\\\\'
     ORDER BY l.sort_order ASC
     LIMIT 25`,
    [pattern, pattern]
  );
  return rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    title: r.title,
    difficulty: r.difficulty || 'Beginner',
    subject: r.s_slug
      ? { slug: r.s_slug, name: r.s_name }
      : { slug: r.subject_slug, name: r.subject_slug },
  }));
}

async function listAssignments({ includeAll = false } = {}, conn = null) {
  const db = getRunner(conn);
  if (includeAll) {
    const [rows] = await db.execute(
      'SELECT * FROM assignments ORDER BY sort_order ASC, created_at DESC'
    );
    return rows.map(mapAssignmentRow);
  }
  const [rows] = await db.execute(
    'SELECT * FROM assignments WHERE is_coding_challenge = 0 ORDER BY sort_order ASC, created_at DESC'
  );
  return rows.map(mapAssignmentRow);
}

async function listCodingProblems({ difficulty, category } = {}, conn = null) {
  const conditions = ['is_coding_challenge = 1'];
  const params = [];
  if (difficulty && difficulty !== 'All') {
    conditions.push('difficulty = ?');
    params.push(String(difficulty));
  }
  if (category && category !== 'All') {
    conditions.push('category = ?');
    params.push(String(category));
  }

  const [rows] = await getRunner(conn).execute(
    `SELECT * FROM assignments WHERE ${conditions.join(' AND ')} ORDER BY sort_order ASC, created_at ASC`,
    params
  );
  return rows.map(mapAssignmentRow);
}

async function findAssignmentById(id, conn = null) {
  const aid = toIdString(id);
  if (!aid) return null;
  const [rows] = await getRunner(conn).execute('SELECT * FROM assignments WHERE id = ? LIMIT 1', [aid]);
  return mapAssignmentRow(rows[0]);
}

async function findAssignmentBySlug(slug, { isCodingChallenge } = {}, conn = null) {
  const cleanSlug = emptyToNull(slug)?.toLowerCase();
  if (!cleanSlug) return null;
  const db = getRunner(conn);
  if (isCodingChallenge === true) {
    const [rows] = await db.execute(
      'SELECT * FROM assignments WHERE slug = ? AND is_coding_challenge = 1 LIMIT 1',
      [cleanSlug]
    );
    return mapAssignmentRow(rows[0]);
  }
  const [rows] = await db.execute('SELECT * FROM assignments WHERE slug = ? LIMIT 1', [cleanSlug]);
  return mapAssignmentRow(rows[0]);
}

async function createAssignment(
  {
    slug,
    title,
    description,
    instructions = '',
    difficulty = 'Medium',
    category = 'Coursework',
    dueDate = null,
    maxMarks = 100,
    isCodingChallenge = false,
    createdBy = null,
  },
  conn = null
) {
  const id = newRecordId();
  await getRunner(conn).execute(
    `INSERT INTO assignments (
      id, slug, title, difficulty, category, description, instructions,
      due_date, max_marks, is_coding_challenge, created_by
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      String(slug).toLowerCase().trim(),
      String(title).trim(),
      String(difficulty || 'Medium'),
      String(category || 'Coursework'),
      String(description).trim(),
      String(instructions || ''),
      toDateOrNull(dueDate),
      Number(maxMarks || 100),
      isCodingChallenge ? 1 : 0,
      toIdString(createdBy),
    ]
  );
  return findAssignmentById(id, conn);
}

async function deleteAssignmentCascade(id, externalConn = null) {
  const aid = toIdString(id);
  if (!aid) return 0;
  const run = async (conn) => {
    await conn.execute('DELETE FROM submissions WHERE assignment_id = ?', [aid]);
    const [res] = await conn.execute('DELETE FROM assignments WHERE id = ?', [aid]);
    return res.affectedRows;
  };
  if (externalConn) return run(externalConn);
  return withTransaction(run);
}

module.exports = {
  escapeLikePattern,
  mapCourseRow,
  mapSubjectRow,
  mapLessonRow,
  mapAssignmentRow,
  listCourses,
  createCourse,
  deleteCourseById,
  listSubjectsWithTopicsSummary,
  findSubjectBySlug,
  findSubjectById,
  countSubjects,
  createSubject,
  deleteSubjectCascade,
  listLessonsSummaryBySubjectId,
  listLessonSiblingsBySubjectId,
  findLessonBySubjectAndSlug,
  findLessonById,
  findLessonIdBySlugs,
  countLessonsBySubjectId,
  createLesson,
  updateLessonById,
  deleteLessonById,
  searchLessons,
  listAssignments,
  listCodingProblems,
  findAssignmentById,
  findAssignmentBySlug,
  createAssignment,
  deleteAssignmentCascade,
};
