const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

const { getConnectionStatus, requireDbMiddleware, startServiceWithMongo, mongoose } = require('../../shared/db');
const { Course, Subject, Lesson, Assignment, Submission } = require('../../shared/models');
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
    const courses = await Course.find({}).sort({ order: 1, createdAt: 1 }).lean();
    return res.json({
      courses: courses.map((c) => ({ ...c, id: c._id.toString() })),
    });
  } catch (err) {
    console.error('List courses error:', err);
    return res.status(500).json({ error: 'Failed to load courses' });
  }
});

app.get('/api/notes/subjects', async (_req, res) => {
  try {
    const [subjects, lessons] = await Promise.all([
      Subject.find({}).sort({ order: 1, createdAt: 1 }).lean(),
      Lesson.find(
        {},
        { _id: 1, subjectId: 1, slug: 1, title: 1, difficulty: 1, readTime: 1, order: 1 }
      )
        .sort({ order: 1 })
        .lean(),
    ]);

    const bySubject = new Map();
    for (const l of lessons) {
      const key = l.subjectId.toString();
      if (!bySubject.has(key)) bySubject.set(key, []);
      bySubject.get(key).push({
        id: l._id.toString(),
        slug: l.slug,
        title: l.title,
        difficulty: l.difficulty,
        readTime: l.readTime,
      });
    }

    const formatted = subjects.map((s) => {
      const sTopics = bySubject.get(s._id.toString()) || [];
      return {
        ...s,
        id: s._id.toString(),
        _count: { topics: sTopics.length },
        topics: sTopics,
      };
    });

    return res.json({ subjects: formatted });
  } catch (err) {
    console.error('List subjects error:', err);
    return res.status(500).json({ error: 'Failed to load subjects' });
  }
});

app.get('/api/notes/subjects/:subject', authenticateToken, async (req, res) => {
  try {
    const subject = await Subject.findOne({ slug: req.params.subject.toLowerCase() }).lean();
    if (!subject) return res.status(404).json({ error: 'Subject not found' });

    const topics = await Lesson.find(
      { subjectId: subject._id },
      {
        _id: 1,
        slug: 1,
        title: 1,
        difficulty: 1,
        readTime: 1,
        summary: 1,
        language: 1,
        order: 1,
      }
    )
      .sort({ order: 1 })
      .lean();

    return res.json({
      subject: {
        ...subject,
        id: subject._id.toString(),
        topics: topics.map((t) => ({ ...t, id: t._id.toString() })),
      },
    });
  } catch (err) {
    console.error('Get subject error:', err);
    return res.status(500).json({ error: 'Failed to load subject' });
  }
});

app.get('/api/notes/subjects/:subject/:topic', authenticateToken, async (req, res) => {
  try {
    const subject = await Subject.findOne({ slug: req.params.subject.toLowerCase() }).lean();
    if (!subject) return res.status(404).json({ error: 'Subject not found' });

    const topic = await Lesson.findOne({
      subjectId: subject._id,
      slug: req.params.topic.toLowerCase(),
    }).lean();
    if (!topic) return res.status(404).json({ error: 'Topic not found' });

    const siblings = await Lesson.find(
      { subjectId: subject._id },
      { slug: 1, title: 1, order: 1 }
    )
      .sort({ order: 1 })
      .lean();

    const idx = siblings.findIndex((s) => s.slug === topic.slug);
    const prevTopic = idx > 0 ? siblings[idx - 1] : null;
    const nextTopic = idx >= 0 && idx < siblings.length - 1 ? siblings[idx + 1] : null;

    return res.json({
      topic: {
        ...topic,
        id: topic._id.toString(),
        subject: { ...subject, id: subject._id.toString() },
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
    const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const lessons = await Lesson.find({
      $or: [{ title: regex }, { summary: regex }],
    })
      .limit(25)
      .lean();

    const subjectIds = [...new Set(lessons.map((l) => l.subjectId.toString()))];
    const subjects = await Subject.find({ _id: { $in: subjectIds } }, { slug: 1, name: 1 }).lean();
    const subjectMap = new Map(subjects.map((s) => [s._id.toString(), s]));

    const topics = lessons.map((l) => ({
      id: l._id.toString(),
      slug: l.slug,
      title: l.title,
      difficulty: l.difficulty,
      subject: subjectMap.get(l.subjectId.toString()) || { slug: l.subjectSlug, name: l.subjectSlug },
    }));

    return res.json({ topics });
  } catch (err) {
    console.error('Search notes error:', err);
    return res.status(500).json({ error: 'Search failed' });
  }
});

app.get('/api/notes/assignments', authenticateToken, async (req, res) => {
  try {
    const includeAll = req.query.all === 'true';
    const filter = includeAll ? {} : { isCodingChallenge: false };
    const assignments = await Assignment.find(filter).sort({ order: 1, createdAt: -1 }).lean();
    return res.json({
      assignments: assignments.map((a) => ({ ...a, id: a._id.toString() })),
    });
  } catch (err) {
    console.error('List assignments error:', err);
    return res.status(500).json({ error: 'Failed to load assignments' });
  }
});

app.post('/api/notes/assignments/:id/submit', authenticateToken, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid assignment ID' });
    }
    const assignment = await Assignment.findById(req.params.id).lean();
    if (!assignment) return res.status(404).json({ error: 'Assignment not found' });

    const notes = String(req.body?.notes || '').trim();
    const code = String(req.body?.code || '').trim();
    const attachmentUrl = String(req.body?.attachmentUrl || '').trim();

    if (!notes && !code && !attachmentUrl) {
      return res.status(400).json({ error: 'Provide solution notes, code, or attachment link' });
    }

    const sub = await Submission.create({
      userId: req.user.userId,
      assignmentId: assignment._id,
      problemSlug: assignment.slug,
      language: String(req.body?.language || 'javascript'),
      code,
      notes,
      attachmentUrl,
      status: 'SUBMITTED',
    });

    return res.status(201).json({ submission: { ...sub.toObject(), id: sub._id.toString() } });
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
    const created = await Course.create({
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
    return res.status(201).json({ course: { ...created.toObject(), id: created._id.toString() } });
  } catch (err) {
    console.error('Admin create course error:', err);
    return res.status(400).json({ error: err.message || 'Failed to create course' });
  }
});

app.delete('/api/notes/admin/courses/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid course ID' });
    }
    await Course.deleteOne({ _id: req.params.id });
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
    const count = await Subject.countDocuments();
    const created = await Subject.create({
      slug,
      name,
      courseId: req.body?.courseId || null,
      category: String(req.body?.category || 'Languages'),
      description: String(req.body?.description || `${name} structured curriculum notes.`),
      icon: String(req.body?.icon || 'Code2'),
      color: String(req.body?.color || '#6366f1'),
      order: Number(req.body?.order || count + 1),
    });
    return res.status(201).json({ subject: { ...created.toObject(), id: created._id.toString() } });
  } catch (err) {
    console.error('Admin create subject error:', err);
    return res.status(400).json({ error: err.message || 'Failed to create subject' });
  }
});

app.delete('/api/notes/admin/subjects/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid subject ID' });
    }
    const subj = await Subject.findById(req.params.id);
    if (!subj) return res.status(404).json({ error: 'Subject not found' });
    await Promise.all([
      Lesson.deleteMany({ subjectId: subj._id }),
      Subject.deleteOne({ _id: subj._id }),
    ]);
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
    const subject = await Subject.findOne({ slug: subjectSlug });
    if (!subject) return res.status(404).json({ error: 'Subject not found' });

    const count = await Lesson.countDocuments({ subjectId: subject._id });
    const created = await Lesson.create({
      subjectId: subject._id,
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
      order: Number(req.body?.order || count + 1),
    });
    return res.status(201).json({ lesson: { ...created.toObject(), id: created._id.toString() } });
  } catch (err) {
    console.error('Admin create lesson error:', err);
    return res.status(400).json({ error: err.message || 'Failed to create lesson note' });
  }
});

app.patch('/api/notes/admin/lessons/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid lesson ID' });
    }
    const updated = await Lesson.findByIdAndUpdate(
      req.params.id,
      {
        $set: {
          ...(req.body?.title !== undefined ? { title: String(req.body.title).trim() } : {}),
          ...(req.body?.difficulty !== undefined ? { difficulty: String(req.body.difficulty) } : {}),
          ...(req.body?.summary !== undefined ? { summary: String(req.body.summary) } : {}),
          ...(req.body?.contentMarkdown !== undefined
            ? { contentMarkdown: String(req.body.contentMarkdown) }
            : {}),
          ...(req.body?.codeExample !== undefined ? { codeExample: String(req.body.codeExample) } : {}),
        },
      },
      { new: true }
    );
    if (!updated) return res.status(404).json({ error: 'Lesson not found' });
    return res.json({ lesson: { ...updated.toObject(), id: updated._id.toString() } });
  } catch {
    return res.status(500).json({ error: 'Failed to update lesson' });
  }
});

app.delete('/api/notes/admin/lessons/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid lesson ID' });
    }
    await Lesson.deleteOne({ _id: req.params.id });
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
    const created = await Assignment.create({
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
    });
    if (!created.isCodingChallenge) {
      await createAssignmentNotification(created, req.user.userId);
    }
    return res.status(201).json({ assignment: { ...created.toObject(), id: created._id.toString() } });
  } catch (err) {
    console.error('Admin create assignment error:', err);
    return res.status(400).json({ error: err.message || 'Failed to create assignment' });
  }
});

app.delete('/api/notes/admin/assignments/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid assignment ID' });
    }
    await Promise.all([
      Submission.deleteMany({ assignmentId: req.params.id }),
      Assignment.deleteOne({ _id: req.params.id }),
    ]);
    return res.json({ deleted: true });
  } catch {
    return res.status(500).json({ error: 'Failed to delete assignment' });
  }
});

if (require.main === module) {
  startServiceWithMongo({
    app,
    port: PORT,
    serviceName: 'notes-service',
    onConnected: ensureDefaultCourses,
  });
}

module.exports = { app, onConnected: ensureDefaultCourses };
