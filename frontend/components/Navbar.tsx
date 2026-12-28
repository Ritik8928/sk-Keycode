'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Bell,
  Check,
  CheckCheck,
  ClipboardList,
  GraduationCap,
  Loader2,
  LogOut,
  Megaphone,
  Menu,
  User,
  Users,
  X,
} from 'lucide-react';
import { useAuthStore } from '@/hooks/useAuthStore';
import {
  StudentNotification,
  formatNotificationDateTime,
  useNotifications,
} from '@/hooks/useNotifications';
import NotificationDetailModal from '@/components/NotificationModal/NotificationDetailModal';
import styles from './Navbar.module.css';

const studentLinks = [
  { href: '/', label: 'Home' },
  { href: '/notes', label: 'Learn' },
  { href: '/editor', label: 'CodeLab' },
  { href: '/practice', label: 'Challenges' },
  { href: '/chatbot', label: 'SK Tutor' },
  { href: '/about', label: 'About' },
  { href: '/contact', label: 'Contact' },
];

export default function Navbar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [selectedNotif, setSelectedNotif] = useState<StudentNotification | null>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  const { user, logoutPhase, logout, refreshSession } = useAuthStore();
  const isLoggingOut = logoutPhase !== 'idle';
  const isStudent = Boolean(user && user.role === 'STUDENT');
  const {
    notifications,
    unreadCount,
    loading: notifLoading,
    refresh: refreshNotifs,
    markAsRead,
    markAllAsRead,
  } = useNotifications(isStudent);

  useEffect(() => {
    refreshSession();
  }, [refreshSession]);

  useEffect(() => {
    setMobileOpen(false);
    setNotifOpen(false);
    if (isStudent) {
      refreshNotifs();
    }
  }, [pathname, isStudent, refreshNotifs]);

  useEffect(() => {
    if (!notifOpen) return;
    function handleOutside(e: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setNotifOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [notifOpen]);

  const navLinks =
    user?.role === 'ADMIN'
      ? [...studentLinks, { href: '/portfolio', label: 'SK Community' }]
      : studentLinks;

  const isViewingOwnPortfolio =
    Boolean(user) && pathname === `/portfolio/${user?.studentId}`;

  function renderNotifIcon(n: StudentNotification) {
    if (n.type === 'APPLICATION_STATUS') return <GraduationCap size={15} />;
    if (n.type === 'ASSIGNMENT_PUBLISHED') return <ClipboardList size={15} />;
    return <Megaphone size={15} />;
  }

  function handleOpenNotif(n: StudentNotification, e: React.MouseEvent<HTMLButtonElement>) {
    e.preventDefault();
    e.stopPropagation();
    const preservedScrollY = typeof window !== 'undefined' ? window.scrollY : 0;
    if (!n.isRead) {
      markAsRead(n.id);
    }
    setNotifOpen(false);
    setSelectedNotif(n);
    if (typeof window !== 'undefined') {
      requestAnimationFrame(() => {
        if (Math.abs(window.scrollY - preservedScrollY) > 2) {
          window.scrollTo({ top: preservedScrollY, behavior: 'auto' });
        }
      });
    }
  }

  function handleMarkReadClick(id: string, e: React.MouseEvent<HTMLButtonElement>) {
    e.preventDefault();
    e.stopPropagation();
    const preservedScrollY = typeof window !== 'undefined' ? window.scrollY : 0;
    markAsRead(id);
    if (typeof window !== 'undefined') {
      requestAnimationFrame(() => {
        if (Math.abs(window.scrollY - preservedScrollY) > 2) {
          window.scrollTo({ top: preservedScrollY, behavior: 'auto' });
        }
      });
    }
  }

  function handleMarkAllClick(e: React.MouseEvent<HTMLButtonElement>) {
    e.preventDefault();
    e.stopPropagation();
    const preservedScrollY = typeof window !== 'undefined' ? window.scrollY : 0;
    markAllAsRead();
    if (typeof window !== 'undefined') {
      requestAnimationFrame(() => {
        if (Math.abs(window.scrollY - preservedScrollY) > 2) {
          window.scrollTo({ top: preservedScrollY, behavior: 'auto' });
        }
      });
    }
  }

  return (
    <>
      <header className={styles.header} ref={notifRef}>
        <div className={styles.glassBar}>
          <Link href="/" className={styles.brand}>
            <img
              src="/logo.svg"
              alt="SK Classes — Key of Success"
              width={40}
              height={40}
              className={styles.logoImg}
            />
            <div>
              <div className={styles.brandTitle}>SK KeyCode</div>
              <div className={styles.brandTag}>SK Classes</div>
            </div>
          </Link>

          <nav className={styles.nav} aria-label="Primary Navigation">
            {navLinks.map((item) => {
              const active =
                item.href === '/'
                  ? pathname === '/'
                  : pathname === item.href || pathname.startsWith(`${item.href}/`);
              const isProtected = ['/notes', '/editor', '/practice', '/chatbot', '/portfolio'].includes(
                item.href
              );
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch={isProtected ? false : undefined}
                  className={`${styles.link} ${active ? styles.activeLink : ''}`}
                >
                  {item.label}
                </Link>
              );
            })}
            <Link
              href="/admission"
              className={`${styles.admissionLink} ${pathname.startsWith('/admission') ? styles.admissionActive : ''}`}
            >
              <GraduationCap size={14} /> Join Us
            </Link>
          </nav>

          <div className={styles.rightActions}>
            {isStudent && (
              <button
                type="button"
                className={styles.notifBtn}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  const next = !notifOpen;
                  setNotifOpen(next);
                  if (next) refreshNotifs(true);
                }}
                aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}`}
                aria-expanded={notifOpen}
              >
                <Bell size={16} />
                {unreadCount > 0 && (
                  <span className={styles.notifBadge}>
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </button>
            )}

            {user ? (
              <div className={styles.userGroup}>
                <Link
                  href={user.role === 'ADMIN' ? '/admin' : `/portfolio/${user.studentId}`}
                  prefetch={false}
                  className={styles.userPill}
                  title={
                    user.role === 'ADMIN'
                      ? 'Open Admin Panel'
                      : `Open ${user.name}'s Personal Portfolio (${user.officialStudentId || user.studentId})`
                  }
                >
                  {user.role === 'ADMIN' ? <Users size={14} /> : <User size={14} />}
                  <span
                    className={styles.userPillText}
                    style={{ fontFamily: isViewingOwnPortfolio ? 'inherit' : 'var(--font-mono)' }}
                  >
                    {user.role === 'ADMIN'
                      ? 'Admin'
                      : isViewingOwnPortfolio
                      ? user.name
                      : user.officialStudentId || user.studentId}
                  </span>
                </Link>
                <button
                  type="button"
                  className={`${styles.iconBtn} ${styles.logoutInline}`}
                  disabled={isLoggingOut}
                  onClick={() => {
                    setMobileOpen(false);
                    setNotifOpen(false);
                    setSelectedNotif(null);
                    void logout();
                  }}
                  title={isLoggingOut ? 'Signing out...' : `Signed in as ${user.name} (Click to logout)`}
                  aria-label={isLoggingOut ? 'Signing out...' : 'Logout'}
                >
                  {isLoggingOut ? (
                    <Loader2 size={14} className={styles.logoutSpin} />
                  ) : (
                    <LogOut size={14} />
                  )}
                </button>
              </div>
            ) : isLoggingOut ? (
              <span className={styles.signingOutPill}>
                <Loader2 size={13} className={styles.logoutSpin} /> Signing out...
              </span>
            ) : (
              <Link href="/auth/login" className={styles.authBtn}>
                Login
              </Link>
            )}

            <button
              type="button"
              className={styles.mobileToggle}
              onClick={() => setMobileOpen((o) => !o)}
              aria-label="Toggle mobile menu"
            >
              {mobileOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>

        {isStudent && notifOpen && (
          <div className={styles.notifAnchor}>
            <div
              className={styles.notifPanel}
              role="dialog"
              aria-label="Student Notifications"
              onClick={(e) => e.stopPropagation()}
            >
              <div className={styles.notifHeader}>
                <div className={styles.notifTitleGroup}>
                  <strong>Notifications</strong>
                  <span className={styles.notifUnreadPill}>
                    {unreadCount} unread
                  </span>
                </div>
                <div className={styles.notifHeaderActions}>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      className={styles.markAllBtn}
                      onClick={handleMarkAllClick}
                    >
                      <CheckCheck size={13} /> Mark all read
                    </button>
                  )}
                  <button
                    type="button"
                    className={styles.notifCloseBtn}
                    onClick={() => setNotifOpen(false)}
                    aria-label="Close notifications"
                  >
                    <X size={14} />
                  </button>
                </div>
              </div>

              <div className={styles.notifList}>
                {notifLoading && notifications.length === 0 ? (
                  <div className={styles.notifEmpty}>Loading notifications...</div>
                ) : notifications.length === 0 ? (
                  <div className={styles.notifEmpty}>
                    No notifications yet. You&apos;ll be notified when your Join Us application is reviewed, new assignments are published, or SK Classes shares an update.
                  </div>
                ) : (
                  notifications.map((n) => {
                    const { dateStr, timeStr } = formatNotificationDateTime(n.createdAt);
                    return (
                      <div
                        key={n.id}
                        className={`${styles.notifItem} ${!n.isRead ? styles.notifItemUnread : ''}`}
                      >
                        <button
                          type="button"
                          className={styles.notifItemBodyBtn}
                          onClick={(e) => handleOpenNotif(n, e)}
                        >
                          <div className={styles.notifIconWrap}>
                            {renderNotifIcon(n)}
                          </div>
                          <div className={styles.notifContent}>
                            <div className={styles.notifItemTop}>
                              <span className={styles.notifTypeTag}>
                                {n.type === 'APPLICATION_STATUS'
                                  ? 'Application'
                                  : n.type === 'ASSIGNMENT_PUBLISHED'
                                  ? 'Assignment'
                                  : n.priority === 'URGENT' || n.priority === 'IMPORTANT'
                                  ? 'Important Update'
                                  : 'Announcement'}
                              </span>
                              {!n.isRead && <span className={styles.unreadDot} title="Unread" />}
                            </div>
                            <strong className={styles.notifItemTitle}>{n.title}</strong>
                            <p className={styles.notifItemMsg}>{n.message}</p>
                            <div className={styles.notifMetaTime}>
                              <span>{dateStr}</span>
                              <span>•</span>
                              <span>{timeStr}</span>
                            </div>
                          </div>
                        </button>

                        {!n.isRead && (
                          <button
                            type="button"
                            className={styles.markReadBtn}
                            onClick={(e) => handleMarkReadClick(n.id, e)}
                            title="Mark as read"
                          >
                            <Check size={12} /> Mark read
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        )}

        {mobileOpen && (
          <div className={styles.mobileDrawer}>
            <Link href="/admission" className={styles.admissionLink} onClick={() => setMobileOpen(false)}>
              <GraduationCap size={15} /> Join Us (Admission)
            </Link>
            {user && (
              <Link
                href={user.role === 'ADMIN' ? '/admin' : `/portfolio/${user.studentId}`}
                className={styles.link}
                onClick={() => setMobileOpen(false)}
              >
                {user.role === 'ADMIN'
                  ? 'Admin Panel'
                  : isViewingOwnPortfolio
                  ? user.name
                  : user.officialStudentId || user.studentId}
              </Link>
            )}
            {navLinks.map((item) => {
              const active =
                item.href === '/'
                  ? pathname === '/'
                  : pathname === item.href || pathname.startsWith(`${item.href}/`);
              const isProtected = ['/notes', '/editor', '/practice', '/chatbot', '/portfolio'].includes(
                item.href
              );
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch={isProtected ? false : undefined}
                  className={`${styles.link} ${active ? styles.activeLink : ''}`}
                  onClick={() => setMobileOpen(false)}
                >
                  {item.label}
                </Link>
              );
            })}
            {user ? (
              <button
                type="button"
                className={styles.link}
                disabled={isLoggingOut}
                style={{ textAlign: 'left', color: 'var(--danger)' }}
                onClick={() => {
                  setMobileOpen(false);
                  void logout();
                }}
              >
                {isLoggingOut ? 'Signing out...' : `Logout (${user.name})`}
              </button>
            ) : isLoggingOut ? (
              <span className={styles.link} style={{ color: 'var(--text-secondary)' }}>
                Signing out...
              </span>
            ) : (
              <Link href="/auth/login" className={styles.link} onClick={() => setMobileOpen(false)}>
                Login
              </Link>
            )}
          </div>
        )}
      </header>

      <NotificationDetailModal
        notification={selectedNotif}
        studentId={user?.studentId}
        onClose={() => setSelectedNotif(null)}
      />
    </>
  );
}
