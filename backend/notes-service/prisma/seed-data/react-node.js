const { makeTopic } = require('./builder');

function t(lang, cfg) {
  return makeTopic({ lang, ...cfg });
}

const reactTopics = [
  t('jsx', {
    slug: 'introduction',
    title: 'Introduction to React.js',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'Learn how React builds declarative, component-based user interfaces with a Virtual DOM.',
    definition: 'React.js is an open-source JavaScript library maintained by Meta for building fast, composable, state-driven user interfaces.',
    explanation: 'Instead of manually mutating DOM nodes with `document.getElementById`, React lets you describe UI as pure components that automatically re-render efficiently when state or props change.',
    syntax: 'function Welcome({ name }) { return <h1>Hello, {name}!</h1>; }',
    codeExample: `function CourseBanner({ title, students }) {
  return (
    <section>
      <h2>{title}</h2>
      <p>Enrolled: {students}</p>
    </section>
  );
}`,
    lineByLine: [
      { line: 'function CourseBanner({ title, students })', explain: 'Functional component receiving destructured props.' },
      { line: '{title}', explain: 'JSX curly braces embed dynamic JS values safely (auto-escaped against XSS).' },
    ],
    expectedOutput: 'Renders heading with title and paragraph showing Enrolled count.',
    realWorld: 'Facebook, Instagram, Netflix, Shopify, and SK KeyCode use React.',
    commonMistakes: ['Naming components in lowercase (`function banner()`): React treats lowercase tags as HTML elements.'],
    bestPractices: ['Always name React components in PascalCase and keep them focused on one responsibility.'],
    practiceQuestions: ['Build a `<StudentBadge name="Aarav" batch="Evening" />` component.'],
    interviewQA: [{ q: 'What is the Virtual DOM and why does React use it?', a: 'A lightweight in-memory JS representation of the DOM; React diffs previous and next virtual trees (Reconciliation) to batch minimal real DOM updates.' }],
    relatedTopics: ['History and Features', 'JSX Syntax & Rules'],
  }),
  t('jsx', {
    slug: 'history-and-features',
    title: 'History and Features of React (Hooks & Server Components)',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'From React 2013 class components to Hooks (v16.8), Concurrent Mode, and React 18/19.',
    definition: 'Released by Jordan Walke at Facebook in 2013, React revolutionized frontend UIs with one-way data flow, JSX, and Hooks.',
    explanation: 'React 16.8 introduced Hooks (`useState`, `useEffect`) replacing verbose class components. React 18 added automatic batching, transitions, and streaming SSR.',
    syntax: 'const [count, setCount] = useState(0);',
    codeExample: `import { useState } from 'react';
export default function Counter() {
  const [count, setCount] = useState(0);
  return <button onClick={() => setCount(c => c + 1)}>Clicks: {count}</button>;
}`,
    lineByLine: [
      { line: 'useState(0)', explain: 'Hook managing reactive state inside a functional component.' },
      { line: 'setCount(c => c + 1)', explain: 'Functional updater safely computing next state from previous state.' },
    ],
    expectedOutput: 'Interactive button incrementing Clicks: 0 -> 1 -> 2 on each press.',
    realWorld: 'Interactive counters, likes, shopping carts, and multi-step forms.',
    commonMistakes: ['Calling `setCount(count + 1)` multiple times in one handler instead of `setCount(c => c + 1)`.'],
    bestPractices: ['Use functional state updates `prev => ...` whenever next state depends on prior state.'],
    practiceQuestions: ['Add a Reset button alongside the increment button.'],
    interviewQA: [{ q: 'Why did React Hooks replace Class Components?', a: 'Hooks eliminate `this` binding confusion, avoid wrapper hell (HOCs/render props), and let stateful logic be reused via custom hooks.' }],
    relatedTopics: ['Installation and Setup', 'First Program (Hello World)'],
  }),
  t('jsx', {
    slug: 'installation-and-setup',
    title: 'Installation & Setup (Vite & Next.js)',
    difficulty: 'Beginner',
    readTime: '5 min',
    summary: 'Scaffold modern React apps with Vite or Next.js App Router.',
    definition: 'Modern React projects are scaffolded via Next.js (`npx create-next-app@latest`) for full-stack/SSR apps or Vite (`npm create vite@latest`) for SPAs.',
    explanation: 'Create React App (CRA) is deprecated; Next.js provides routing, SSR, CSS Modules, and API optimization out of the box.',
    syntax: 'npx create-next-app@latest my-app --typescript',
    codeExample: `// App entry in Next.js App Router (app/page.tsx)
export default function HomePage() {
  return <main><h1>SK KeyCode React Ready!</h1></main>;
}`,
    lineByLine: [{ line: 'export default function HomePage()', explain: 'Default export component rendered at `/` route.' }],
    expectedOutput: 'Browser renders "SK KeyCode React Ready!" on localhost:3000.',
    realWorld: 'SK KeyCode runs on Next.js 14 App Router + TypeScript + CSS Modules.',
    commonMistakes: ['Using legacy Create React App for new production projects.'],
    bestPractices: ['Use Next.js for SEO/full-stack React apps and Vite for pure client SPAs.'],
    practiceQuestions: ['Scaffold a Vite React template and inspect `src/main.jsx`.'],
    interviewQA: [{ q: 'Why choose Next.js over a plain client-side React SPA?', a: 'Next.js adds server-side rendering (SSR), file-based routing, static generation, and faster initial load + SEO.' }],
    relatedTopics: ['First Program (Hello World)', 'JSX Syntax'],
  }),
  t('jsx', {
    slug: 'hello-world',
    title: 'First React Component (Hello World)',
    difficulty: 'Beginner',
    readTime: '4 min',
    summary: 'Create and mount your first functional React component.',
    definition: 'A React Hello World component is a JavaScript function returning JSX mounted inside a root DOM node.',
    explanation: 'Every UI element in React starts as a small reusable component returning JSX.',
    syntax: 'export default function App() { return <h1>Hello, React!</h1>; }',
    codeExample: `export default function HelloSK() {
  const year = 2026;
  return (
    <div className="hero">
      <h1>Hello, React {year}!</h1>
      <p>SK Classes — Key of Success</p>
    </div>
  );
}`,
    lineByLine: [{ line: 'className="hero"', explain: 'JSX uses className instead of HTML class (reserved JS keyword).' }],
    expectedOutput: 'Displays "Hello, React 2026!" and "SK Classes — Key of Success".',
    realWorld: 'Every page and widget in SK KeyCode is composed from functional React components.',
    commonMistakes: ['Writing `class="..."` instead of `className="..."` in JSX.'],
    bestPractices: ['Keep components small and return a single root wrapper or `<>...</>` Fragment.'],
    practiceQuestions: ['Return two sibling elements wrapped in a React Fragment `<>...</>`.'],
    interviewQA: [{ q: 'What is a React Fragment (`<>...</>`)?', a: 'A wrapper allowing a component to return multiple sibling elements without adding an extra `<div>` to the real DOM.' }],
    relatedTopics: ['JSX Syntax & Expressions', 'Components & Props'],
  }),
  t('jsx', {
    slug: 'jsx-syntax',
    title: 'JSX Syntax, Expressions & Rules',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'Understand JSX compilation, expressions in {}, camelCase props, and Fragments.',
    definition: 'JSX (JavaScript XML) is a syntax extension allowing HTML-like UI markup directly inside JavaScript/TypeScript files.',
    explanation: 'Babel/SWC compiles `<h1 className="t">Hi</h1>` into `React.createElement("h1", { className: "t" }, "Hi")`. Every tag must close (`<img />`), attributes use camelCase (`onClick`, `tabIndex`), and JS expressions go inside `{}`.',
    syntax: '<input type="text" onChange={(e) => setVal(e.target.value)} />',
    codeExample: `function Status({ active }) {
  return (
    <>
      <span style={{ color: active ? '#10b981' : '#ef4444' }}>
        {active ? 'Active Batch' : 'Closed'}
      </span>
    </>
  );
}`,
    lineByLine: [
      { line: 'style={{ color: ... }}', explain: 'Outer `{}` enters JS mode; inner `{}` is a style object.' },
    ],
    expectedOutput: 'Displays green "Active Batch" when active=true.',
    realWorld: 'Dynamic styling, conditional badges, and form inputs.',
    commonMistakes: ['Putting `if/else` statements directly inside `{}` instead of ternary `? :` or helper variables.'],
    bestPractices: ['Extract complex ternary chains into variables or helper components above `return`.'],
    practiceQuestions: ['Write a JSX expression displaying a green/red badge based on `score >= 40`.'],
    interviewQA: [{ q: 'Can browsers execute JSX directly?', a: 'No, build tools like SWC or Babel transpile JSX into `jsx()` / `React.createElement()` calls.' }],
    relatedTopics: ['Components & Props', 'State (useState)'],
  }),
  t('jsx', {
    slug: 'components-and-props',
    title: 'Components, Props & Children',
    difficulty: 'Beginner',
    readTime: '7 min',
    summary: 'Pass read-only props and nested `children` JSX between parent and child components.',
    definition: 'Props (properties) are read-only inputs passed from a parent component down to a child component.',
    explanation: 'Props follow strict one-way data flow: a child component must NEVER mutate its received `props`. Use `children` to build reusable layout wrappers like Cards and Modals.',
    syntax: 'function Card({ title, children }) { return <div className="card"><h3>{title}</h3>{children}</div>; }',
    codeExample: `function Card({ title, children }) {
  return (
    <div className="card">
      <h3>{title}</h3>
      <div>{children}</div>
    </div>
  );
}
// Usage: <Card title="Notes"><p>56+ Topics</p></Card>`,
    lineByLine: [{ line: '{children}', explain: 'Renders whatever JSX is nested inside `<Card>...</Card>`.' }],
    expectedOutput: 'Renders a Card heading "Notes" above paragraph "56+ Topics".',
    realWorld: 'Reusable UI primitives like `FadeInUp`, `Modal`, and `AdmissionCard`.',
    commonMistakes: ['Trying to modify `props.title = "New"` inside a child component.'],
    bestPractices: ['Destructure props in function arguments and type them with TypeScript interfaces.'],
    practiceQuestions: ['Create a `<Badge color="green">Accepted</Badge>` component using `children`.'],
    interviewQA: [{ q: 'What is prop drilling and how do you avoid it?', a: 'Passing props through many intermediate components that do not need them; solve it with component composition (`children`), React Context, or Zustand.' }],
    relatedTopics: ['State (useState)', 'useEffect & Lifecycle'],
  }),
  t('jsx', {
    slug: 'usestate-and-events',
    title: 'State (useState) & Event Handling',
    difficulty: 'Beginner',
    readTime: '8 min',
    summary: 'Manage reactive component state and controlled form inputs with useState.',
    definition: '`useState` gives a component persistent reactive memory across renders; calling its setter schedules a UI re-render.',
    explanation: 'Use controlled inputs (`value={text}` + `onChange`) so React state is always the single source of truth for forms.',
    syntax: 'const [name, setName] = useState("");',
    codeExample: `import { useState } from 'react';
export function EnquiryInput() {
  const [query, setQuery] = useState('');
  return (
    <div>
      <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search..." />
      <p>Searching for: {query || 'All Topics'}</p>
    </div>
  );
}`,
    lineByLine: [
      { line: 'value={query}', explain: 'Binds input display to React state.' },
      { line: 'onChange={(e) => setQuery(e.target.value)}', explain: 'Updates state on every keystroke.' },
    ],
    expectedOutput: 'Live preview paragraph updates immediately as the user types.',
    realWorld: 'SK KeyCode’s `/notes` search box and `/chatbot` message input.',
    commonMistakes: ['Mutating arrays in state via `items.push(x); setItems(items)`—React skips re-render because reference stayed identical! Use `setItems([...items, x])`.'],
    bestPractices: ['Keep state minimal and derive computed values (like filtered lists) during render instead of duplicating state.'],
    practiceQuestions: ['Build a toggleable Dark/Light label switch using `useState(true)`.'],
    interviewQA: [{ q: 'Why does React ignore `arr.push(x); setArr(arr)`?', a: 'React compares state references with `Object.is`; mutating the same array keeps the identical reference, so React assumes nothing changed.' }],
    relatedTopics: ['useEffect & Side Effects', 'Lists & Conditional Rendering'],
  }),
  t('jsx', {
    slug: 'useeffect-and-fetching',
    title: 'useEffect, Data Fetching & Cleanup',
    difficulty: 'Intermediate',
    readTime: '9 min',
    summary: 'Synchronize components with APIs, timers, and subscriptions cleanly using useEffect.',
    definition: '`useEffect(callback, deps)` runs side effects after React commits DOM updates and cleans up resources on unmount or dependency change.',
    explanation: 'Always pass an accurate dependency array (`[]` for mount-only, `[id]` when `id` changes) and return a cleanup function for timers, event listeners, or `AbortController`.',
    syntax: 'useEffect(() => { const id = setInterval(...); return () => clearInterval(id); }, []);',
    codeExample: `import { useEffect, useState } from 'react';
export function SubjectsList() {
  const [subjects, setSubjects] = useState([]);
  useEffect(() => {
    let active = true;
    fetch('/api/notes/subjects')
      .then(r => r.json())
      .then(d => { if (active) setSubjects(d.subjects || []); });
    return () => { active = false; };
  }, []);
  return <div>Loaded {subjects.length} subjects</div>;
}`,
    lineByLine: [
      { line: 'let active = true; return () => { active = false; };', explain: 'Prevents updating state after component unmounts.' },
      { line: '}, []);', explain: 'Empty dependency array runs fetch once on mount.' },
    ],
    expectedOutput: 'Fetches subjects once on mount and displays "Loaded 20 subjects".',
    realWorld: 'Loading `/notes`, `/practice`, and `/dashboard` data from microservices.',
    commonMistakes: ['Omitting the dependency array `[]`, causing an infinite fetch-setState-render loop!'],
    bestPractices: ['Always clean up timers, `window.addEventListener`, and in-flight requests inside the `useEffect` return function.'],
    practiceQuestions: ['Write a `useEffect` hook listening for Escape key presses and removing the listener on unmount.'],
    interviewQA: [{ q: 'When does the cleanup function inside useEffect run?', a: 'Before re-running the effect on dependency change, and when the component unmounts.' }],
    relatedTopics: ['Lists & Conditional Rendering', 'Custom Hooks & Context'],
  }),
  t('jsx', {
    slug: 'lists-and-conditional-rendering',
    title: 'Lists (.map & key) and Conditional Rendering',
    difficulty: 'Beginner',
    readTime: '7 min',
    summary: 'Render dynamic arrays with stable `key` props and conditional UI states.',
    definition: 'React renders arrays using `.map()` where every top-level element needs a unique, stable `key` prop.',
    explanation: 'Never use array index as `key` when items can be reordered, inserted, or deleted—use database IDs (`item.id`). Guard `count && <List />` carefully so `0` does not print `"0"` in JSX!',
    syntax: '{items.length > 0 && items.map(item => <li key={item.id}>{item.title}</li>)}',
    codeExample: `function TopicList({ topics }) {
  if (!topics.length) return <p>No topics found.</p>;
  return (
    <ul>
      {topics.map((t) => (
        <li key={t.id}>{t.title}</li>
      ))}
    </ul>
  );
}`,
    lineByLine: [
      { line: 'key={t.id}', explain: 'Helps React match moved/updated list items across renders.' },
      { line: 'if (!topics.length) return ...', explain: 'Clean early return for empty state.' },
    ],
    expectedOutput: 'Renders bullet list of topic titles or "No topics found." empty state.',
    realWorld: 'Rendering chat messages, search results, and problem tables.',
    commonMistakes: ['Writing `{items.length && <List />}`—when `items.length === 0`, React renders `0` on screen! Use `{items.length > 0 && ...}`.'],
    bestPractices: ['Always use stable unique IDs for `key` and explicit boolean checks before `&&`.'],
    practiceQuestions: ['Render a list of courses with a loading state, empty state, and populated state.'],
    interviewQA: [{ q: 'Why is array index discouraged as a React `key`?', a: 'If items are added/removed/reordered, index keys shift, causing React to mismatch component state and DOM inputs.' }],
    relatedTopics: ['Custom Hooks & State Management', 'Performance & Memoization'],
  }),
  t('jsx', {
    slug: 'custom-hooks-and-state',
    title: 'Custom Hooks, Context & Zustand',
    difficulty: 'Intermediate',
    readTime: '8 min',
    summary: 'Extract reusable stateful logic into `use*` hooks and share global state with Zustand.',
    definition: 'A Custom Hook is any function prefixed with `use` that composes built-in React Hooks; Zustand provides lightweight global stores without Context boilerplate.',
    explanation: 'Use `useLocalStorage` or `useDebounce` custom hooks for reusable component behavior, and Zustand (`useAuthStore`, `useAdmissionStore`) for cross-route persisted state.',
    syntax: 'const user = useAuthStore((state) => state.user);',
    codeExample: `import { useEffect, useState } from 'react';
export function useDebounce(value, delay = 250) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return debounced;
}`,
    lineByLine: [{ line: 'clearTimeout(id)', explain: 'Cancels previous timer if user types again before 250ms.' }],
    expectedOutput: 'Returns updated value only after user pauses typing for 250ms.',
    realWorld: 'Debounced `/notes` search and persisted 3-step `/admission` drafts in SK KeyCode.',
    commonMistakes: ['Calling hooks conditionally inside `if (...)`—violates Rules of Hooks.'],
    bestPractices: ['Select only the needed slice in Zustand `useStore(s => s.user)` to minimize re-renders.'],
    practiceQuestions: ['Write a `useWindowWidth()` custom hook tracking viewport resize cleanly.'],
    interviewQA: [{ q: 'What are the two Rules of Hooks?', a: '1) Call Hooks only at the top level (never inside loops, conditions, or nested functions). 2) Call Hooks only from React functions or custom Hooks.' }],
    relatedTopics: ['Performance Optimization', 'Real-World Applications'],
  }),
  t('jsx', {
    slug: 'performance-optimization',
    title: 'Performance (useMemo, useCallback, React.memo & Lazy)',
    difficulty: 'Advanced',
    readTime: '8 min',
    summary: 'Avoid unnecessary re-renders and split heavy bundles with dynamic imports.',
    definition: '`useMemo` caches expensive calculations, `useCallback` stabilizes function references, and `React.lazy`/`next/dynamic` code-splits heavy components.',
    explanation: 'Profile first before sprinkling `useMemo` everywhere; use it meaningfully for heavy filtering/sorting or stabilizing props passed to memoized child charts/editors.',
    syntax: 'const filtered = useMemo(() => items.filter(match), [items, query]);',
    codeExample: `import { useMemo } from 'react';
function FilteredList({ items, query }) {
  const matches = useMemo(
    () => items.filter(i => i.toLowerCase().includes(query.toLowerCase())),
    [items, query]
  );
  return <div>Matches: {matches.length}</div>;
}`,
    lineByLine: [{ line: 'useMemo(..., [items, query])', explain: 'Recomputes only when items or query actually change.' }],
    expectedOutput: 'Displays filtered match count without recomputing on unrelated parent renders.',
    realWorld: 'Lazy-loading Monaco Editor or heavy PDF libraries (`await import("jspdf")`) only on demand.',
    commonMistakes: ['Wrapping trivial arithmetic in `useMemo`—adds memory overhead without benefit.'],
    bestPractices: ['Dynamically import heavy libraries like `jspdf` inside click handlers so initial page JS stays small.'],
    practiceQuestions: ['Explain how SK KeyCode lazy-loads `jsPDF` inside `generateAdmissionPDF()`.'],
    interviewQA: [{ q: 'What is the difference between useMemo and useCallback?', a: 'useMemo caches the return value of a function; useCallback caches the function instance itself.' }],
    relatedTopics: ['Real-World Applications', 'Best Practices'],
  }),
  t('jsx', {
    slug: 'real-world-applications',
    title: 'Real-World Applications of React.js',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'SPAs, Next.js full-stack apps, interactive dashboards, and design systems.',
    definition: 'React powers interactive web apps ranging from SaaS dashboards and e-commerce storefronts to cloud code IDEs.',
    explanation: 'Paired with Next.js App Router, React delivers server-rendered SEO pages alongside rich client islands like Monaco Editor, Recharts analytics, and streaming AI chat.',
    syntax: '"use client"; // Marks interactive browser island in Next.js App Router',
    codeExample: `// Client vs Server boundary in Next.js
export function StatBadge({ label, value }) {
  return <div className="stat"><strong>{value}</strong> <span>{label}</span></div>;
}`,
    lineByLine: [{ line: 'StatBadge', explain: 'Pure presentational component usable in both Server and Client Components.' }],
    expectedOutput: 'Renders clean stat badge.',
    realWorld: 'SK KeyCode combines Server-first layout with interactive client modules (ChatWidget, Monaco, jsPDF).',
    commonMistakes: ['Adding `"use client"` to the root layout unnecessarily when only small interactive leaves need it.'],
    bestPractices: ['Keep `"use client"` leaves as small as possible.'],
    practiceQuestions: ['Design a component hierarchy for a Course Checkout page.'],
    interviewQA: [{ q: 'What is the difference between Server Components and Client Components in Next.js?', a: 'Server Components run only on the server with zero client JS bundle; Client Components ("use client") hydrate in the browser for state, effects, and event listeners.' }],
    relatedTopics: ['Best Practices', 'Interview Questions'],
  }),
  t('jsx', {
    slug: 'best-practices',
    title: 'React.js Best Practices',
    difficulty: 'Intermediate',
    readTime: '7 min',
    summary: 'Write clean, maintainable React: derive state, handle loading/error UI, and avoid anti-patterns.',
    definition: 'Idiomatic React avoids redundant derived state, cleans up effects, uses stable keys, and handles loading/empty/error states explicitly.',
    explanation: 'Never mirror props into `useState` unless intentionally creating an uncontrolled initial draft; compute derived values directly during render.',
    syntax: 'const fullName = `${first} ${last}`; // derive during render, do not store in useState',
    codeExample: `function StudentSummary({ items }) {
  const total = items.reduce((a, b) => a + b.xp, 0);
  return <p>Total XP: {total}</p>;
}`,
    lineByLine: [{ line: 'const total = ...', explain: 'Derived directly from props—never goes out of sync!' }],
    expectedOutput: 'Total XP calculated accurately on every render.',
    realWorld: 'Shopping cart subtotals and filtered search counts.',
    commonMistakes: ['Syncing `props` into `useState` via `useEffect`, causing double renders and stale UI.'],
    bestPractices: ['Compute derived values inline; always handle Loading, Error, and Empty UI states.'],
    practiceQuestions: ['Refactor a component storing `filteredItems` in `useState` to compute it directly during render.'],
    interviewQA: [{ q: 'Why is syncing props to state with useEffect considered an anti-pattern?', a: 'It introduces an extra render pass and risks stale state; compute derived values directly or reset via a `key` prop.' }],
    relatedTopics: ['Interview Questions', 'Practical Projects'],
  }),
  t('jsx', {
    slug: 'interview-questions',
    title: 'React.js Interview Questions & Answers',
    difficulty: 'Intermediate',
    readTime: '8 min',
    summary: 'Core React interviews: Reconciliation, keys, Hooks lifecycle, controlled vs uncontrolled inputs.',
    definition: 'React interviews test component lifecycle understanding, state immutability, Hook pitfalls, and rendering optimization.',
    explanation: 'Be ready to explain stale closures inside `useEffect`, controlled vs uncontrolled inputs, and lifting state up.',
    syntax: '<input ref={inputRef} defaultValue="Uncontrolled" />',
    codeExample: `// Controlled vs Uncontrolled summary
// Controlled: value + onChange (React Hook Form / useState)
// Uncontrolled: ref.current.value
console.log("Controlled inputs keep state in sync every keystroke.");`,
    lineByLine: [{ line: 'Controlled input', explain: 'React state drives input value at every moment.' }],
    expectedOutput: 'Controlled inputs keep state in sync every keystroke.',
    realWorld: 'Multi-step validated admission forms use React Hook Form + Zod.',
    commonMistakes: ['Switching an input from uncontrolled (`value={undefined}`) to controlled (`value="abc"`) mid-lifecycle.'],
    bestPractices: ['Always initialize controlled state with `""` rather than `undefined`.'],
    practiceQuestions: ['Explain when to use `useRef` instead of `useState`.'],
    interviewQA: [
      { q: 'What is the difference between useRef and useState?', a: 'Updating `useState` triggers a re-render; mutating `ref.current` persists across renders WITHOUT triggering a re-render (ideal for DOM refs, timers, and previous values).' },
      { q: 'What is "lifting state up"?', a: 'Moving shared state to the closest common ancestor component so sibling components stay synchronized via props.' },
    ],
    relatedTopics: ['Practical Projects', 'Node.js Introduction'],
  }),
  t('jsx', {
    slug: 'practical-projects',
    title: 'React.js Practical Projects',
    difficulty: 'Intermediate',
    readTime: '9 min',
    summary: 'Build an Interactive Kanban Board, Live Notes Filter, and Multi-Step Admission Wizard.',
    definition: 'Practical React projects unite component composition, state stores, API fetching, and responsive CSS Modules.',
    explanation: 'Combine `useState`/`useEffect`, clean props, and CSS Grid to build a live searchable Course Directory with bookmark persistence.',
    syntax: '<CourseCard key={c.id} course={c} onBookmark={toggle} />',
    codeExample: `// Bookmark toggle pattern
const toggleId = (list, id) =>
  list.includes(id) ? list.filter(x => x !== id) : [...list, id];
console.log(toggleId(["c", "java"], "python"));`,
    lineByLine: [{ line: 'list.includes(id) ? ...', explain: 'Immutably adds or removes a course bookmark ID.' }],
    expectedOutput: '[ \'c\', \'java\', \'python\' ]',
    realWorld: 'Bookmarking lessons, wishlist carts, and multi-select filters.',
    commonMistakes: ['Forgetting to persist bookmarks to `localStorage` or backend API on toggle.'],
    bestPractices: ['Persist draft/bookmark state via Zustand `persist` middleware.'],
    practiceQuestions: ['Build a searchable Course Catalog with Bookmark toggle and Difficulty filter pills.'],
    interviewQA: [{ q: 'How do you persist React state cleanly across page refreshes?', a: 'Sync state to `localStorage` (e.g., via Zustand `persist`) or store it in a backend database via REST APIs.' }],
    relatedTopics: ['Node.js Introduction'],
  }),
];

const nodeTopics = [
  t('javascript', {
    slug: 'introduction',
    title: 'Introduction to Node.js',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'Run scalable, non-blocking JavaScript servers outside the browser with Node.js.',
    definition: 'Node.js is an open-source, cross-platform JavaScript runtime built on Chrome’s V8 engine and the libuv asynchronous I/O library.',
    explanation: 'Node.js enables developers to write backend REST APIs, microservices, CLIs, and real-time servers in JavaScript using an event-driven, non-blocking I/O model.',
    syntax: 'node server.js',
    codeExample: `const os = require('os');
console.log("Platform:", os.platform(), "| CPUs:", os.cpus().length);`,
    lineByLine: [{ line: "require('os')", explain: 'Imports Node’s built-in Operating System inspection module.' }],
    expectedOutput: 'Platform: win32 (or linux) | CPUs: 8',
    realWorld: 'Netflix, PayPal, LinkedIn, Uber, and all 8 SK KeyCode backend microservices run on Node.js.',
    commonMistakes: ['Running heavy CPU-bound loops (e.g., huge prime factorization) directly on the main event loop thread.'],
    bestPractices: ['Keep Node handlers async/non-blocking and offload heavy CPU jobs to Worker Threads or child processes.'],
    practiceQuestions: ['Print Node’s current working directory (`process.cwd()`) and memory usage (`process.memoryUsage()`).'],
    interviewQA: [{ q: 'Why is Node.js fast for I/O-heavy apps despite being single-threaded?', a: 'libuv delegates network/file/DB operations to the OS kernel asynchronously and resumes callbacks on the event loop without blocking on idle threads.' }],
    relatedTopics: ['History and Features', 'Installation and Setup'],
  }),
  t('javascript', {
    slug: 'history-and-features',
    title: 'History and Features of Node.js',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'Created by Ryan Dahl (2009); explore V8, libuv, npm, and built-in ES modules.',
    definition: 'Introduced by Ryan Dahl in 2009, Node.js paired Google’s V8 engine with non-blocking event-driven I/O.',
    explanation: 'Modern Node.js (v20–v24+) includes native `fetch()`, built-in test runner (`node --test`), `.env` support, `--watch` mode, and TypeScript stripping.',
    syntax: 'node --watch src/index.js',
    codeExample: `console.log("Node features: V8 + libuv + npm + native fetch()");
console.log("Fetch available natively:", typeof fetch === "function");`,
    lineByLine: [{ line: 'typeof fetch === "function"', explain: 'Modern Node includes standard browser-compatible `fetch()` built in.' }],
    expectedOutput: 'Node features: V8 + libuv + npm + native fetch()\nFetch available natively: true',
    realWorld: 'Zero-dependency health checks and microservice-to-microservice HTTP calls.',
    commonMistakes: ['Installing `node-fetch` on Node 18+ when native `fetch` is already built in.'],
    bestPractices: ['Use Node 20/22/24 LTS in production Docker images (`node:20-alpine`).'],
    practiceQuestions: ['Test `node --watch` on a small script and verify it auto-restarts on save.'],
    interviewQA: [{ q: 'What is libuv in Node.js?', a: 'A C library providing Node’s asynchronous event loop, filesystem/DNS thread pool, and cross-platform networking.' }],
    relatedTopics: ['Installation and Setup', 'First Program (Hello World)'],
  }),
  t('javascript', {
    slug: 'installation-and-setup',
    title: 'Installation & Setup (Node, npm & package.json)',
    difficulty: 'Beginner',
    readTime: '5 min',
    summary: 'Install Node.js LTS, initialize `package.json`, and configure scripts.',
    definition: 'Node ships with `npm` (Node Package Manager), managing dependencies and runnable project scripts in `package.json`.',
    explanation: 'Initialize a backend service with `npm init -y`, install Express (`npm install express`), and keep secrets in `.env` ignored by Git.',
    syntax: 'npm init -y && npm install express cors helmet dotenv',
    codeExample: `// package.json scripts:
// "start": "node src/index.js", "dev": "node --watch src/index.js"
console.log("Node setup verified!");`,
    lineByLine: [{ line: 'npm init -y', explain: 'Generates default package.json manifest.' }],
    expectedOutput: 'Node setup verified!',
    realWorld: 'Every one of SK KeyCode’s 8 services has its own isolated `package.json` and `.env`.',
    commonMistakes: ['Committing `node_modules/` or `.env` secrets to GitHub.'],
    bestPractices: ['Always add `node_modules/` and `.env` to `.gitignore`, while keeping `.env.example`.'],
    practiceQuestions: ['Create a new folder, run `npm init -y`, and add a `"start"` script.'],
    interviewQA: [{ q: 'What is `package-lock.json` used for?', a: 'It locks exact dependency tree versions so every developer and CI server installs identical packages.' }],
    relatedTopics: ['First Program (Hello World)', 'Modules & Core APIs'],
  }),
  t('javascript', {
    slug: 'hello-world',
    title: 'First Node.js Server (Hello World HTTP)',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'Create a real HTTP server using Node’s built-in `http` module.',
    definition: 'Node’s built-in `http.createServer` handles incoming requests and streams responses on a TCP port.',
    explanation: 'Understanding raw `http.createServer` clarifies how Express works under the hood.',
    syntax: 'http.createServer((req, res) => { res.end("Hello"); }).listen(4000);',
    codeExample: `const http = require('http');
const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ message: 'Hello from SK Node.js!' }));
});
console.log("Server configured with handler:", typeof server.listen);`,
    lineByLine: [
      { line: 'res.writeHead(200, ...)', explain: 'Sets HTTP status 200 and JSON Content-Type header.' },
      { line: 'res.end(...)', explain: 'Sends body and closes the HTTP response stream.' },
    ],
    expectedOutput: 'Server configured with handler: function',
    realWorld: 'Lightweight health probes and custom reverse proxies.',
    commonMistakes: ['Forgetting `res.end()`, leaving the browser loading forever until timeout.'],
    bestPractices: ['Use Express or Fastify for routing, middleware, and validation in real APIs.'],
    practiceQuestions: ['Build a tiny `http` server returning `"OK"` on `/health` and `"Not Found"` (`404`) otherwise.'],
    interviewQA: [{ q: 'How does `req` and `res` work in Node http?', a: '`req` is a Readable stream (incoming headers/body) and `res` is a Writable stream (outgoing status/headers/body).' }],
    relatedTopics: ['Modules & File System', 'Express.js & Middleware'],
  }),
  t('javascript', {
    slug: 'modules-and-filesystem',
    title: 'Core Modules (fs, path, events) & Streams',
    difficulty: 'Intermediate',
    readTime: '8 min',
    summary: 'Read/write files with `fs/promises`, build safe paths, and emit events.',
    definition: 'Node’s core standard library (`fs`, `path`, `events`, `stream`, `crypto`) provides zero-install server primitives.',
    explanation: 'Streams let you process gigabyte files chunk-by-chunk (`createReadStream`) using tiny constant RAM instead of loading the entire file into memory.',
    syntax: 'fs.createReadStream("big.csv").pipe(res);',
    codeExample: `const EventEmitter = require('events');
const bus = new EventEmitter();
bus.on('admission', (id) => console.log("Generating receipt for:", id));
bus.emit('admission', 'SKC-2026-00001');`,
    lineByLine: [
      { line: 'bus.on("admission", ...)', explain: 'Registers an asynchronous event listener.' },
      { line: 'bus.emit("admission", ...)', explain: 'Triggers all matching listeners synchronously.' },
    ],
    expectedOutput: 'Generating receipt for: SKC-2026-00001',
    realWorld: 'Express `app`, HTTP servers, and Streams all inherit from Node’s `EventEmitter`.',
    commonMistakes: ['Ignoring `"error"` events on an EventEmitter—unhandled `"error"` crashes the Node process.'],
    bestPractices: ['Use `pipeline()` from `stream/promises` to handle stream errors and cleanup automatically.'],
    practiceQuestions: ['Use `crypto.randomUUID()` to generate unique session tokens in Node.'],
    interviewQA: [{ q: 'Why use Streams instead of fs.readFile for large files?', a: 'fs.readFile buffers the entire file in RAM; Streams process small chunks (e.g. 64KB) with constant low memory.' }],
    relatedTopics: ['Express.js & Middleware', 'Databases & Prisma/MongoDB'],
  }),
  t('javascript', {
    slug: 'express-and-middleware',
    title: 'Express.js Routing & Middleware Pipeline',
    difficulty: 'Intermediate',
    readTime: '9 min',
    summary: 'Build REST APIs with Express routers, helmet, cors, JSON parsing, and JWT middleware.',
    definition: 'Express.js is Node’s minimalist web framework organizing HTTP endpoints around a chain of `(req, res, next)` middleware functions.',
    explanation: 'Middleware runs in order: security headers (`helmet`), `cors`, logging (`morgan`), `express.json()`, route auth (`authenticateToken`), route handlers, and centralized error handling.',
    syntax: 'app.use(express.json()); app.post("/api/apply", validate, handler);',
    codeExample: `// Express middleware pattern
function authGuard(req, res, next) {
  const token = req.headers?.authorization;
  if (!token) return res.status(401).json({ error: "Unauthorized" });
  next();
}
console.log("Middleware arity:", authGuard.length);`,
    lineByLine: [{ line: 'next()', explain: 'Passes control to the next middleware or final route handler.' }],
    expectedOutput: 'Middleware arity: 3',
    realWorld: 'All 8 SK KeyCode backend services (`auth`, `notes`, `editor`, `progress`, `practice`, `contact`, `chatbot`, `admission`) are Express apps.',
    commonMistakes: ['Calling `next()` after already sending `res.json(...)`, causing `ERR_HTTP_HEADERS_SENT`.'],
    bestPractices: ['Always `return res.status(...).json(...)` on early errors so execution stops cleanly.'],
    practiceQuestions: ['Write a request-timing middleware logging method, URL, and duration in ms.'],
    interviewQA: [{ q: 'How does Express differentiate normal middleware from error-handling middleware?', a: 'Error-handling middleware has 4 parameters: `(err, req, res, next)` instead of 3.' }],
    relatedTopics: ['Databases & Prisma/MongoDB', 'Authentication & Security'],
  }),
  t('javascript', {
    slug: 'databases-prisma-mongo',
    title: 'Databases with Prisma (SQLite) & Mongoose (MongoDB)',
    difficulty: 'Intermediate',
    readTime: '8 min',
    summary: 'Connect Node.js APIs cleanly to relational SQLite/Postgres via Prisma and MongoDB via Mongoose.',
    definition: 'ORMs/ODMs like Prisma and Mongoose provide schema modeling, migrations, connection pooling, and injection-safe queries.',
    explanation: 'Prisma generates a type-safe query client (`prisma.application.create(...)`), while Mongoose validates document schemas in MongoDB (`ChatSession.findOneAndUpdate`).',
    syntax: 'await prisma.user.findUnique({ where: { email } });',
    codeExample: `// Prisma transaction pattern (from admission-service)
const formatId = (year, serial) => \`SKC-\${year}-\${String(serial).padStart(5, '0')}\`;
console.log(formatId(2026, 42));`,
    lineByLine: [{ line: 'padStart(5, "0")', explain: 'Formats serial numbers cleanly as 00042.' }],
    expectedOutput: 'SKC-2026-00042',
    realWorld: 'SK KeyCode uses 7 isolated Prisma SQLite databases plus 1 Mongoose MongoDB database (`skchat`).',
    commonMistakes: ['Creating a `new PrismaClient()` inside every HTTP request instead of reusing one module-level singleton.'],
    bestPractices: ['Instantiate `PrismaClient` once per service and wrap multi-step writes in `prisma.$transaction`.'],
    practiceQuestions: ['Explain why each microservice in SK KeyCode owns its own database.'],
    interviewQA: [{ q: 'Why do microservices avoid sharing one database?', a: 'Database-per-service decouples schemas, prevents cross-service locking, and lets each service pick the right engine (SQLite/Postgres vs MongoDB).' }],
    relatedTopics: ['Authentication & Security', 'Real-World Applications'],
  }),
  t('javascript', {
    slug: 'auth-and-security',
    title: 'JWT Authentication, bcrypt & API Security',
    difficulty: 'Intermediate',
    readTime: '8 min',
    summary: 'Hash passwords with bcrypt, issue JWT tokens, and secure APIs with helmet/cors/zod.',
    definition: 'Stateless API auth hashes passwords with `bcryptjs`, signs tamper-proof JSON Web Tokens (`jsonwebtoken`), and validates every request body with `zod`.',
    explanation: 'Never store plain-text passwords! Hash with salt rounds (`bcrypt.hash(pw, 10)`), sign minimal claims into JWT, and set `helmet()` + strict `cors()` origins.',
    syntax: 'const token = jwt.sign({ id, role }, process.env.JWT_SECRET, { expiresIn: "7d" });',
    codeExample: `// Safe payload sanitization (never return passwordHash)
const user = { id: "u1", name: "Riya", passwordHash: "$2a$10$secret" };
const { passwordHash, ...safeUser } = user;
console.log(safeUser);`,
    lineByLine: [{ line: 'const { passwordHash, ...safeUser } = user;', explain: 'Strips sensitive passwordHash before sending HTTP JSON response.' }],
    expectedOutput: '{ id: \'u1\', name: \'Riya\' }',
    realWorld: 'SK KeyCode’s `auth-service` (`4001`) protects `/api/auth/me` and `/api/admission/admin/list` with JWT.',
    commonMistakes: ['Storing unhashed passwords or forgetting `expiresIn` on JWT tokens.'],
    bestPractices: ['Validate all incoming payloads with Zod before touching the database.'],
    practiceQuestions: ['Write a middleware verifying `Bearer <token>` from `req.headers.authorization`.'],
    interviewQA: [{ q: 'Is a JWT encrypted or encoded?', a: 'Standard JWTs (JWS) are Base64URL-encoded and cryptographically signed (not encrypted)—anyone can decode the payload, so never put secrets inside a JWT.' }],
    relatedTopics: ['Real-World Applications', 'Best Practices'],
  }),
  t('javascript', {
    slug: 'real-world-applications',
    title: 'Real-World Applications of Node.js',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'Microservices, SSE AI streaming gateways, CLI automation, and BFF APIs.',
    definition: 'Node.js excels at REST/GraphQL APIs, real-time WebSockets/SSE streaming, API gateways, and developer CLIs.',
    explanation: 'Our `chatbot-service` uses Node + Express SSE (`text/event-stream`) to pipe Groq AI tokens straight to the browser in real time.',
    syntax: 'res.setHeader("Content-Type", "text/event-stream"); res.write(`data: ${chunk}\\n\\n`);',
    codeExample: `const chunk = JSON.stringify({ token: "Hello" });
console.log(\`data: \${chunk}\\n\\n\`);`,
    lineByLine: [{ line: 'data: ...\\n\\n', explain: 'Standard Server-Sent Events (SSE) wire frame format.' }],
    expectedOutput: 'data: {"token":"Hello"}',
    realWorld: 'ChatGPT/Groq streaming UIs, live stock tickers, and build log streamers.',
    commonMistakes: ['Forgetting `res.flushHeaders()` or omitting double newline `\\n\\n` between SSE events.'],
    bestPractices: ['Use SSE for unidirectional AI streaming and WebSockets for bidirectional chat/multiplayer games.'],
    practiceQuestions: ['Write an Express SSE endpoint emitting numbers 1..5 every 500ms.'],
    interviewQA: [{ q: 'When is Node.js NOT the best choice?', a: 'Heavy synchronous CPU-intensive number crunching (video encoding, large matrix ML training) unless offloaded to native addons, Python, or worker queues.' }],
    relatedTopics: ['Best Practices', 'Interview Questions'],
  }),
  t('javascript', {
    slug: 'best-practices',
    title: 'Node.js Best Practices',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'Graceful shutdown, env validation, structured logging, and async error handling.',
    definition: 'Production Node services validate environment configs on startup, log HTTP requests (`morgan`), and handle unhandled rejections safely.',
    explanation: 'Always wrap async Express handlers in `try/catch`, limit JSON body sizes (`express.json({ limit: "1mb" })`), and separate routes/controllers from DB setup.',
    syntax: 'app.use(express.json({ limit: "1mb" }));',
    codeExample: `const PORT = Number(process.env.PORT || 4000);
console.log("Configured port:", PORT);`,
    lineByLine: [{ line: 'process.env.PORT || 4000', explain: 'Reads environment variable with clean fallback.' }],
    expectedOutput: 'Configured port: 4000',
    realWorld: 'Dockerized microservices injected with `PORT` and `DATABASE_URL` at runtime.',
    commonMistakes: ['Letting uncaught promise rejections crash Express routes without sending an HTTP 500 response.'],
    bestPractices: ['Keep `try/catch` in every async route and always expose a `GET /health` endpoint.'],
    practiceQuestions: ['Add a `/health` endpoint returning service name, uptime, and status.'],
    interviewQA: [{ q: 'Why should every microservice expose a `/health` endpoint?', a: 'Docker, Kubernetes, and load balancers poll `/health` to route traffic only to ready instances and restart unhealthy containers.' }],
    relatedTopics: ['Interview Questions', 'Practical Projects'],
  }),
  t('javascript', {
    slug: 'interview-questions',
    title: 'Node.js Interview Questions & Answers',
    difficulty: 'Intermediate',
    readTime: '8 min',
    summary: 'Node Event Loop phases, process.nextTick vs setImmediate, Cluster mode, and Streams.',
    definition: 'Node.js interviews focus on event loop internals, concurrency, error handling, and scalable API architecture.',
    explanation: 'Understand the 6 libuv Event Loop phases (Timers -> Pending -> Poll -> Check -> Close) and how `process.nextTick` and `Promise` microtasks interleave.',
    syntax: 'Promise.resolve().then(...); setImmediate(...);',
    codeExample: `setTimeout(() => console.log("setTimeout"), 0);
Promise.resolve().then(() => console.log("Promise microtask"));
console.log("Mainline sync");`,
    lineByLine: [{ line: 'Promise microtask', explain: 'Runs right after synchronous mainline before timers.' }],
    expectedOutput: 'Mainline sync\nPromise microtask\nsetTimeout',
    realWorld: 'Designing high-concurrency API gateways and debugging event loop lag.',
    commonMistakes: ['Calling `process.nextTick` recursively in a loop, which starves I/O callbacks.'],
    bestPractices: ['Prefer `setImmediate` over `process.nextTick` for deferring work across event loop turns.'],
    practiceQuestions: ['Explain how Node utilizes multi-core CPUs (`cluster` module or PM2 / Docker replicas).'],
    interviewQA: [
      { q: 'What is the difference between `setImmediate` and `setTimeout(fn, 0)`?', a: 'Inside an I/O callback, `setImmediate` always runs first (Check phase) before `setTimeout(fn, 0)` (Timers phase on next loop); outside I/O, order depends on system timer resolution.' },
    ],
    relatedTopics: ['Practical Projects', 'Python Introduction'],
  }),
  t('javascript', {
    slug: 'practical-projects',
    title: 'Node.js Practical Projects',
    difficulty: 'Intermediate',
    readTime: '8 min',
    summary: 'Build a URL Shortener API, Admission REST Microservice, and Streaming AI Proxy.',
    definition: 'Hands-on Node projects combine Express routing, Zod validation, Prisma persistence, and JWT auth.',
    explanation: 'Build a clean REST microservice exposing `POST /api/links` and `GET /:code` backed by SQLite.',
    syntax: 'app.post("/api/shorten", async (req, res) => { ... });',
    codeExample: `const crypto = require('crypto');
const shortCode = crypto.randomBytes(3).toString('hex');
console.log("Generated short URL slug:", shortCode);`,
    lineByLine: [{ line: 'crypto.randomBytes(3).toString("hex")', explain: 'Generates a cryptographically random 6-character slug.' }],
    expectedOutput: 'Generated short URL slug: a4f91c (varies)',
    realWorld: 'Link shorteners, webhook relays, and SK KeyCode’s Admission microservice.',
    commonMistakes: ['Using predictable sequential integers for public reset tokens instead of `crypto.randomBytes`.'],
    bestPractices: ['Always validate URLs with `new URL(input)` or Zod `.url()` before storing.'],
    practiceQuestions: ['Build an Express API with `POST /api/notes` and `GET /api/notes` validated with Zod.'],
    interviewQA: [{ q: 'How do you prevent SQL injection in Node.js APIs?', a: 'Use parameterized queries or an ORM like Prisma, never string-concatenating user input into raw SQL.' }],
    relatedTopics: ['Python Introduction'],
  }),
];

module.exports = { reactTopics, nodeTopics };
