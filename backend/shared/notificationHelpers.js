const { toIdString } = require('./repositories/common');
const userRepo = require('./repositories/userRepo');
const notificationRepo = require('./repositories/notificationRepo');

/**
 * Resolves a User record from either an explicit userId or email address.
 */
async function resolveTargetUser(submittedByUserId, email, conn = null) {
  if (submittedByUserId) {
    const byId = await userRepo.findById(submittedByUserId, conn);
    if (byId) return byId;
  }
  if (email) {
    return userRepo.findByEmail(email, conn);
  }
  return null;
}

/**
 * Creates a targeted notification when Admin approves or rejects a Join Us application.
 */
async function createApplicationDecisionNotification(application, status, adminUserId = null, conn = null) {
  if (!application || !['APPROVED', 'REJECTED'].includes(status)) return null;
  const targetUser = await resolveTargetUser(application.submittedByUserId, application.email, conn);
  const recipientEmail = String(application.email || targetUser?.email || '').toLowerCase().trim() || null;

  const approved = status === 'APPROVED';
  const title = approved
    ? `Join Us Application Approved (${application.applicationId})`
    : `Join Us Application Rejected (${application.applicationId})`;
  const message = approved
    ? `Congratulations ${application.fullName}! Your Join Us application (${application.applicationId}) for ${application.course} (${application.batchTiming} Batch) has been approved by SK Classes.`
    : `Update on your Join Us application (${application.applicationId}) for ${application.course}: your application was not approved at this time. Please contact SK Classes for guidance.`;

  return notificationRepo.createNotification(
    {
      recipientUserId: targetUser?.id || toIdString(application.submittedByUserId) || null,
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
      createdBy: toIdString(adminUserId) || null,
    },
    conn
  );
}

/**
 * Broadcasts a notification to all students when Admin publishes a new assignment.
 */
async function createAssignmentNotification(assignment, adminUserId = null, conn = null) {
  if (!assignment) return null;
  const descPreview = String(assignment.description || '').trim();
  const shortDesc = descPreview.length > 140 ? `${descPreview.slice(0, 137)}...` : descPreview;

  return notificationRepo.createNotification(
    {
      recipientUserId: null,
      recipientEmail: null,
      audience: 'ALL_STUDENTS',
      type: 'ASSIGNMENT_PUBLISHED',
      title: `New Assignment Published: ${assignment.title}`,
      message: `A new ${assignment.difficulty || 'Medium'} assignment in ${assignment.category || 'Coursework'} (${assignment.maxMarks ?? 100} marks) has been published. ${shortDesc}`,
      priority: 'IMPORTANT',
      metadata: {
        assignmentId: toIdString(assignment.id || assignment._id),
        slug: assignment.slug,
        title: assignment.title,
        category: assignment.category,
        difficulty: assignment.difficulty,
        maxMarks: assignment.maxMarks ?? 100,
        description: assignment.description,
        instructions: assignment.instructions || '',
        dueDate: assignment.dueDate || null,
      },
      createdBy: toIdString(adminUserId) || null,
    },
    conn
  );
}

/**
 * Broadcasts an announcement or important update to all students.
 */
async function createAnnouncementNotification(
  { title, message, priority = 'NORMAL', adminUserId = null },
  conn = null
) {
  const validPriority = ['NORMAL', 'IMPORTANT', 'URGENT'].includes(priority) ? priority : 'NORMAL';
  return notificationRepo.createNotification(
    {
      recipientUserId: null,
      recipientEmail: null,
      audience: 'ALL_STUDENTS',
      type: 'ANNOUNCEMENT',
      title: String(title || '').trim(),
      message: String(message || '').trim(),
      priority: validPriority,
      metadata: {
        category:
          validPriority === 'URGENT'
            ? 'Important Update'
            : validPriority === 'IMPORTANT'
            ? 'Important Update'
            : 'Announcement',
      },
      createdBy: toIdString(adminUserId) || null,
    },
    conn
  );
}

/**
 * Builds the normalized notification visibility scope for MySQL repository queries.
 */
function buildNotificationFilterForUser(reqUser) {
  return notificationRepo.normalizeVisibilityUser(reqUser);
}

function serializeNotification(doc, viewerUserId) {
  const obj = typeof doc?.toObject === 'function' ? doc.toObject() : { ...doc };
  let isRead = Boolean(obj.isRead);
  if (obj.isRead === undefined && Array.isArray(obj.readByUserIds)) {
    const uidStr = String(viewerUserId || '');
    isRead = uidStr ? obj.readByUserIds.map((id) => toIdString(id)).includes(uidStr) : false;
  }
  return {
    id: toIdString(obj.id || obj._id),
    type: obj.type,
    audience: obj.audience,
    title: obj.title,
    message: obj.message,
    priority: obj.priority || 'NORMAL',
    metadata: obj.metadata || {},
    isRead,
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
