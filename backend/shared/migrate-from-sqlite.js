/**
 * Non-destructive, idempotent SQLite -> MongoDB migration utility.
 * Reads all existing SK KeyCode SQLite databases using sql.js (zero native build required)
 * and copies missing documents into MongoDB without deleting or overwriting existing records.
 *
 * Usage: node backend/shared/migrate-from-sqlite.js
 */
const fs = require('fs');
const path = require('path');
const initSqlJs = require('sql.js');
const { connectDB, mongoose } = require('./db');
const {
  User,
  StudentProfile,
  Portfolio,
  Project,
  Subject,
  Lesson,
  Assignment,
  Submission,
  StudentProgress,
  CodeSnippet,
  AdmissionApplication,
  ContactMessage,
} = require('./models');
const { ensureDefaultCourses, ensureCompanionDocs } = require('./studentServiceHelpers');

function queryAll(db, sql) {
  try {
    const stmt = db.prepare(sql);
    const rows = [];
    while (stmt.step()) {
      rows.push(stmt.getAsObject());
    }
    stmt.free();
    return rows;
  } catch {
    return [];
  }
}

async function openSqlite(SQL, relPath) {
  const fullPath = path.resolve(__dirname, '..', relPath);
  if (!fs.existsSync(fullPath)) return null;
  const buf = fs.readFileSync(fullPath);
  return new SQL.Database(buf);
}

function safeJsonParse(str, fallback) {
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

async function runMigration() {
  await connectDB();
  await ensureDefaultCourses();

  const SQL = await initSqlJs();
  const userIdMap = new Map(); // legacy cuid -> Mongo ObjectId

  // 1. Migrate Auth Users & Projects
  const authDb = await openSqlite(SQL, 'auth-service/prisma/auth.sqlite');
  if (authDb) {
    const users = queryAll(authDb, 'SELECT * FROM User');
    for (const u of users) {
      let existing = await User.findOne({
        $or: [{ email: String(u.email).toLowerCase() }, { studentId: String(u.studentId).toUpperCase() }],
      });

      if (!existing) {
        existing = await User.create({
          legacyId: u.id,
          studentId: String(u.studentId).toUpperCase(),
          name: u.name,
          email: String(u.email).toLowerCase(),
          passwordHash: u.passwordHash,
          role: u.role === 'ADMIN' ? 'ADMIN' : 'STUDENT',
          status: ['ACTIVE', 'INACTIVE', 'SUSPENDED'].includes(u.status) ? u.status : 'ACTIVE',
        });
      } else if (!existing.legacyId) {
        await User.updateOne({ _id: existing._id }, { $set: { legacyId: u.id } });
      }

      userIdMap.set(u.id, existing._id);
      const skills = safeJsonParse(u.skillsJson || '[]', []);
      const portfolio = await ensureCompanionDocs(existing, {
        applicationId: u.applicationId || null,
        fatherName: u.fatherName || null,
        motherName: u.motherName || null,
        dob: u.dob || null,
        gender: u.gender || null,
        phone: u.phone || null,
        whatsapp: u.whatsapp || u.phone || null,
        address: u.address || null,
        city: u.city || null,
        state: u.state || null,
        pincode: u.pincode || null,
        course: u.course || 'Full Stack',
        batchTiming: u.batchTiming || 'Evening',
        education: u.education || null,
        source: u.source || null,
        admissionMessage: u.admissionMessage || null,
        headline: u.headline || '',
        bio: u.bio || '',
        skills: Array.isArray(skills) ? skills : [],
        programmingLanguages: Array.isArray(skills) ? skills : [],
        githubUrl: u.githubUrl || '',
        linkedinUrl: u.linkedinUrl || '',
        websiteUrl: u.websiteUrl || '',
      });

      const projects = queryAll(authDb, 'SELECT * FROM PortfolioProject');
      for (const p of projects) {
        if (p.userId !== u.id) continue;
        const dup = await Project.findOne({
          userId: existing._id,
          title: p.title,
        });
        if (!dup) {
          await Project.create({
            legacyId: p.id,
            userId: existing._id,
            portfolioId: portfolio._id,
            title: p.title,
            description: p.description,
            techStack: p.techStack,
            repoUrl: p.repoUrl || null,
            liveUrl: p.liveUrl || null,
          });
        }
      }
    }
    authDb.close();
    console.log(`[Migrate] Auth users synced (${users.length} checked).`);
  }

  // Build map from all Users in Mongo too
  const allMongoUsers = await User.find({}, { _id: 1, legacyId: 1 }).lean();
  for (const mu of allMongoUsers) {
    if (mu.legacyId) userIdMap.set(mu.legacyId, mu._id);
  }

  // 2. Migrate Notes -> Subjects & Lessons
  const notesDb = await openSqlite(SQL, 'notes-service/prisma/notes.sqlite');
  const subjectSlugToId = new Map();
  const subjectLegacyIdToMongo = new Map();
  if (notesDb) {
    const subjects = queryAll(notesDb, 'SELECT * FROM Subject');
    for (const s of subjects) {
      let doc = await Subject.findOne({ slug: s.slug });
      if (!doc) {
        doc = await Subject.create({
          legacyId: s.id,
          slug: s.slug,
          name: s.name,
          category: s.category || 'Languages',
          description: s.description || '',
          icon: s.icon || 'Code2',
          color: s.color || '#6366f1',
          order: Number(s.order || 0),
        });
      }
      subjectSlugToId.set(s.slug, doc._id);
      subjectLegacyIdToMongo.set(s.id, { id: doc._id, slug: doc.slug });
    }

    const topics = queryAll(notesDb, 'SELECT * FROM Topic');
    let insertedLessons = 0;
    for (const t of topics) {
      const subjRef = subjectLegacyIdToMongo.get(t.subjectId);
      if (!subjRef) continue;
      const res = await Lesson.updateOne(
        { subjectId: subjRef.id, slug: t.slug },
        {
          $setOnInsert: {
            legacyId: t.id,
            subjectId: subjRef.id,
            subjectSlug: subjRef.slug,
            slug: t.slug,
            title: t.title,
            difficulty: t.difficulty || 'Beginner',
            readTime: t.readTime || '10 min read',
            summary: t.summary || '',
            contentMarkdown: t.contentMarkdown || '',
            codeExample: t.codeExample || '',
            language: t.language || 'javascript',
            order: Number(t.order || 0),
          },
        },
        { upsert: true }
      );
      if (res.upsertedCount > 0) insertedLessons += 1;
    }
    notesDb.close();
    console.log(`[Migrate] Subjects (${subjects.length}) & Lessons (+${insertedLessons} new / ${topics.length} total) synced.`);
  }

  // 3. Migrate Practice -> Assignments (coding challenges) & Submissions
  const practiceDb = await openSqlite(SQL, 'practice-service/prisma/practice.sqlite');
  if (practiceDb) {
    const problems = queryAll(practiceDb, 'SELECT * FROM Problem');
    const problemMap = new Map();
    for (const p of problems) {
      let doc = await Assignment.findOne({ slug: p.slug });
      if (!doc) {
        doc = await Assignment.create({
          legacyId: p.id,
          slug: p.slug,
          title: p.title,
          difficulty: p.difficulty || 'Medium',
          category: p.category || 'Algorithms',
          description: p.description || '',
          examplesJson: p.examplesJson || '[]',
          constraints: p.constraints || '',
          starterCodeJson: p.starterCodeJson || '{}',
          testCasesJson: p.testCasesJson || '[]',
          functionName: p.functionName || 'solve',
          hints: p.hints || '',
          isCodingChallenge: true,
          order: Number(p.order || 0),
        });
      }
      problemMap.set(p.id, doc);
    }

    const subs = queryAll(practiceDb, 'SELECT * FROM Submission');
    for (const sub of subs) {
      const targetUserId = userIdMap.get(sub.userId);
      const targetProblem = problemMap.get(sub.problemId);
      if (!targetUserId || !targetProblem) continue;
      const exists = await Submission.findOne({
        userId: targetUserId,
        assignmentId: targetProblem._id,
        code: sub.code,
      });
      if (!exists) {
        await Submission.create({
          userId: targetUserId,
          assignmentId: targetProblem._id,
          problemSlug: targetProblem.slug,
          language: sub.language || 'javascript',
          code: sub.code || '',
          status: sub.status || 'SUBMITTED',
          passedCount: Number(sub.passedCount || 0),
          totalCount: Number(sub.totalCount || 0),
          runtimeMs: Number(sub.runtimeMs || 0),
        });
      }
    }
    practiceDb.close();
    console.log(`[Migrate] Coding challenges/Assignments (${problems.length}) synced.`);
  }

  // 4. Migrate Progress -> StudentProgress
  const progressDb = await openSqlite(SQL, 'progress-service/prisma/progress.sqlite');
  if (progressDb) {
    const statsRows = queryAll(progressDb, 'SELECT * FROM UserStats');
    const topicsRows = queryAll(progressDb, 'SELECT * FROM TopicProgress');
    const problemsRows = queryAll(progressDb, 'SELECT * FROM ProblemProgress');
    const activityRows = queryAll(progressDb, 'SELECT * FROM ActivityLog');

    for (const st of statsRows) {
      const targetUserId = userIdMap.get(st.userId);
      if (!targetUserId) continue;

      const userTopics = topicsRows
        .filter((t) => t.userId === st.userId)
        .map((t) => ({
          subjectSlug: t.subjectSlug,
          topicSlug: t.topicSlug,
          completedAt: t.completedAt ? new Date(t.completedAt) : new Date(),
        }));

      const userProblems = problemsRows
        .filter((p) => p.userId === st.userId)
        .map((p) => ({
          problemSlug: p.problemSlug,
          difficulty: p.difficulty,
          solvedAt: p.solvedAt ? new Date(p.solvedAt) : new Date(),
        }));

      const userActs = activityRows
        .filter((a) => a.userId === st.userId)
        .map((a) => ({
          type: a.type,
          title: a.title,
          xpEarned: Number(a.xpEarned || 10),
          createdAt: a.createdAt ? new Date(a.createdAt) : new Date(),
        }));

      await StudentProgress.updateOne(
        { userId: targetUserId },
        {
          $setOnInsert: {
            userId: targetUserId,
            streakDays: Number(st.streakDays || 1),
            lastActiveDate: st.lastActiveDate || new Date().toISOString().slice(0, 10),
            totalSolved: Number(st.totalSolved || 0),
            totalNotesRead: Number(st.totalNotesRead || 0),
            xp: Number(st.xp || 0),
            completedLessons: userTopics,
            solvedProblems: userProblems,
            activities: userActs,
          },
        },
        { upsert: true }
      );
    }
    progressDb.close();
    console.log(`[Migrate] StudentProgress synced (${statsRows.length} records checked).`);
  }

  // 5. Migrate Editor Snippets (only snippets owned by known users)
  const editorDb = await openSqlite(SQL, 'editor-service/prisma/editor.sqlite');
  if (editorDb) {
    const snippets = queryAll(editorDb, 'SELECT * FROM CodeSnippet');
    for (const sn of snippets) {
      const targetUserId = userIdMap.get(sn.userId);
      if (!targetUserId) continue;
      const dup = await CodeSnippet.findOne({ userId: targetUserId, title: sn.title, code: sn.code });
      if (!dup) {
        await CodeSnippet.create({
          userId: targetUserId,
          title: sn.title,
          language: sn.language,
          code: sn.code,
          stdin: sn.stdin || '',
          output: sn.output || '',
          executionTimeMs: sn.executionTimeMs ? Number(sn.executionTimeMs) : null,
        });
      }
    }
    editorDb.close();
  }

  // 6. Migrate Admissions
  const admDb = await openSqlite(SQL, 'admission-service/prisma/admission.sqlite');
  if (admDb) {
    const apps = queryAll(admDb, 'SELECT * FROM Application');
    for (const a of apps) {
      await AdmissionApplication.updateOne(
        { applicationId: a.applicationId },
        {
          $setOnInsert: {
            applicationId: a.applicationId,
            fullName: a.fullName,
            fatherName: a.fatherName,
            motherName: a.motherName || null,
            dob: a.dob ? new Date(a.dob) : new Date('2004-01-01'),
            gender: a.gender || 'Other',
            email: String(a.email).toLowerCase(),
            mobile: a.mobile,
            whatsapp: a.whatsapp || a.mobile,
            address: a.address || '',
            city: a.city || '',
            state: a.state || '',
            pincode: a.pincode || '',
            course: a.course || 'Full Stack',
            batchTiming: a.batchTiming || 'Evening',
            education: a.education || 'Graduate',
            source: a.source || null,
            message: a.message || null,
            status: a.status || 'IN_PROCESS',
            submittedAt: a.submittedAt ? new Date(a.submittedAt) : new Date(),
          },
        },
        { upsert: true }
      );
    }
    admDb.close();
    console.log(`[Migrate] Admission applications (${apps.length}) synced.`);
  }

  // 7. Migrate Contact Messages
  const contactDb = await openSqlite(SQL, 'contact-service/prisma/contact.sqlite');
  if (contactDb) {
    const msgs = queryAll(contactDb, 'SELECT * FROM ContactMessage');
    for (const m of msgs) {
      const dup = await ContactMessage.findOne({
        email: String(m.email).toLowerCase(),
        subject: m.subject,
        message: m.message,
      });
      if (!dup) {
        await ContactMessage.create({
          name: m.name,
          email: String(m.email).toLowerCase(),
          phone: m.phone || null,
          subject: m.subject,
          message: m.message,
          status: m.status === 'RESOLVED' ? 'RESOLVED' : 'NEW',
        });
      }
    }
    contactDb.close();
    console.log(`[Migrate] Contact messages (${msgs.length}) synced.`);
  }

  console.log('[Migrate] Complete! Zero records overwritten or deleted.');
}

if (require.main === module) {
  runMigration()
    .then(() => mongoose.disconnect())
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[Migrate] Error:', err);
      process.exit(1);
    });
}

module.exports = { runMigration };
