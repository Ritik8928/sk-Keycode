const { Notification, User } = require('./models');

/**
 * Resolves a User document from either an explicit userId or email address.
 */
async function resolveTargetUser(submittedByUserId, email) {
  if (submittedByUserId) {
    const byId = await User.findById(submittedByUserId).select('_id email').lean();
    if (byId) return byId;
  }
  if (email) {
    return User.findOne({ email: String(email).toLowerCase().trim() })
      .select('_id email')
      .lean();
  }
  return null;
}

/**
 * Creates a targeted notification when Admin approves or rejects a Join Us application.
 */
async function createApplicationDecisionNotification(application, status, adminUserId = null) {
  if (!application || !['APPROVED', 'REJECTED'].includes(status)) return null;
  const targetUser = await resolveTargetUser(application.submittedByUserId, application.email);
  const recipientEmail = String(application.email || targetUser?.email || '').toLowerCase().trim() || null;

  const approved = status === 'APPROVED';
  const title = approved
    ? `Join Us Application Approved (${application.applicationId})`
    : `Join Us Application Rejected (${application.applicationId})`;
  const message = approved
    ? `Congratulations ${application.fullName}! Your Join Us application (${application.applicationId}) for ${application.course} (${application.batchTiming} Batch) has been approved by SK Classes.`
    : `Update on your Join Us application (${application.applicationId}) for ${application.course}: your application was not approved at this time. Please contact SK Classes for guidance.`;

  return Notification.create({
    recipientUserId: targetUser?._id || application.submittedByUserId || null,
    recipientEmail,
    audience: 'USER',
    type: 'APPLICATION_STATUS',
    title,
    message,
    priority: approved ? 'IMPORTANT' : 'NORMAL',
    metadata: {
      applicationId: application.applicationId,
      status,
      course: application.course,
      batchTiming: application.batchTiming,
    },
    createdBy: adminUserId || null,
  });
}

/**
 * Broadcasts a notification to all students when Admin publishes a new assignment.
 */
async function createAssignmentNotification(assignment, adminUserId = null) {
  if (!assignment) return null;
  const descPreview = String(assignment.description || '').trim();
  const shortDesc = descPreview.length > 140 ? `${descPreview.slice(0, 137)}...` : descPreview;

  return Notification.create({
    recipientUserId: null,
    recipientEmail: null,
    audience: 'ALL_STUDENTS',
    type: 'ASSIGNMENT_PUBLISHED',
    title: `New Assignment Published: ${assignment.title}`,
    message: `A new ${assignment.difficulty || 'Medium'} assignment in ${assignment.category || 'Coursework'} (${assignment.maxMarks ?? 100} marks) has been published. ${shortDesc}`,
    priority: 'IMPORTANT',
    metadata: {
      assignmentId: assignment._id ? assignment._id.toString() : assignment.id,
      slug: assignment.slug,
      title: assignment.title,
      category: assignment.category,
      difficulty: assignment.difficulty,
      maxMarks: assignment.maxMarks ?? 100,
      description: assignment.description,
      instructions: assignment.instructions || '',
      dueDate: assignment.dueDate || null,
    },
    createdBy: adminUserId || null,
  });
}

/**
 * Broadcasts an announcement or important update to all students.
 */
async function createAnnouncementNotification({ title, message, priority = 'NORMAL', adminUserId = null }) {
  return Notification.create({
    recipientUserId: null,
    recipientEmail: null,
    audience: 'ALL_STUDENTS',
    type: 'ANNOUNCEMENT',
    title: String(title || '').trim(),
    message: String(message || '').trim(),
    priority: ['NORMAL', 'IMPORTANT', 'URGENT'].includes(priority) ? priority : 'NORMAL',
    metadata: {
      category: priority === 'URGENT' ? 'Important Update' : priority === 'IMPORTANT' ? 'Important Update' : 'Announcement',
    },
    createdBy: adminUserId || null,
  });
}

/**
 * Builds the MongoDB visibility filter for a student/user's notifications.
 */
function buildNotificationFilterForUser(reqUser) {
  const email = String(reqUser.email || '').toLowerCase().trim();
  const orClauses = [
    { audience: 'USER', recipientUserId: reqUser.userId },
    { audience: 'ALL_STUDENTS' },
  ];
  if (email) {
    orClauses.push({ audience: 'USER', recipientEmail: email });
  }
  return { $or: orClauses };
}

function serializeNotification(doc, viewerUserId) {
  const obj = typeof doc?.toObject === 'function' ? doc.toObject() : { ...doc };
  const uidStr = String(viewerUserId || '');
  const readList = Array.isArray(obj.readByUserIds) ? obj.readByUserIds.map((id) => id.toString()) : [];
  return {
    id: obj._id.toString(),
    type: obj.type,
    audience: obj.audience,
    title: obj.title,
    message: obj.message,
    priority: obj.priority || 'NORMAL',
    metadata: obj.metadata || {},
    isRead: uidStr ? readList.includes(uidStr) : false,
    createdAt: obj.createdAt,
  };
}

module.exports = {
  createApplicationDecisionNotification,
  createAssignmentNotification,
  createAnnouncementNotification,
  buildNotificationFilterForUser,
  serializeNotification,
};
