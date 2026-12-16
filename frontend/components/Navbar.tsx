'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTheme } from 'next-themes';
import { GraduationCap, LogOut, Menu, Moon, Sun, User, Users, X } from 'lucide-react';
import { useAuthStore } from '@/hooks/useAuthStore';
import styles from './Navbar.module.css';

const studentLinks = [
  { href: '/', label: 'Home' },
  { href: '/notes', label: 'Learn' },
  { href: '/editor', label: 'CodeLab' },
  { href: '/practice', label: 'Challenges' },
  { href: '/chatbot', label: 'SK Tutor' },
  { href: '/about', label: 'About Us' },
];

export default function Navbar() {
  const pathname = usePathname();
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, logout, refreshSession } = useAuthStore();

  useEffect(() => {
    setMounted(true);
    if (useAuthStore.getState().user) {
      refreshSession();
    }
  }, [refreshSession]);

  const navLinks =
    user?.role === 'ADMIN'
      ? [...studentLinks, { href: '/portfolio', label: 'SK Community' }]
      : studentLinks;

  const isViewingOwnPortfolio =
    Boolean(user) && pathname === `/portfolio/${user?.studentId}`;

  return (
    <header className={styles.header}>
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
            <GraduationCap size={14} /> Join SK
          </Link>
        </nav>

        <div className={styles.rightActions}>
          {mounted && (
            <button
              className={styles.iconBtn}
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              aria-label="Toggle color theme"
              title="Switch Light / Dark theme"
            >
              {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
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
                    : `Open ${user.name}'s Personal Portfolio (${user.studentId})`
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
                    : user.studentId}
                </span>
              </Link>
              <button
                className={`${styles.iconBtn} ${styles.logoutInline}`}
                onClick={logout}
                title={`Signed in as ${user.name} (Click to logout)`}
                aria-label="Logout"
              >
                <LogOut size={14} />
              </button>
            </div>
          ) : (
            <Link href="/auth/login" className={styles.authBtn}>
              Login
            </Link>
          )}

          <button
            className={styles.mobileToggle}
            onClick={() => setMobileOpen((o) => !o)}
            aria-label="Toggle mobile menu"
          >
            {mobileOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className={styles.mobileDrawer}>
          <Link href="/admission" className={styles.admissionLink} onClick={() => setMobileOpen(false)}>
            <GraduationCap size={15} /> Join SK (Admission)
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
                : user.studentId}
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
              className={styles.link}
              style={{ textAlign: 'left', color: 'var(--danger)' }}
              onClick={() => {
                logout();
                setMobileOpen(false);
              }}
            >
              Logout ({user.name})
            </button>
          ) : (
            <Link href="/auth/login" className={styles.link} onClick={() => setMobileOpen(false)}>
              Login / Student ID Sign In
            </Link>
          )}
        </div>
      )}
    </header>
  );
}
