const mongoose = require('mongoose');

const { Schema } = mongoose;

const userSchema = new Schema(
  {
    legacyId: { type: String, index: true, sparse: true },
    studentId: { type: String, required: true, unique: true, trim: true },
    registrationId: { type: String, unique: true, sparse: true, trim: true },
    officialStudentId: { type: String, unique: true, sparse: true, trim: true },
    adminUserId: { type: String, unique: true, sparse: true, trim: true },
    firstName: { type: String, default: null, trim: true },
    middleName: { type: String, default: null, trim: true },
    lastName: { type: String, default: null, trim: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    authProvider: { type: String, enum: ['local', 'google', 'both'], default: 'local' },
    hasPassword: { type: Boolean, default: true },
    role: { type: String, enum: ['STUDENT', 'ADMIN'], default: 'STUDENT', index: true },
    isSelfRegistered: { type: Boolean, default: false, index: true },
    isOfficialStudent: { type: Boolean, default: false, index: true },
    officialRegisteredAt: { type: Date, default: null },
    status: {
      type: String,
      enum: ['ACTIVE', 'INACTIVE', 'SUSPENDED'],
      default: 'ACTIVE',
      index: true,
    },
    lastLoginAt: { type: Date, default: null },
    passwordChangedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'users' }
);

const studentProfileSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    studentId: { type: String, required: true, unique: true, trim: true },
    registrationId: { type: String, default: null, index: true, sparse: true },
    officialStudentId: { type: String, default: null, index: true, sparse: true },
    applicationId: { type: String, default: null, index: true, sparse: true },
    firstName: { type: String, default: null, trim: true },
    middleName: { type: String, default: null, trim: true },
    lastName: { type: String, default: null, trim: true },
    fullName: { type: String, required: true, trim: true },
    fatherName: { type: String, default: null },
    motherName: { type: String, default: null },
    dob: { type: String, default: null },
    gender: { type: String, default: null },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, default: null },
    whatsapp: { type: String, default: null },
    address: { type: String, default: null },
    city: { type: String, default: null },
    state: { type: String, default: null },
    pincode: { type: String, default: null },
    course: { type: String, default: null },
    batchTiming: { type: String, default: null },
    education: { type: String, default: null },
    source: { type: String, default: null },
    admissionMessage: { type: String, default: null },
  },
  { timestamps: true, collection: 'studentprofiles' }
);

const certificateSubSchema = new Schema(
  {
    certificateUuid: { type: String, default: '' },
    title: { type: String, required: true, trim: true },
    issuer: { type: String, default: 'SK Classes', trim: true },
    courseName: { type: String, default: '' },
    teacherName: { type: String, default: 'Sahil Khan' },
    issueDate: { type: String, default: '' },
    solvedCount: { type: Number, default: 0 },
    credentialUrl: { type: String, default: '' },
  },
  { _id: true }
);

const educationSubSchema = new Schema(
  {
    degree: { type: String, required: true, trim: true },
    institution: { type: String, default: '', trim: true },
    year: { type: String, default: '' },
    grade: { type: String, default: '' },
  },
  { _id: true }
);

const portfolioSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    studentId: { type: String, required: true, unique: true, trim: true },
    studentName: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    profilePhoto: { type: String, default: '' },
    contactInfo: {
      phone: { type: String, default: '' },
      whatsapp: { type: String, default: '' },
      city: { type: String, default: '' },
      state: { type: String, default: '' },
      githubUrl: { type: String, default: '' },
      linkedinUrl: { type: String, default: '' },
      websiteUrl: { type: String, default: '' },
    },
    headline: { type: String, default: '' },
    portfolioDescription: { type: String, default: '' },
    skills: { type: [String], default: [] },
    programmingLanguages: { type: [String], default: [] },
    certificates: { type: [certificateSubSchema], default: [] },
    educationDetails: { type: [educationSubSchema], default: [] },
    isPublic: { type: Boolean, default: false },
  },
  { timestamps: true, collection: 'portfolios' }
);

const projectSchema = new Schema(
  {
    legacyId: { type: String, index: true, sparse: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    portfolioId: { type: Schema.Types.ObjectId, ref: 'Portfolio', default: null, index: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    techStack: { type: String, required: true, trim: true },
    repoUrl: { type: String, default: null },
    liveUrl: { type: String, default: null },
  },
  { timestamps: true, collection: 'projects' }
);

const courseSchema = new Schema(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    title: { type: String, required: true, trim: true },
    category: { type: String, default: 'Full Stack' },
    description: { type: String, default: '' },
    level: { type: String, default: 'Beginner to Pro' },
    duration: { type: String, default: '12 Weeks' },
    batchTimings: { type: [String], default: ['Morning', 'Afternoon', 'Evening', 'Weekend'] },
    isPublished: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
  },
  { timestamps: true, collection: 'courses' }
);

const subjectSchema = new Schema(
  {
    legacyId: { type: String, index: true, sparse: true },
    courseId: { type: Schema.Types.ObjectId, ref: 'Course', default: null, index: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    category: { type: String, default: 'Languages', index: true },
    description: { type: String, default: '' },
    icon: { type: String, default: 'Code2' },
    color: { type: String, default: '#6366f1' },
    order: { type: Number, default: 0, index: true },
  },
  { timestamps: true, collection: 'subjects' }
);

const lessonSchema = new Schema(
  {
    legacyId: { type: String, index: true, sparse: true },
    courseId: { type: Schema.Types.ObjectId, ref: 'Course', default: null, index: true },
    subjectId: { type: Schema.Types.ObjectId, ref: 'Subject', required: true, index: true },
    subjectSlug: { type: String, required: true, index: true },
    slug: { type: String, required: true, lowercase: true, trim: true },
    title: { type: String, required: true, trim: true },
    difficulty: { type: String, default: 'Beginner' },
    readTime: { type: String, default: '10 min read' },
    summary: { type: String, default: '' },
    contentMarkdown: { type: String, required: true },
    codeExample: { type: String, default: '' },
    language: { type: String, default: 'javascript' },
    order: { type: Number, default: 0, index: true },
  },
  { timestamps: true, collection: 'lessons' }
);
lessonSchema.index({ subjectId: 1, slug: 1 }, { unique: true });

const assignmentSchema = new Schema(
  {
    legacyId: { type: String, index: true, sparse: true },
    courseId: { type: Schema.Types.ObjectId, ref: 'Course', default: null, index: true },
    subjectId: { type: Schema.Types.ObjectId, ref: 'Subject', default: null, index: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    title: { type: String, required: true, trim: true },
    difficulty: { type: String, default: 'Medium', index: true },
    category: { type: String, default: 'Arrays', index: true },
    description: { type: String, required: true },
    instructions: { type: String, default: '' },
    examplesJson: { type: String, default: '[]' },
    constraints: { type: String, default: '' },
    starterCodeJson: { type: String, default: '{}' },
    testCasesJson: { type: String, default: '[]' },
    functionName: { type: String, default: 'solve' },
    hints: { type: String, default: '' },
    dueDate: { type: Date, default: null },
    maxMarks: { type: Number, default: 100 },
    isCodingChallenge: { type: Boolean, default: false, index: true },
    order: { type: Number, default: 0, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true, collection: 'assignments' }
);

const submissionSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    assignmentId: { type: Schema.Types.ObjectId, ref: 'Assignment', required: true, index: true },
    problemSlug: { type: String, default: null, index: true },
    language: { type: String, default: 'javascript' },
    code: { type: String, default: '' },
    notes: { type: String, default: '' },
    attachmentUrl: { type: String, default: '' },
    status: { type: String, default: 'SUBMITTED' },
    passedCount: { type: Number, default: 0 },
    totalCount: { type: Number, default: 0 },
    runtimeMs: { type: Number, default: 0 },
    score: { type: Number, default: null },
    feedback: { type: String, default: '' },
  },
  { timestamps: true, collection: 'submissions' }
);
submissionSchema.index({ userId: 1, createdAt: -1 });

const studentProgressSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    streakDays: { type: Number, default: 1 },
    lastActiveDate: { type: String, default: () => new Date().toISOString().slice(0, 10) },
    totalSolved: { type: Number, default: 0 },
    totalNotesRead: { type: Number, default: 0 },
    xp: { type: Number, default: 0, index: true },
    completedLessons: [
      {
        subjectSlug: String,
        topicSlug: String,
        lessonId: { type: Schema.Types.ObjectId, ref: 'Lesson', default: null },
        completedAt: { type: Date, default: Date.now },
      },
    ],
    solvedProblems: [
      {
        problemSlug: String,
        difficulty: String,
        solvedAt: { type: Date, default: Date.now },
      },
    ],
    activities: [
      {
        type: { type: String },
        title: String,
        xpEarned: { type: Number, default: 10 },
        createdAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true, collection: 'studentprogress' }
);

const sessionSchema = new Schema(
  {
    jti: { type: String, required: true, unique: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    userAgent: { type: String, default: '' },
    revokedAt: { type: Date, default: null },
    expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
  },
  { timestamps: true, collection: 'sessions' }
);

const passwordResetTokenSchema = new Schema(
  {
    tokenHash: { type: String, required: true, unique: true, index: true },
    otpHash: { type: String, default: null, index: true },
    purpose: { type: String, enum: ['STUDENT_OTP', 'ADMIN_RESET'], default: 'STUDENT_OTP' },
    attempts: { type: Number, default: 0 },
    verifiedAt: { type: Date, default: null },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    usedAt: { type: Date, default: null },
    expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
  },
  { timestamps: true, collection: 'passwordresettokens' }
);

const codeSnippetSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true },
    language: { type: String, required: true },
    code: { type: String, required: true },
    stdin: { type: String, default: '' },
    output: { type: String, default: '' },
    executionTimeMs: { type: Number, default: null },
  },
  { timestamps: true, collection: 'codesnippets' }
);
codeSnippetSchema.index({ userId: 1, updatedAt: -1 });

const admissionSchema = new Schema(
  {
    applicationId: { type: String, required: true, unique: true, index: true },
    submittedByUserId: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    fullName: { type: String, required: true, trim: true },
    fatherName: { type: String, required: true, trim: true },
    motherName: { type: String, default: null },
    dob: { type: Date, required: true },
    gender: { type: String, required: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    mobile: { type: String, required: true },
    whatsapp: { type: String, default: null },
    address: { type: String, required: true },
    city: { type: String, required: true },
    state: { type: String, required: true },
    pincode: { type: String, required: true },
    course: { type: String, required: true },
    batchTiming: { type: String, required: true },
    education: { type: String, required: true },
    source: { type: String, default: null },
    message: { type: String, default: null },
    status: { type: String, enum: ['IN_PROCESS', 'APPROVED', 'REJECTED'], default: 'IN_PROCESS' },
    submittedAt: { type: Date, default: Date.now },
    decidedAt: { type: Date, default: null },
    decidedBy: { type: String, default: null },
  },
  { timestamps: true, collection: 'admissions' }
);

const contactMessageSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, default: null },
    subject: { type: String, required: true, trim: true },
    message: { type: String, required: true },
    status: { type: String, enum: ['NEW', 'RESOLVED'], default: 'NEW' },
  },
  { timestamps: true, collection: 'contactmessages' }
);

const enquiryStatusHistorySchema = new Schema(
  {
    status: { type: String, required: true, trim: true },
    changedAt: { type: Date, default: Date.now },
    changedBy: { type: String, default: 'SYSTEM', trim: true },
    note: { type: String, default: '', trim: true },
  },
  { _id: false }
);

const enquirySchema = new Schema(
  {
    legacyContactMessageId: { type: String, unique: true, sparse: true, index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    phone: { type: String, default: '', trim: true },
    subject: { type: String, default: '', trim: true },
    course: { type: String, default: 'General Enquiry', trim: true },
    message: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: ['PENDING', 'IN_PROGRESS', 'RESOLVED', 'NEW', 'CONTACTED', 'CONVERTED', 'CLOSED'],
      default: 'PENDING',
      index: true,
    },
    statusHistory: { type: [enquiryStatusHistorySchema], default: [] },
  },
  { timestamps: true, collection: 'enquiries' }
);
enquirySchema.index({ createdAt: -1 });

const activitySchema = new Schema(
  {
    type: {
      type: String,
      enum: [
        'STUDENT_REGISTERED',
        'ADMISSION_SUBMITTED',
        'ENQUIRY_SUBMITTED',
        'ENQUIRY_STATUS_CHANGED',
        'STUDENT_DETAILS_UPDATED',
        'ACCOUNT_STATUS_CHANGED',
        'ANNOUNCEMENT_PUBLISHED',
        'ADMIN_ACTION',
      ],
      required: true,
      index: true,
    },
    description: { type: String, required: true, trim: true },
    relatedRecordId: { type: String, required: true, index: true },
    actorUserId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    actorRole: { type: String, enum: ['STUDENT', 'ADMIN', 'SYSTEM'], default: 'SYSTEM' },
  },
  { timestamps: true, collection: 'adminactivities' }
);
activitySchema.index({ createdAt: -1 });

const chatMessageSubSchema = new Schema(
  {
    role: { type: String, enum: ['user', 'assistant', 'system'], required: true },
    content: { type: String, required: true },
    pageContext: { type: String, default: '/' },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const signupVerificationSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    otpHash: { type: String, required: true },
    attempts: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
  },
  { timestamps: true, collection: 'signupverifications' }
);

const chatSessionSchema = new Schema(
  {
    sessionId: { type: String, required: true, unique: true, index: true },
    userId: { type: String, default: 'guest', index: true },
    messages: { type: [chatMessageSubSchema], default: [] },
  },
  { timestamps: true, collection: 'chatsessions' }
);

const notificationSchema = new Schema(
  {
    recipientUserId: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    recipientEmail: { type: String, default: null, lowercase: true, trim: true, index: true },
    audience: {
      type: String,
      enum: ['USER', 'ALL_STUDENTS'],
      default: 'USER',
      index: true,
    },
    type: {
      type: String,
      enum: ['APPLICATION_STATUS', 'ASSIGNMENT_PUBLISHED', 'ANNOUNCEMENT'],
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    priority: {
      type: String,
      enum: ['NORMAL', 'IMPORTANT', 'URGENT'],
      default: 'NORMAL',
    },
    metadata: { type: Schema.Types.Mixed, default: {} },
    readByUserIds: { type: [Schema.Types.ObjectId], default: [], index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true, collection: 'notifications' }
);
notificationSchema.index({ audience: 1, createdAt: -1 });
notificationSchema.index({ recipientUserId: 1, createdAt: -1 });
notificationSchema.index({ recipientEmail: 1, createdAt: -1 });

module.exports = {
  User: mongoose.models.User || mongoose.model('User', userSchema),
  StudentProfile: mongoose.models.StudentProfile || mongoose.model('StudentProfile', studentProfileSchema),
  Portfolio: mongoose.models.Portfolio || mongoose.model('Portfolio', portfolioSchema),
  Project: mongoose.models.Project || mongoose.model('Project', projectSchema),
  Course: mongoose.models.Course || mongoose.model('Course', courseSchema),
  Subject: mongoose.models.Subject || mongoose.model('Subject', subjectSchema),
  Lesson: mongoose.models.Lesson || mongoose.model('Lesson', lessonSchema),
  Assignment: mongoose.models.Assignment || mongoose.model('Assignment', assignmentSchema),
  Submission: mongoose.models.Submission || mongoose.model('Submission', submissionSchema),
  StudentProgress: mongoose.models.StudentProgress || mongoose.model('StudentProgress', studentProgressSchema),
  Session: mongoose.models.Session || mongoose.model('Session', sessionSchema),
  PasswordResetToken:
    mongoose.models.PasswordResetToken || mongoose.model('PasswordResetToken', passwordResetTokenSchema),
  SignupVerification:
    mongoose.models.SignupVerification || mongoose.model('SignupVerification', signupVerificationSchema),
  CodeSnippet: mongoose.models.CodeSnippet || mongoose.model('CodeSnippet', codeSnippetSchema),
  AdmissionApplication:
    mongoose.models.AdmissionApplication || mongoose.model('AdmissionApplication', admissionSchema),
  ContactMessage: mongoose.models.ContactMessage || mongoose.model('ContactMessage', contactMessageSchema),
  Enquiry: mongoose.models.Enquiry || mongoose.model('Enquiry', enquirySchema),
  Activity: mongoose.models.Activity || mongoose.model('Activity', activitySchema),
  ChatSession: mongoose.models.ChatSession || mongoose.model('ChatSession', chatSessionSchema),
  Notification: mongoose.models.Notification || mongoose.model('Notification', notificationSchema),
};
