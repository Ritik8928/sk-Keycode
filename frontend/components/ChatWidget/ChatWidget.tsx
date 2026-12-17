'use client';

import { useState, useRef, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Bot, Maximize2, Send, Sparkles, Trash2, X } from 'lucide-react';
import { SERVICE_URLS } from '@/lib/api';
import { useAuthStore } from '@/hooks/useAuthStore';
import styles from './ChatWidget.module.css';

interface ChatMsg {
  role: 'user' | 'assistant';
  content: string;
}

const WELCOME_MESSAGE: ChatMsg = {
  role: 'assistant',
  content:
    'Hi! I am **SK AI Mentor**. Ask me coding doubts, DSA patterns, or questions about **SK Classes admissions**!',
};

function sanitizeMarkdown(raw: string) {
  return raw.replace(/<br\s*\/?>/gi, ' · ');
}

export default function ChatWidget() {
  const pathname = usePathname();
  const user = useAuthStore((s) => s.user);
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [sessionId, setSessionId] = useState('widget-session');
  const [messages, setMessages] = useState<ChatMsg[]>([WELCOME_MESSAGE]);

  const messagesRef = useRef<HTMLDivElement>(null);
  const shouldScrollRef = useRef(false);

  const storageKey = user?.studentId ? `sk_chat_session_${user.studentId}` : 'sk_chat_session_guest';

  const createFreshSessionId = () => {
    const fresh = user?.studentId
      ? `sk-${user.studentId.toLowerCase()}-${Date.now().toString(36)}`
      : `sk-guest-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    if (typeof window !== 'undefined') {
      localStorage.setItem(storageKey, fresh);
    }
    setSessionId(fresh);
    return fresh;
  };

  useEffect(() => {
    if (typeof window !== 'undefined') {
      let sid = localStorage.getItem(storageKey);
      if (!sid) {
        sid = user?.studentId
          ? `sk-${user.studentId.toLowerCase()}-${Math.random().toString(36).slice(2, 8)}`
          : `sk-guest-${Math.random().toString(36).slice(2, 10)}`;
        localStorage.setItem(storageKey, sid);
      }
      setSessionId(sid);
    }
  }, [storageKey, user?.studentId]);

  useEffect(() => {
    if (!sessionId || sessionId === 'widget-session' || pathname === '/chatbot') return;
    let active = true;
    const token = typeof window !== 'undefined' ? localStorage.getItem('sk_token') : null;
    fetch(`${SERVICE_URLS.chatbot}/api/chatbot/history/${encodeURIComponent(sessionId)}`, {
      credentials: 'include',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then(async (r) => {
        if (r.status === 403 && active) {
          createFreshSessionId();
          setMessages([WELCOME_MESSAGE]);
          return null;
        }
        return r.ok ? r.json() : null;
      })
      .then((d) => {
        if (!active || !d || !Array.isArray(d.messages)) return;
        if (d.messages.length > 0) {
          setMessages(
            d.messages
              .filter((m: ChatMsg) => m.role === 'user' || m.role === 'assistant')
              .map((m: ChatMsg) => ({ role: m.role, content: m.content }))
          );
        } else {
          setMessages([WELCOME_MESSAGE]);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId, pathname]);

  useEffect(() => {
    if (!open || !shouldScrollRef.current || !messagesRef.current) return;
    messagesRef.current.scrollTop = messagesRef.current.scrollHeight;
  }, [messages, open]);

  // Hide floating widget on full-page /chatbot route to avoid duplicate chat interfaces
  if (pathname === '/chatbot') return null;

  async function sendMessage(textOverride?: string) {
    const content = (textOverride ?? input).trim();
    if (!content || streaming) return;

    shouldScrollRef.current = true;
    setInput('');
    setMessages((prev) => [...prev, { role: 'user', content }, { role: 'assistant', content: '' }]);
    setStreaming(true);

    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('sk_token') : null;
      const sendToSession = (sid: string) =>
        fetch(`${SERVICE_URLS.chatbot}/api/chatbot/stream`, {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            sessionId: sid,
            message: content,
            pageContext: pathname || '/',
          }),
        });

      let res = await sendToSession(sessionId);
      if (res.status === 403) {
        const freshSid = createFreshSessionId();
        res = await sendToSession(freshSid);
      }

      if (!res.ok || !res.body) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.error || `Service unavailable (${res.status})`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() || '';

        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line.startsWith('data: ')) continue;
          let payload: { token?: string; done?: boolean } = {};
          try {
            payload = JSON.parse(line.slice(6));
          } catch {
            continue;
          }
          if (payload.token) {
            setMessages((prev) => {
              const updated = [...prev];
              const last = updated[updated.length - 1];
              if (last && last.role === 'assistant') {
                updated[updated.length - 1] = { ...last, content: last.content + payload.token };
              }
              return updated;
            });
          }
        }
      }
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : '';
      setMessages((prev) => {
        const updated = [...prev];
        updated[updated.length - 1] = {
          role: 'assistant',
          content: errMsg.includes('Could not reach chatbot-service') || !errMsg
            ? 'SK AI Mentor is currently offline (start `chatbot-service` on port 4007). Meanwhile, you can explore **Notes**, **Code Editor**, or **New Admission**!'
            : `SK AI Mentor could not reply: ${errMsg}`,
        };
        return updated;
      });
    } finally {
      setStreaming(false);
    }
  }

  async function handleClear() {
    shouldScrollRef.current = false;
    setMessages([WELCOME_MESSAGE]);
    const token = typeof window !== 'undefined' ? localStorage.getItem('sk_token') : null;
    fetch(`${SERVICE_URLS.chatbot}/api/chatbot/history/${encodeURIComponent(sessionId)}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    }).catch(() => {});
  }

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.div
            className={styles.panel}
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.96 }}
            transition={{ duration: 0.22 }}
          >
            <div className={styles.header}>
              <div className={styles.headerTitle}>
                <div className={styles.avatar}>
                  <Sparkles size={18} />
                </div>
                <div>
                  <div className={styles.titleText}>SK AI Mentor</div>
                  <div className={styles.subText}>Context: {pathname}</div>
                </div>
              </div>
              <div className={styles.headerActions}>
                <button onClick={handleClear} className={styles.iconBtn} title="Clear chat">
                  <Trash2 size={14} />
                </button>
                <Link href="/chatbot" className={styles.iconBtn} title="Open full page" onClick={() => setOpen(false)}>
                  <Maximize2 size={14} />
                </Link>
                <button onClick={() => setOpen(false)} className={styles.iconBtn} title="Close">
                  <X size={15} />
                </button>
              </div>
            </div>

            <div className={styles.messages} ref={messagesRef}>
              {messages.map((m, idx) => (
                <motion.div
                  key={idx}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={m.role === 'user' ? styles.bubbleUser : styles.bubbleAssistant}
                >
                  {m.role === 'assistant' ? (
                    m.content ? (
                      <ReactMarkdown
                        remarkPlugins={[remarkGfm]}
                        components={{
                          table: ({ children }) => (
                            <div className={styles.tableWrap}>
                              <table>{children}</table>
                            </div>
                          ),
                        }}
                      >
                        {sanitizeMarkdown(m.content)}
                      </ReactMarkdown>
                    ) : streaming ? (
                      <div className={styles.typingDots} aria-label="AI is typing">
                        <span />
                        <span />
                        <span />
                      </div>
                    ) : null
                  ) : (
                    m.content
                  )}
                </motion.div>
              ))}
            </div>

            <div className={styles.quickPrompts}>
              <button className={styles.quickChip} onClick={() => sendMessage('How do I apply for admission at SK Classes?')}>
                Admission guide
              </button>
              <button className={styles.quickChip} onClick={() => sendMessage('Explain Binary Search with code')}>
                Binary Search
              </button>
            </div>

            <form
              className={styles.inputBar}
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage();
              }}
            >
              <input
                id="chat-widget-input"
                name="chatWidgetMessage"
                className={styles.input}
                placeholder="Ask coding or admission question..."
                value={input}
                onChange={(e) => setInput(e.target.value)}
                disabled={streaming}
              />
              <button type="submit" className={styles.sendBtn} disabled={streaming || !input.trim()} aria-label="Send message">
                <Send size={16} />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      <div className={styles.fabWrap}>
        <button
          className={styles.fabBtn}
          onClick={() => setOpen((o) => !o)}
          aria-label="Toggle SK AI Mentor Chat"
        >
          {open ? <X size={24} /> : <Bot size={26} />}
        </button>
      </div>
    </>
  );
}
