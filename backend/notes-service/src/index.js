const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

const { getConnectionStatus, requireDbMiddleware, startServiceWithDb, withTransaction } = require('../../shared/db');
const { isValidRecordId, isDuplicateEntryError } = require('../../shared/repositories/common');
const curriculumRepo = require('../../shared/repositories/curriculumRepo');
const submissionRepo = require('../../shared/repositories/submissionRepo');
const { authenticateToken, requireAdmin, cookieParser } = require('../../shared/authMiddleware');
const { ensureDefaultCourses } = require('../../shared/studentServiceHelpers');
const { createAssignmentNotification } = require('../../shared/notificationHelpers');

const app = express();
const PORT = process.env.PORT || 4002;

app.set('trust proxy', 1);
app.use(helmet());
app.use(
  cors({
    origin: process.env.CORS_ORIGIN
      ? process.env.CORS_ORIGIN.split(',').map((s) => s.trim()).filter(Boolean)
      : true,
    credentials: true,
  })
);
app.use(morgan('dev'));
app.use(cookieParser());
app.use(express.json({ limit: '2mb' }));

app.use(requireDbMiddleware);

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'notes-service', port: PORT, database: getConnectionStatus() });
});

app.get('/api/notes/courses', authenticateToken, async (_req, res) => {
  try {
    await ensureDefaultCourses();
    const courses = await curriculumRepo.listCourses();
    return res.json({ courses });
  } catch (err) {
    console.error('List courses error:', err);
    return res.status(500).json({ error: 'Failed to load courses' });
  }
});

app.get('/api/notes/subjects', async (_req, res) => {
  try {
    const subjects = await curriculumRepo.listSubjectsWithTopicsSummary();
    return res.json({ subjects });
  } catch (err) {
    console.error('List subjects error:', err);
    return res.status(500).json({ error: 'Failed to load subjects' });
  }
});

app.get('/api/notes/subjects/:subject', authenticateToken, async (req, res) => {
  try {
    const subject = await curriculumRepo.findSubjectBySlug(req.params.subject);
    if (!subject) return res.status(404).json({ error: 'Subject not found' });

    const topics = await curriculumRepo.listLessonsSummaryBySubjectId(subject.id);

    return res.json({
      subject: {
        ...subject,
        topics,
      },
    });
  } catch (err) {
    console.error('Get subject error:', err);
    return res.status(500).json({ error: 'Failed to load subject' });
  }
});

app.get('/api/notes/subjects/:subject/:topic', authenticateToken, async (req, res) => {
  try {
    const subject = await curriculumRepo.findSubjectBySlug(req.params.subject);
    if (!subject) return res.status(404).json({ error: 'Subject not found' });

    const topic = await curriculumRepo.findLessonBySubjectAndSlug(subject.id, req.params.topic);
    if (!topic) return res.status(404).json({ error: 'Topic not found' });

    const siblings = await curriculumRepo.listLessonSiblingsBySubjectId(subject.id);

    const idx = siblings.findIndex((s) => s.slug === topic.slug);
    const prevTopic = idx > 0 ? siblings[idx - 1] : null;
    const nextTopic = idx >= 0 && idx < siblings.length - 1 ? siblings[idx + 1] : null;

    return res.json({
      topic: {
        ...topic,
        subject,
      },
      siblings,
      prevTopic,
      nextTopic,
    });
  } catch (err) {
    console.error('Get topic error:', err);
    return res.status(500).json({ error: 'Failed to load topic' });
  }
});

app.get('/api/notes/search', authenticateToken, async (req, res) => {
  try {
    const q = String(req.query.q || '').trim();
    if (!q) return res.json({ topics: [] });
    const topics = await curriculumRepo.searchLessons(q);
    return res.json({ topics });
  } catch (err) {
    console.error('Search notes error:', err);
    return res.status(500).json({ error: 'Search failed' });
  }
});

app.get('/api/notes/assignments', authenticateToken, async (req, res) => {
  try {
    const includeAll = req.query.all === 'true';
    const assignments = await curriculumRepo.listAssignments({ includeAll });
    return res.json({ assignments });
  } catch (err) {
    console.error('List assignments error:', err);
    return res.status(500).json({ error: 'Failed to load assignments' });
  }
});

app.post('/api/notes/assignments/:id/submit', authenticateToken, async (req, res) => {
  try {
    if (!isValidRecordId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid assignment ID' });
    }
    const assignment = await curriculumRepo.findAssignmentById(req.params.id);
    if (!assignment) return res.status(404).json({ error: 'Assignment not found' });

    const notes = String(req.body?.notes || '').trim();
    const code = String(req.body?.code || '').trim();
    const attachmentUrl = String(req.body?.attachmentUrl || '').trim();

    if (!notes && !code && !attachmentUrl) {
      return res.status(400).json({ error: 'Provide solution notes, code, or attachment link' });
    }

    const submission = await submissionRepo.createSubmission({
      userId: req.user.userId,
      assignmentId: assignment.id,
      problemSlug: assignment.slug,
      language: String(req.body?.language || 'javascript'),
      code,
      notes,
      attachmentUrl,
      status: 'SUBMITTED',
    });

    return res.status(201).json({ submission });
  } catch (err) {
    console.error('Submit assignment error:', err);
    return res.status(500).json({ error: 'Failed to submit assignment' });
  }
});

app.post('/api/notes/admin/courses', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const title = String(req.body?.title || '').trim();
    const slug = String(
      req.body?.slug || title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    );
    if (!title || !slug) return res.status(400).json({ error: 'Course title is required' });
    const course = await curriculumRepo.createCourse({
      slug,
      title,
      category: String(req.body?.category || 'Full Stack'),
      description: String(req.body?.description || ''),
      level: String(req.body?.level || 'Beginner to Pro'),
      duration: String(req.body?.duration || '12 Weeks'),
      batchTimings: Array.isArray(req.body?.batchTimings)
        ? req.body.batchTimings
        : ['Morning', 'Evening', 'Weekend'],
      order: Number(req.body?.order || 10),
    });
    return res.status(201).json({ course });
  } catch (err) {
    console.error('Admin create course error:', err);
    const msg = isDuplicateEntryError(err) ? 'Course slug already exists' : err.message || 'Failed to create course';
    return res.status(400).json({ error: msg });
  }
});

app.delete('/api/notes/admin/courses/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    if (!isValidRecordId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid course ID' });
    }
    await curriculumRepo.deleteCourseById(req.params.id);
    return res.json({ deleted: true });
  } catch {
    return res.status(500).json({ error: 'Failed to delete course' });
  }
});

app.post('/api/notes/admin/subjects', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const name = String(req.body?.name || '').trim();
    const slug = String(
      req.body?.slug || name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    );
    if (!name || !slug) return res.status(400).json({ error: 'Subject name is required' });
    const subject = await curriculumRepo.createSubject({
      slug,
      name,
      courseId: req.body?.courseId || null,
      category: String(req.body?.category || 'Languages'),
      description: String(req.body?.description || `${name} structured curriculum notes.`),
      icon: String(req.body?.icon || 'Code2'),
      color: String(req.body?.color || '#6366f1'),
      order: req.body?.order !== undefined ? Number(req.body.order) : null,
    });
    return res.status(201).json({ subject });
  } catch (err) {
    console.error('Admin create subject error:', err);
    const msg = isDuplicateEntryError(err) ? 'Subject slug already exists' : err.message || 'Failed to create subject';
    return res.status(400).json({ error: msg });
  }
});

app.delete('/api/notes/admin/subjects/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    if (!isValidRecordId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid subject ID' });
    }
    const subj = await curriculumRepo.findSubjectById(req.params.id);
    if (!subj) return res.status(404).json({ error: 'Subject not found' });
    await curriculumRepo.deleteSubjectCascade(subj.id);
    return res.json({ deleted: true });
  } catch {
    return res.status(500).json({ error: 'Failed to delete subject' });
  }
});

app.post('/api/notes/admin/lessons', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const subjectSlug = String(req.body?.subjectSlug || '').trim().toLowerCase();
    const title = String(req.body?.title || '').trim();
    const slug = String(
      req.body?.slug || title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    );
    const contentMarkdown = String(req.body?.contentMarkdown || '').trim();
    if (!subjectSlug || !title || !slug || !contentMarkdown) {
      return res.status(400).json({ error: 'subjectSlug, title, and contentMarkdown are required' });
    }
    const subject = await curriculumRepo.findSubjectBySlug(subjectSlug);
    if (!subject) return res.status(404).json({ error: 'Subject not found' });

    const lesson = await curriculumRepo.createLesson({
      subjectId: subject.id,
      subjectSlug: subject.slug,
      courseId: subject.courseId || null,
      slug,
      title,
      difficulty: String(req.body?.difficulty || 'Beginner'),
      readTime: String(req.body?.readTime || '10 min read'),
      summary: String(req.body?.summary || title),
      contentMarkdown,
      codeExample: String(req.body?.codeExample || '// Practice in CodeLab'),
      language: String(req.body?.language || 'javascript'),
      order: req.body?.order !== undefined ? Number(req.body.order) : null,
    });
    return res.status(201).json({ lesson });
  } catch (err) {
    console.error('Admin create lesson error:', err);
    const msg = isDuplicateEntryError(err) ? 'Lesson slug already exists for this subject' : err.message || 'Failed to create lesson note';
    return res.status(400).json({ error: msg });
  }
});

app.patch('/api/notes/admin/lessons/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    if (!isValidRecordId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid lesson ID' });
    }
    const existing = await curriculumRepo.findLessonById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Lesson not found' });

    const updated = await curriculumRepo.updateLessonById(req.params.id, {
      ...(req.body?.title !== undefined ? { title: String(req.body.title).trim() } : {}),
      ...(req.body?.difficulty !== undefined ? { difficulty: String(req.body.difficulty) } : {}),
      ...(req.body?.summary !== undefined ? { summary: String(req.body.summary) } : {}),
      ...(req.body?.contentMarkdown !== undefined
        ? { contentMarkdown: String(req.body.contentMarkdown) }
        : {}),
      ...(req.body?.codeExample !== undefined ? { codeExample: String(req.body.codeExample) } : {}),
    });
    return res.json({ lesson: updated });
  } catch {
    return res.status(500).json({ error: 'Failed to update lesson' });
  }
});

app.delete('/api/notes/admin/lessons/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    if (!isValidRecordId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid lesson ID' });
    }
    await curriculumRepo.deleteLessonById(req.params.id);
    return res.json({ deleted: true });
  } catch {
    return res.status(500).json({ error: 'Failed to delete lesson' });
  }
});

app.post('/api/notes/admin/assignments', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const title = String(req.body?.title || '').trim();
    const slug = String(
      req.body?.slug ||
        `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${Date.now().toString(36)}`
    );
    const description = String(req.body?.description || '').trim();
    if (!title || !description) {
      return res.status(400).json({ error: 'Assignment title and description are required' });
    }

    const assignment = await withTransaction(async (conn) => {
      const created = await curriculumRepo.createAssignment(
        {
          slug,
          title,
          description,
          instructions: String(req.body?.instructions || ''),
          difficulty: String(req.body?.difficulty || 'Medium'),
          category: String(req.body?.category || 'Coursework'),
          dueDate: req.body?.dueDate ? new Date(req.body.dueDate) : null,
          maxMarks: Number(req.body?.maxMarks || 100),
          isCodingChallenge: Boolean(req.body?.isCodingChallenge),
          createdBy: req.user.userId,
        },
        conn
      );
      if (!created.isCodingChallenge) {
        await createAssignmentNotification(created, req.user.userId, conn);
      }
      return created;
    });

    return res.status(201).json({ assignment });
  } catch (err) {
    console.error('Admin create assignment error:', err);
    return res.status(400).json({ error: err.message || 'Failed to create assignment' });
  }
});

app.delete('/api/notes/admin/assignments/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    if (!isValidRecordId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid assignment ID' });
    }
    await curriculumRepo.deleteAssignmentCascade(req.params.id);
    return res.json({ deleted: true });
  } catch {
    return res.status(500).json({ error: 'Failed to delete assignment' });
  }
});

if (require.main === module) {
  startServiceWithDb({
    app,
    port: PORT,
    serviceName: 'notes-service',
    onConnected: ensureDefaultCourses,
  });
}

module.exports = { app, onConnected: ensureDefaultCourses };
