'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Editor, { OnMount } from '@monaco-editor/react';
import { toast } from 'sonner';
import { Copy, Play, RotateCcw, Save, Trash2 } from 'lucide-react';
import { SERVICE_URLS, apiFetch } from '@/lib/api';
import { useAuthStore } from '@/hooks/useAuthStore';
import styles from './page.module.css';

const STARTERS: Record<string, string> = {
  javascript: `// SK KeyCode - JavaScript Sandbox (Node VM)\nconst students = ["Aarav", "Riya", "Kabir"];\nconsole.log("Welcome to SK Classes:", students.join(", "));\n\nfunction factorial(n) {\n  return n <= 1 ? 1 : n * factorial(n - 1);\n}\nconsole.log("5! =", factorial(5));`,
  python: `# SK KeyCode - Python 3 Sandbox\nprint("Welcome to SK Classes Python Track!")\nnums = [x * x for x in range(1, 6)]\nprint("Squares:", nums)`,
  cpp: `#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "Welcome to SK Classes C++!" << endl;\n    int sum = 0;\n    for (int i = 1; i <= 5; i++) sum += i;\n    cout << "Sum 1..5 = " << sum << endl;\n    return 0;\n}`,
  c: `#include <stdio.h>\n\nint main() {\n    printf("Welcome to SK Classes C Programming!\\n");\n    int a = 6, b = 7;\n    printf("Product = %d\\n", a * b);\n    return 0;\n}`,
  java: `public class Main {\n    public static void main(String[] args) {\n        System.out.println("Welcome to SK Classes Java!");\n    }\n}`,
  sql: `-- Practice SQLite Tables: admissions, courses\nSELECT application_id, full_name, course, status\nFROM admissions\nORDER BY id ASC;`,
};

interface Snippet {
  id: string;
  title: string;
  language: string;
  code: string;
  output?: string;
}

export default function EditorPage() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const [language, setLanguage] = useState('javascript');
  const [title, setTitle] = useState('My SK KeyCode Program');
  const [codeMap, setCodeMap] = useState<Record<string, string>>(STARTERS);
  const [stdin, setStdin] = useState('');
  const [output, setOutput] = useState('Click "Run Code" (or Ctrl+Enter) to execute your program...');
  const [hasError, setHasError] = useState(false);
  const [meta, setMeta] = useState('');
  const [running, setRunning] = useState(false);
  const [snippets, setSnippets] = useState<Snippet[]>([]);
  const outputRef = useRef<HTMLDivElement>(null);
  const runCodeRef = useRef<() => void>(() => {});

  const code = codeMap[language] ?? STARTERS[language] ?? '';

  function setCode(nextCode: string) {
    setCodeMap((prev) => ({ ...prev, [language]: nextCode }));
  }

  async function loadSnippets() {
    if (!user) {
      setSnippets([]);
      return;
    }
    try {
      const data = await apiFetch<{ snippets: Snippet[] }>(`${SERVICE_URLS.editor}/api/editor/snippets`);
      setSnippets(data.snippets || []);
    } catch {
      setSnippets([]);
    }
  }

  useEffect(() => {
    loadSnippets();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  function handleLanguageChange(lang: string) {
    setLanguage(lang);
    setHasError(false);
    setOutput('Click "Run Code" (or Ctrl+Enter) to execute your program...');
    setMeta('');
  }

  function handleReset() {
    setCode(STARTERS[language] || '');
    setHasError(false);
    setOutput('Reset to starter template.');
    setMeta('');
  }

  async function runCode() {
    if (!user) {
      toast.error('Please sign in first to run code in CodeLab.');
      router.push('/auth/login?redirect=/editor');
      return;
    }
    if (!code.trim()) {
      toast.error('Please enter some code first.');
      return;
    }
    setRunning(true);
    setHasError(false);
    setOutput('Executing...');
    try {
      const data = await apiFetch<{
        stdout: string;
        stderr: string;
        exitCode: number;
        executionTimeMs: number;
        runtime: string;
      }>(`${SERVICE_URLS.editor}/api/editor/run`, {
        method: 'POST',
        body: JSON.stringify({ language, code, stdin }),
      });

      const combined = [data.stdout, data.stderr ? `\n[stderr]\n${data.stderr}` : '']
        .filter(Boolean)
        .join('\n');
      setHasError(data.exitCode !== 0);
      setOutput(combined || '(No output)');
      setMeta(`${data.runtime} • ${data.executionTimeMs}ms • exit ${data.exitCode}`);

      if (typeof window !== 'undefined' && window.innerWidth <= 960) {
        outputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    } catch (err) {
      setHasError(true);
      setOutput(
        err instanceof Error
          ? `Error: ${err.message} (Ensure editor-service is running on port 4003)`
          : 'Execution failed'
      );
    } finally {
      setRunning(false);
    }
  }

  runCodeRef.current = runCode;

  const handleEditorMount: OnMount = (editor, monaco) => {
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => {
      runCodeRef.current();
    });
  };

  async function saveSnippet() {
    if (!user) {
      toast.error('Please sign in first to save private code snippets.');
      router.push('/auth/login?redirect=/editor');
      return;
    }
    try {
      await apiFetch(`${SERVICE_URLS.editor}/api/editor/snippets`, {
        method: 'POST',
        body: JSON.stringify({
          title,
          language,
          code,
          stdin,
          output,
        }),
      });
      toast.success('Snippet saved privately to your account!');
      loadSnippets();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save snippet.');
    }
  }

  async function deleteSnippet(id: string) {
    try {
      await apiFetch(`${SERVICE_URLS.editor}/api/editor/snippets/${id}`, { method: 'DELETE' });
      setSnippets((prev) => prev.filter((s) => s.id !== id));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed');
    }
  }

  return (
    <div className={styles.wrapper}>
      <div className={styles.toolbar}>
        <div className={styles.leftTools}>
          <select
            id="editor-language"
            name="language"
            className={styles.select}
            value={language}
            onChange={(e) => handleLanguageChange(e.target.value)}
            aria-label="Programming Language"
          >
            <option value="javascript">JavaScript (Node VM)</option>
            <option value="python">Python 3</option>
            <option value="cpp">C++</option>
            <option value="c">C</option>
            <option value="java">Java</option>
            <option value="sql">SQL (SQLite)</option>
          </select>

          <input
            id="editor-title"
            name="title"
            aria-label="Snippet Title"
            className={styles.titleInput}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Snippet title..."
          />
        </div>

        <div className={styles.rightTools}>
          <button type="button" className={styles.saveBtn} onClick={handleReset} title="Reset starter code">
            <RotateCcw size={15} /> Reset
          </button>
          <button type="button" className={styles.saveBtn} onClick={saveSnippet}>
            <Save size={15} /> Save Snippet
          </button>
          <button type="button" className={styles.runBtn} onClick={runCode} disabled={running}>
            <Play size={16} /> {running ? 'Running...' : 'Run Code'}
          </button>
        </div>
      </div>

      <div className={styles.workspace}>
        <div className={styles.editorPane}>
          <div className={styles.paneHeader}>
            <span>MONACO — {language.toUpperCase()}</span>
            <span>Ctrl+Enter to Run</span>
          </div>
          <Editor
            height="460px"
            language={language === 'c' ? 'cpp' : language}
            theme="vs-dark"
            value={code}
            onChange={(v) => setCode(v ?? '')}
            onMount={handleEditorMount}
            options={{
              minimap: { enabled: false },
              fontSize: 14,
              wordWrap: 'on',
              scrollBeyondLastLine: false,
              padding: { top: 14 },
              automaticLayout: true,
            }}
          />
        </div>

        <div className={styles.ioPane} ref={outputRef}>
          <div className={styles.paneHeader}>
            <span>INPUT &amp; OUTPUT</span>
            <span className={styles.metaText} title={meta || 'Ready'}>
              {meta || 'Ready'}
            </span>
          </div>
          <div className={styles.ioBody}>
            <div>
              <label htmlFor="editor-stdin" className={styles.ioLabel}>
                <span>Standard Input (stdin)</span>
              </label>
              <textarea
                id="editor-stdin"
                name="stdin"
                className={styles.stdinArea}
                placeholder="Optional input lines..."
                value={stdin}
                onChange={(e) => setStdin(e.target.value)}
              />
            </div>

            <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
              <div className={styles.ioLabel}>
                <span>Output</span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(output);
                    toast.success('Output copied');
                  }}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--text-secondary)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    cursor: 'pointer',
                    fontSize: '0.76rem',
                  }}
                >
                  <Copy size={12} /> Copy
                </button>
              </div>
              <pre className={`${styles.outputBox} ${hasError ? styles.outputError : ''}`}>{output}</pre>
            </div>
          </div>
        </div>
      </div>

      {snippets.length > 0 && (
        <div className={styles.snippetsBar}>
          <strong>Saved Code Snippets</strong>
          <div className={styles.snippetsGrid}>
            {snippets.map((s) => (
              <div key={s.id} className={styles.snippetCard}>
                <button
                  type="button"
                  style={{ background: 'none', border: 'none', color: 'inherit', textAlign: 'left', cursor: 'pointer', flex: 1 }}
                  onClick={() => {
                    setLanguage(s.language);
                    setTitle(s.title);
                    setCodeMap((prev) => ({ ...prev, [s.language]: s.code }));
                    setHasError(false);
                    setOutput(s.output || 'Click "Run Code" to execute...');
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{s.title}</div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>{s.language.toUpperCase()}</div>
                </button>
                <button
                  type="button"
                  onClick={() => deleteSnippet(s.id)}
                  style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer' }}
                  aria-label="Delete snippet"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
