'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ExternalLink, X } from 'lucide-react';
import { StudentNotification, formatNotificationDateTime } from '@/hooks/useNotifications';
import styles from './NotificationDetailModal.module.css';

interface NotificationDetailModalProps {
  notification: StudentNotification | null;
  studentId?: string | null;
  onClose: () => void;
}

export default function NotificationDetailModal({
  notification,
  studentId,
  onClose,
}: NotificationDetailModalProps) {
  const [mounted, setMounted] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!notification) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        onClose();
      }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [notification, onClose]);

  if (!mounted || !notification) return null;

  const { dateStr, timeStr } = formatNotificationDateTime(notification.createdAt);
  const isAssignment = notification.type === 'ASSIGNMENT_PUBLISHED';
  const isApplication = notification.type === 'APPLICATION_STATUS';
  const isOnOwnPortal = Boolean(studentId && pathname === `/portfolio/${studentId}`);

  const assignmentHref = isAssignment
    ? `/assignments${
        notification.metadata?.slug || notification.metadata?.assignmentId
          ? `?highlight=${encodeURIComponent(
              String(notification.metadata.slug || notification.metadata.assignmentId)
            )}`
          : ''
      }`
    : null;

  const categoryLabel = isApplication
    ? 'Join Us Application Status'
    : isAssignment
    ? 'New Assignment Published'
    : notification.priority === 'URGENT' || notification.priority === 'IMPORTANT'
    ? 'Important Update'
    : 'Announcement';

  return createPortal(
    <div
      className={styles.backdrop}
      role="dialog"
      aria-modal="true"
      aria-label="Notification Details"
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
    >
      <div className={styles.card} onClick={(e) => e.stopPropagation()}>
        <div className={styles.head}>
          <div>
            <span className={styles.typeTag}>{categoryLabel}</span>
            <h3 className={styles.title}>{notification.title}</h3>
            <div className={styles.metaTime}>
              <span>{dateStr}</span>
              <span>•</span>
              <span>{timeStr}</span>
            </div>
          </div>
          <button
            type="button"
            className={styles.closeBtn}
            onClick={onClose}
            aria-label="Close notification details"
          >
            <X size={15} />
          </button>
        </div>

        <p className={styles.message}>{notification.message}</p>

        {isAssignment && notification.metadata?.description && (
          <div className={styles.extraBox}>
            <div className={styles.extraMeta}>
              {notification.metadata.category && (
                <span>
                  Category: <strong>{notification.metadata.category}</strong>
                </span>
              )}
              {notification.metadata.difficulty && (
                <span>
                  Difficulty: <strong>{notification.metadata.difficulty}</strong>
                </span>
              )}
              {notification.metadata.maxMarks !== undefined && (
                <span>
                  Max Marks: <strong>{notification.metadata.maxMarks}</strong>
                </span>
              )}
            </div>
            <div className={styles.extraDesc}>{notification.metadata.description}</div>
          </div>
        )}

        {isApplication && notification.metadata?.applicationId && (
          <div className={styles.extraBox}>
            <div className={styles.extraMeta}>
              <span>
                Application ID: <strong>{notification.metadata.applicationId}</strong>
              </span>
              {notification.metadata.status && (
                <span>
                  Status: <strong>{notification.metadata.status}</strong>
                </span>
              )}
              {notification.metadata.course && (
                <span>
                  Course: <strong>{notification.metadata.course}</strong>
                </span>
              )}
            </div>
          </div>
        )}

        <div className={styles.footer}>
          {assignmentHref && (
            <Link href={assignmentHref} className={styles.actionLink} onClick={onClose}>
              <ExternalLink size={14} /> Open Assignment
            </Link>
          )}
          {isApplication && studentId && !isOnOwnPortal && (
            <Link
              href={`/portfolio/${encodeURIComponent(studentId)}`}
              className={styles.actionLink}
              onClick={onClose}
            >
              <ExternalLink size={14} /> Open Student Portal
            </Link>
          )}
          <button type="button" className={styles.closeAction} onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
