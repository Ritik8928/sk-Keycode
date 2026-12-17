'use client';

import { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Send, Sparkles, Trash2 } from 'lucide-react';
import { SERVICE_URLS } from '@/lib/api';
import { useAuthStore } from '@/hooks/useAuthStore';
import styles from './page.module.css';

interface Msg {
  role: 'user' | 'assistant';
  content: string;
}

function sanitizeMarkdown(raw: string) {
  return raw.replace(/<br\s*\/?>/gi, ' · ');
}

export default function ChatbotPage() {
  const user = useAuthStore((s) => s.user);
  const [sessionId, setSessionId] = useState('fullpage-session');
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([
    {
      role: 'assistant',
      content:
        'Welcome to **SK AI Mentor** powered by **Groq AI** + **MongoDB**. Ask anything about C, C++, Java, Python, DSA, SQL, or SK Classes Admissions!',
    },
  ]);
  const messagesRef = useRef<HTMLDivElement>(null);
  const shouldScrollRef = useRef(false);

  const storageKey = user?.studentId ? `sk_chat_session_${user.studentId}` : 'sk_chat_session_guest';

  const createFreshSessionId = () => {
    const fresh = user?.studentId
      ? `sk-${user.studentId.toLowerCase()}-${Date.now().toString(36)}`
      : `sk-guest-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    localStorage.setItem(storageKey, fresh);
    setSessionId(fresh);
    return fresh;
  };

  useEffect(() => {
    let active = true;
    const sid =
      localStorage.getItem(storageKey) ||
      (user?.studentId ? `sk-${user.studentId.toLowerCase()}-${Date.now()}` : `sk-guest-${Date.now()}`);
    localStorage.setItem(storageKey, sid);
    setSessionId(sid);

    const token = localStorage.getItem('sk_token');
    fetch(`${SERVICE_URLS.chatbot}/api/chatbot/history/${encodeURIComponent(sid)}`, {
      credentials: 'include',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then(async (r) => {
        if (r.status === 403 && active) {
          createFreshSessionId();
          return { messages: [] };
        }
        return r.ok ? r.json() : null;
      })
      .then((d) => {
        if (!active) return;
        if (d && Array.isArray(d.messages) && d.messages.length > 0) {
          setMessages(
            d.messages
              .filter((m: Msg) => m.role === 'user' || m.role === 'assistant')
              .map((m: Msg) => ({ role: m.role, content: m.content }))
          );
        } else {
          setMessages([
            {
              role: 'assistant',
              content:
                'Welcome to **SK AI Mentor** powered by **Groq AI** + **MongoDB**. Ask anything about C, C++, Java, Python, DSA, SQL, or SK Classes Admissions!',
            },
          ]);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey, user?.studentId]);

  useEffect(() => {
    if (!shouldScrollRef.current || !messagesRef.current) return;
    messagesRef.current.scrollTop = messagesRef.current.scrollHeight;
  }, [messages]);

  async function send(textOverride?: string) {
    const text = (textOverride ?? input).trim();
    if (!text || streaming) return;

    shouldScrollRef.current = true;
    setInput('');
    setMessages((prev) => [...prev, { role: 'user', content: text }, { role: 'assistant', content: '' }]);
    setStreaming(true);

    try {
      const token = localStorage.getItem('sk_token');
      const postStream = (sid: string) =>
        fetch(`${SERVICE_URLS.chatbot}/api/chatbot/stream`, {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            sessionId: sid,
            message: text,
            pageContext: '/chatbot',
          }),
        });

      let res = await postStream(sessionId);
      if (res.status === 403) {
        const freshSid = createFreshSessionId();
        res = await postStream(freshSid);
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
              const copy = [...prev];
              const last = copy[copy.length - 1];
              if (last && last.role === 'assistant') {
                copy[copy.length - 1] = { ...last, content: last.content + payload.token };
              }
              return copy;
            });
          }
        }
      }
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : '';
      setMessages((prev) => {
        const copy = [...prev];
        copy[copy.length - 1] = {
          role: 'assistant',
          content: errMsg.includes('Could not reach chatbot-service') || !errMsg
            ? 'Unable to connect to `chatbot-service` on port 4007. Please verify the service is running.'
            : `SK AI Mentor error: ${errMsg}`,
        };
        return copy;
      });
    } finally {
      setStreaming(false);
    }
  }

  async function clearChat() {
    shouldScrollRef.current = false;
    setMessages([{ role: 'assistant', content: 'Fresh session started! What would you like to learn today?' }]);
    const token = localStorage.getItem('sk_token');
    fetch(`${SERVICE_URLS.chatbot}/api/chatbot/history/${encodeURIComponent(sessionId)}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    }).catch(() => {});
  }

  return (
    <div className={styles.wrapper}>
      <div className={styles.chatShell}>
        <div className={styles.topBar}>
          <div className={styles.titleWrap}>
            <div className={styles.icon}><Sparkles size={20} /></div>
            <div>
              <h1 style={{ fontSize: '1.08rem', fontWeight: 800 }}>SK AI Mentor</h1>
              <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                Streaming Tutor &bull; Groq AI &bull; MongoDB Memory
              </span>
            </div>
          </div>
          <button className={styles.clearBtn} onClick={clearChat}>
            <Trash2 size={15} /> Clear
          </button>
        </div>

        <div className={styles.messages} ref={messagesRef}>
          {messages.map((m, idx) => (
            <div key={idx} className={m.role === 'user' ? styles.msgUser : styles.msgBot}>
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
            </div>
          ))}
        </div>

        <div className={styles.prompts}>
          <button className={styles.promptChip} onClick={() => send('Explain pointers in C with a clear example')}>
            Pointers in C
          </button>
          <button className={styles.promptChip} onClick={() => send('Explain Dynamic Programming vs Greedy')}>
            DP vs Greedy
          </button>
          <button className={styles.promptChip} onClick={() => send('How does SK Classes admission work?')}>
            Admission &amp; PDF Guide
          </button>
        </div>

        <form
          className={styles.form}
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          <input
            id="chatbot-page-input"
            name="chatbotPageMessage"
            className={styles.input}
            placeholder="Ask a programming doubt, paste code, or enquire about SK Classes..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={streaming}
          />
          <button type="submit" className={styles.sendBtn} disabled={streaming || !input.trim()}>
            <Send size={16} /> Send
          </button>
        </form>
      </div>
    </div>
  );
}
