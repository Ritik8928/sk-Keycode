'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { usePathname, useRouter } from 'next/navigation';
import { ReactNode, useEffect } from 'react';
import { registerAuthNavigation, useAuthStore } from '@/hooks/useAuthStore';

const PAGE_EASE = [0.22, 1, 0.36, 1] as const;

export function PageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const prefersReduced = useReducedMotion();
  const logoutPhase = useAuthStore((s) => s.logoutPhase);
  const completeLogoutTransition = useAuthStore((s) => s.completeLogoutTransition);

  useEffect(() => {
    registerAuthNavigation(
      (href) => router.push(href),
      (href) => router.prefetch(href)
    );
    return () => {
      registerAuthNavigation(null, null);
    };
  }, [router]);

  useEffect(() => {
    if (logoutPhase === 'navigating' && pathname === '/auth/login') {
      const rafId = requestAnimationFrame(() => {
        completeLogoutTransition();
      });
      return () => cancelAnimationFrame(rafId);
    }

    if (logoutPhase === 'navigating' && pathname !== '/auth/login') {
      const fallbackTimer = setTimeout(() => {
        window.location.assign('/auth/login');
      }, 2500);
      return () => clearTimeout(fallbackTimer);
    }
  }, [logoutPhase, pathname, completeLogoutTransition]);

  const isLeaving = logoutPhase !== 'idle';
  const isLoginRoute = pathname === '/auth/login';
  const holdEnteringLogin = isLoginRoute && logoutPhase === 'navigating';

  return (
    <motion.div
      key={pathname}
      initial={
        prefersReduced
          ? false
          : {
              opacity: 0,
              y: isLoginRoute ? 0 : 12,
              scale: 1,
            }
      }
      animate={
        holdEnteringLogin
          ? { opacity: 0, y: 0, scale: 1 }
          : isLeaving
          ? {
              opacity: 0,
              y: prefersReduced ? 0 : 14,
              scale: prefersReduced ? 1 : 0.985,
            }
          : {
              opacity: 1,
              y: 0,
              scale: 1,
            }
      }
      transition={{
        duration: prefersReduced ? 0 : isLeaving ? 0.3 : isLoginRoute ? 0.28 : 0.34,
        ease: PAGE_EASE,
      }}
      style={{
        pointerEvents: isLeaving ? 'none' : 'auto',
        willChange: isLeaving ? 'opacity, transform' : 'auto',
      }}
    >
      {children}
    </motion.div>
  );
}

export function FadeInUp({
  children,
  delay = 0,
  className = '',
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function ScrollReveal({
  children,
  delay = 0,
  className = '',
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.02 }}
      transition={{ duration: 0.4, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function Skeleton({
  height = 20,
  width = '100%',
  borderRadius = 10,
}: {
  height?: number | string;
  width?: number | string;
  borderRadius?: number;
}) {
  return (
    <div
      style={{
        height,
        width,
        borderRadius,
        background:
          'linear-gradient(90deg, var(--bg-card) 25%, var(--bg-elevated) 50%, var(--bg-card) 75%)',
        backgroundSize: '200% 100%',
        animation: 'skShimmer 1.5s infinite linear',
      }}
    />
  );
}
