'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Command } from 'cmdk';
import {
  BookOpen,
  Bot,
  Code2,
  GraduationCap,
  Home,
  Mail,
  MessageCircle,
  TerminalSquare,
  Users,
} from 'lucide-react';
import { getWhatsAppEnquiryUrl } from '@/lib/api';
import styles from './CommandPalette.module.css';

export default function CommandPalette() {
  const [open, setOpen] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    const onCustomOpen = () => setOpen(true);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('sk-open-cmdk', onCustomOpen);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('sk-open-cmdk', onCustomOpen);
    };
  }, []);

  if (!open) return null;

  const go = (href: string) => {
    setOpen(false);
    router.push(href);
  };

  return (
    <div className={styles.overlay} onClick={() => setOpen(false)}>
      <div className={styles.dialog} onClick={(e) => e.stopPropagation()}>
        <Command label="SK KeyCode Command Palette">
          <Command.Input className={styles.input} placeholder="Type a command or jump to a page..." autoFocus />
          <Command.List className={styles.list}>
            <Command.Empty className={styles.empty}>No matching routes found.</Command.Empty>

            <Command.Group heading="Quick Actions" className={styles.groupHeading}>
              <Command.Item className={styles.item} onSelect={() => go('/admission')}>
                <GraduationCap size={16} /> New Admission Form (Apply Now)
              </Command.Item>
              <Command.Item
                className={styles.item}
                onSelect={() => {
                  setOpen(false);
                  window.open(getWhatsAppEnquiryUrl(), '_blank', 'noopener,noreferrer');
                }}
              >
                <MessageCircle size={16} /> Enquire on WhatsApp
              </Command.Item>
              <Command.Item className={styles.item} onSelect={() => go('/chatbot')}>
                <Bot size={16} /> Ask SK AI Mentor (Full Page)
              </Command.Item>
            </Command.Group>

            <Command.Group heading="Platform Pages" className={styles.groupHeading}>
              <Command.Item className={styles.item} onSelect={() => go('/')}>
                <Home size={16} /> Home
              </Command.Item>
              <Command.Item className={styles.item} onSelect={() => go('/notes')}>
                <BookOpen size={16} /> Notes Library (50+ Topics)
              </Command.Item>
              <Command.Item className={styles.item} onSelect={() => go('/editor')}>
                <Code2 size={16} /> Monaco Code Editor
              </Command.Item>
              <Command.Item className={styles.item} onSelect={() => go('/practice')}>
                <TerminalSquare size={16} /> Challenges (100 Problems)
              </Command.Item>
              <Command.Item className={styles.item} onSelect={() => go('/portfolio')}>
                <Users size={16} /> Student Portfolios Directory
              </Command.Item>
              <Command.Item className={styles.item} onSelect={() => go('/admin')}>
                <GraduationCap size={16} /> Admin Panel
              </Command.Item>
              <Command.Item className={styles.item} onSelect={() => go('/about')}>
                <Users size={16} /> About SK Classes
              </Command.Item>
              <Command.Item className={styles.item} onSelect={() => go('/contact')}>
                <Mail size={16} /> Contact Us
              </Command.Item>
            </Command.Group>
          </Command.List>
        </Command>
      </div>
    </div>
  );
}
