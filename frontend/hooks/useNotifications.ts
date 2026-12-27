'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { SERVICE_URLS, apiFetch } from '@/lib/api';

export interface StudentNotification {
  id: string;
  type: 'APPLICATION_STATUS' | 'ASSIGNMENT_PUBLISHED' | 'ANNOUNCEMENT';
  audience: 'USER' | 'ALL_STUDENTS';
  title: string;
  message: string;
  priority: 'NORMAL' | 'IMPORTANT' | 'URGENT';
  metadata?: {
    applicationId?: string;
    status?: string;
    course?: string;
    batchTiming?: string;
    assignmentId?: string;
    slug?: string;
    title?: string;
    category?: string;
    difficulty?: string;
    maxMarks?: number;
    description?: string;
    instructions?: string;
    dueDate?: string | null;
    [key: string]: unknown;
  };
  isRead: boolean;
  createdAt: string;
}

const NOTIFY_EVENT = 'sk-notifications-updated';

interface NotifyEventDetail {
  action: 'mark-read' | 'mark-all' | 'sync';
  id?: string;
  unreadCount?: number;
}

export function formatNotificationDateTime(iso: string) {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) {
    return { dateStr: '—', timeStr: '' };
  }
  const dateStr = dt.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const timeStr = dt.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
  return { dateStr, timeStr };
}

export function useNotifications(enabled: boolean) {
  const [notifications, setNotifications] = useState<StudentNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const inFlightRef = useRef(false);
  const lastFetchedAtRef = useRef(0);

  const refresh = useCallback(async (force = false) => {
    if (!enabled) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    const now = Date.now();
    if (inFlightRef.current || (!force && now - lastFetchedAtRef.current < 3000)) {
      return;
    }
    inFlightRef.current = true;
    setLoading(true);
    try {
      const data = await apiFetch<{ notifications: StudentNotification[]; unreadCount: number }>(
        `${SERVICE_URLS.auth}/api/notifications`
      );
      lastFetchedAtRef.current = Date.now();
      setNotifications(data.notifications || []);
      setUnreadCount(typeof data.unreadCount === 'number' ? data.unreadCount : 0);
    } catch {
      // Keep existing state on transient errors
    } finally {
      inFlightRef.current = false;
      setLoading(false);
    }
  }, [enabled]);

  useEffect(() => {
    refresh(true);
    if (!enabled) return;

    const onSync = (ev: Event) => {
      const detail = (ev as CustomEvent<NotifyEventDetail>).detail;
      if (!detail) {
        refresh(true);
        return;
      }
      if (detail.action === 'mark-all') {
        setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
        setUnreadCount(0);
      } else if (detail.action === 'mark-read' && detail.id) {
        setNotifications((prev) =>
          prev.map((n) => (n.id === detail.id ? { ...n, isRead: true } : n))
        );
        if (typeof detail.unreadCount === 'number') {
          setUnreadCount(detail.unreadCount);
        } else {
          setUnreadCount((prev) => Math.max(0, prev - 1));
        }
      } else if (detail.action === 'sync') {
        refresh(true);
      }
    };
    const onFocus = () => refresh(false);
    const timer = window.setInterval(() => refresh(true), 30000);
    window.addEventListener(NOTIFY_EVENT, onSync);
    window.addEventListener('focus', onFocus);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener(NOTIFY_EVENT, onSync);
      window.removeEventListener('focus', onFocus);
    };
  }, [enabled, refresh]);

  const markAsRead = useCallback(async (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
    );
    setUnreadCount((prev) => Math.max(0, prev - 1));
    window.dispatchEvent(
      new CustomEvent<NotifyEventDetail>(NOTIFY_EVENT, {
        detail: { action: 'mark-read', id },
      })
    );
    try {
      const res = await apiFetch<{ notification: StudentNotification; unreadCount: number }>(
        `${SERVICE_URLS.auth}/api/notifications/${encodeURIComponent(id)}/read`,
        { method: 'PATCH' }
      );
      if (typeof res.unreadCount === 'number') {
        setUnreadCount(res.unreadCount);
        window.dispatchEvent(
          new CustomEvent<NotifyEventDetail>(NOTIFY_EVENT, {
            detail: { action: 'mark-read', id, unreadCount: res.unreadCount },
          })
        );
      }
    } catch {
      refresh(true);
    }
  }, [refresh]);

  const markAllAsRead = useCallback(async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
    window.dispatchEvent(
      new CustomEvent<NotifyEventDetail>(NOTIFY_EVENT, {
        detail: { action: 'mark-all' },
      })
    );
    try {
      await apiFetch(`${SERVICE_URLS.auth}/api/notifications/read-all`, {
        method: 'POST',
      });
    } catch {
      refresh(true);
    }
  }, [refresh]);

  return {
    notifications,
    unreadCount,
    loading,
    refresh,
    markAsRead,
    markAllAsRead,
  };
}
