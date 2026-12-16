const { makeTopic } = require('./builder');

function t(lang, cfg) {
  return makeTopic({ lang, ...cfg });
}

const javascriptTopics = [
  t('javascript', {
    slug: 'introduction',
    title: 'Introduction to JavaScript',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'Learn how JavaScript powers interactive browsers, Node.js servers, and full-stack apps.',
    definition: 'JavaScript (JS) is a high-level, dynamically typed, single-threaded, multi-paradigm programming language standardized as ECMAScript.',
    explanation: 'Originally created to make static HTML pages interactive inside Netscape browsers, JavaScript now runs everywhere: web browsers, backend APIs (Node.js/Deno/Bun), mobile apps (React Native), and desktop tools (Electron). Alongside HTML and CSS, it forms the core triad of web engineering.',
    syntax: 'console.log("Message");',
    codeExample: `const institute = "SK Classes";
const students = 120;
console.log(\`Welcome to \${institute}! Active learners: \${students}\`);`,
    lineByLine: [
      { line: 'const institute = "SK Classes";', explain: 'Declares an immutable string binding.' },
      { line: 'console.log(...)', explain: 'Prints formatted output to the browser DevTools console or Node.js terminal.' },
    ],
    expectedOutput: 'Welcome to SK Classes! Active learners: 120',
    realWorld: 'Interactive dashboards, live code editors, React UIs, and SK KeyCode’s Express microservices all run JavaScript.',
    commonMistakes: ['Confusing JavaScript with Java—they are completely unrelated languages.'],
    bestPractices: ['Always run JS in strict/module mode and inspect outputs in Chrome DevTools Console.'],
    practiceQuestions: ['Print your name and favorite programming topic using template literals (`...${}...`).'],
    interviewQA: [{ q: 'Is JavaScript interpreted or compiled?', a: 'Modern engines like V8 use JIT (Just-In-Time) compilation: parsing JS to bytecode and optimizing hot paths into machine code at runtime.' }],
    relatedTopics: ['History and Features', 'Variables'],
  }),
  t('javascript', {
    slug: 'history-and-features',
    title: 'History and Features of JavaScript',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'From Brendan Eich (1995) and ES6 (2015) to modern ES2025 features.',
    definition: 'JavaScript was created by Brendan Eich in 10 days in 1995 and evolved via TC39 ECMAScript releases, notably ES6 (2015).',
    explanation: 'ES6 transformed JS with `let`/`const`, arrow functions, classes, Promises, modules (`import`/`export`), and destructuring. Later editions added `async/await` (ES2017), optional chaining `?.`, and nullish coalescing `??`.',
    syntax: 'const city = user?.address?.city ?? "Unknown";',
    codeExample: `const student = { name: "Riya", profile: { batch: "Evening" } };
console.log(student.profile?.batch ?? "Not Assigned");
console.log(student.guardian?.phone ?? "No Phone");`,
    lineByLine: [
      { line: '?.', explain: 'Optional chaining safely returns undefined instead of throwing TypeError on missing nested objects.' },
      { line: '??', explain: 'Nullish coalescing falls back only when the left side is null or undefined.' },
    ],
    expectedOutput: 'Evening\nNo Phone',
    realWorld: 'API response parsing in React/Next.js relies heavily on `?.` and `??` to guard against missing fields.',
    commonMistakes: ['Using `||` instead of `??` when `0` or `""` are valid values.'],
    bestPractices: ['Use `??` for defaults when `0`, `false`, or `""` should be preserved.'],
    practiceQuestions: ['Safely read `order?.shipping?.pincode ?? "000000"` on an empty object `{}`.'],
    interviewQA: [{ q: 'What is the difference between || and ?? in JavaScript?', a: '|| falls back on any falsy value (0, "", false, null, undefined), while ?? falls back only on null or undefined.' }],
    relatedTopics: ['Installation and Setup', 'First Program (Hello World)'],
  }),
  t('javascript', {
    slug: 'installation-and-setup',
    title: 'Installation and Setup (Browser & Node.js)',
    difficulty: 'Beginner',
    readTime: '5 min',
    summary: 'Run JavaScript in browser DevTools, <script> tags, and Node.js runtime.',
    definition: 'JavaScript runs natively inside every browser engine and outside the browser via Node.js.',
    explanation: 'To run JS locally on your computer, install Node.js LTS (`node -v`). In web pages, link an external script using `<script src="app.js" defer></script>`.',
    syntax: 'node app.js',
    codeExample: `// Save as app.js and run: node app.js
console.log("Node version:", process.version);
console.log("2 + 3 =", 2 + 3);`,
    lineByLine: [
      { line: 'process.version', explain: 'Node.js global exposing the active runtime version.' },
    ],
    expectedOutput: 'Node version: v24.19.0\n2 + 3 = 5',
    realWorld: 'Backend APIs, CLI tools, and Next.js build toolchains run on Node.js.',
    commonMistakes: ['Attempting to access browser `document` or `window` inside Node.js.'],
    bestPractices: ['Use Node LTS and `<script defer>` in HTML.'],
    practiceQuestions: ['Run a `.js` file in SK KeyCode Editor and in your local terminal with `node`.'],
    interviewQA: [{ q: 'What is the difference between Browser JS and Node.js?', a: 'Browser JS provides DOM/Web APIs (window, document, fetch), while Node.js provides OS/server APIs (fs, path, http, process).' }],
    relatedTopics: ['First Program (Hello World)', 'Syntax and Basic Structure'],
  }),
  t('javascript', {
    slug: 'hello-world',
    title: 'First Program (Hello World)',
    difficulty: 'Beginner',
    readTime: '4 min',
    summary: 'Write and execute your first JavaScript Hello World program.',
    definition: 'Printing Hello World in JavaScript uses `console.log()` for terminal/DevTools output.',
    explanation: 'Using `console.log()` lets you verify expressions, inspect objects, and debug program flow immediately.',
    syntax: 'console.log("Hello, World!");',
    codeExample: `console.log("Hello, World!");
console.log("Welcome to SK KeyCode JavaScript!");`,
    lineByLine: [
      { line: 'console.log("Hello, World!");', explain: 'Invokes the log method on the console object with a string argument.' },
    ],
    expectedOutput: 'Hello, World!\nWelcome to SK KeyCode JavaScript!',
    realWorld: 'Server startup logs and client diagnostics rely on structured console logging.',
    commonMistakes: ['Writing `Console.log` with a capital C—JavaScript is case-sensitive.'],
    bestPractices: ['Remove noisy debug console.log statements before shipping production frontend code.'],
    practiceQuestions: ['Log your full name, city, and current year in one console.log call.'],
    interviewQA: [{ q: 'Is JavaScript case-sensitive?', a: 'Yes. `myVar`, `MyVar`, and `MYVAR` are three distinct identifiers.' }],
    relatedTopics: ['Syntax and Basic Structure', 'Variables'],
  }),
  t('javascript', {
    slug: 'syntax-and-basic-structure',
    title: 'Syntax and Basic Structure',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'Statements, semicolons, comments, blocks {}, and strict mode in JS.',
    definition: 'JavaScript syntax consists of statements separated by semicolons or newlines, grouped in `{ }` blocks, with `//` and `/* */` comments.',
    explanation: 'Although Automatic Semicolon Insertion (ASI) exists, ending statements with `;` prevents rare ambiguity bugs (e.g., lines starting with `[` or `(`).',
    syntax: '"use strict"; // statement;',
    codeExample: `"use strict";
/* Multi-line comment:
   Calculate discounted fee */
const fee = 5000;
const discount = 500;
console.log("Payable:", fee - discount);`,
    lineByLine: [
      { line: '"use strict";', explain: 'Enables strict mode to catch accidental global variables and silent errors.' },
      { line: '/* ... */', explain: 'Multi-line comment ignored by the JS engine.' },
    ],
    expectedOutput: 'Payable: 4500',
    realWorld: 'ES modules and TypeScript compile cleanly under strict mode.',
    commonMistakes: ['Putting a newline right after `return` before an object literal—ASI returns `undefined`!'],
    bestPractices: ['Always write explicit semicolons and use Prettier/ESLint for uniform formatting.'],
    practiceQuestions: ['Write a JS snippet using both single-line and multi-line comments.'],
    interviewQA: [{ q: 'What does "use strict" do?', a: 'It turns silent mistakes into errors—forbidding undeclared variables, duplicate parameter names, and assigning to read-only properties.' }],
    relatedTopics: ['Variables', 'Data Types'],
  }),
  t('javascript', {
    slug: 'variables',
    title: 'Variables (let, const & var)',
    difficulty: 'Beginner',
    readTime: '7 min',
    summary: 'Understand block scope, Temporal Dead Zone, and why const/let replaced var.',
    definition: 'Variables store named references to values in memory using `const` (constant binding), `let` (reassignable block-scoped), or legacy `var` (function-scoped).',
    explanation: 'Prefer `const` by default so references cannot be accidentally reassigned. Use `let` only when a counter or state must be reassigned. Avoid `var` because its function-scoping and hoisting cause subtle bugs inside loops.',
    syntax: 'const PI = 3.14159; let count = 0;',
    codeExample: `const course = "Full Stack";
let attempts = 1;
attempts += 1;
if (true) {
  const secret = "block-only";
  console.log(course, attempts, secret);
}`,
    lineByLine: [
      { line: 'const course = "Full Stack";', explain: 'Cannot be reassigned to another value.' },
      { line: 'let attempts = 1;', explain: 'Block-scoped variable that can be incremented.' },
    ],
    expectedOutput: 'Full Stack 2 block-only',
    realWorld: 'React components declare props, state, and callbacks with `const` and loop counters with `let`.',
    commonMistakes: ['Thinking `const obj = {}` freezes object properties—`const` protects the binding, not inner properties.'],
    bestPractices: ['Default to `const`, switch to `let` when reassignment is needed, and never use `var`.'],
    practiceQuestions: ['Test what happens if you access a `let` variable before its declaration line (ReferenceError / TDZ).'],
    interviewQA: [{ q: 'What is the Temporal Dead Zone (TDZ)?', a: 'The period between entering a block scope and the actual `let`/`const` declaration line where accessing the variable throws a ReferenceError.' }],
    relatedTopics: ['Data Types', 'Operators'],
  }),
  t('javascript', {
    slug: 'data-types',
    title: 'Data Types (Primitives vs Reference)',
    difficulty: 'Beginner',
    readTime: '7 min',
    summary: 'Master the 7 JS primitives and Object reference semantics + typeof quirks.',
    definition: 'JavaScript has 7 primitive types (`string`, `number`, `bigint`, `boolean`, `undefined`, `symbol`, `null`) and non-primitive `object` types (Objects, Arrays, Functions).',
    explanation: 'Primitives are immutable and copied by value; Objects/Arrays are mutable and copied by reference. Note the classic JS quirk: `typeof null === "object"`.',
    syntax: 'typeof 42; // "number"',
    codeExample: `const name = "Aarav";
const score = 95.5;
const passed = true;
let pending;
const empty = null;
console.log(typeof name, typeof score, typeof passed, typeof pending, empty === null);`,
    lineByLine: [
      { line: 'let pending;', explain: 'Declared without value -> automatically `undefined`.' },
      { line: 'empty === null', explain: 'Check null explicitly instead of relying on typeof.' },
    ],
    expectedOutput: 'string number boolean undefined true',
    realWorld: 'API JSON payloads serialize strings, numbers, booleans, null, arrays, and nested objects.',
    commonMistakes: ['Mutating an object copy `const b = a; b.x = 2` and unintentionally mutating `a`.'],
    bestPractices: ['Clone objects cleanly with spread `{ ...a }` or `structuredClone(a)`.'],
    practiceQuestions: ['Verify `Array.isArray([1, 2])` vs `typeof [1, 2]`.'],
    interviewQA: [{ q: 'What is the difference between null and undefined?', a: 'undefined means a variable was declared but not assigned yet; null is an intentional empty/no-value assignment.' }],
    relatedTopics: ['Operators', 'Conditional Statements'],
  }),
  t('javascript', {
    slug: 'operators',
    title: 'Operators (Arithmetic, Comparison, Logical & Spread)',
    difficulty: 'Beginner',
    readTime: '7 min',
    summary: 'Master === vs ==, ternary ?:, logical short-circuiting, and spread/rest.',
    definition: 'Operators perform math, comparisons, boolean logic, and object/array expansion on operands.',
    explanation: 'Always prefer strict equality `===` and `!==` over loose `==`, because `==` performs implicit type coercion (`"5" == 5` is true, `"" == 0` is true).',
    syntax: 'const status = score >= 40 ? "Pass" : "Fail";',
    codeExample: `const a = 10, b = "10";
console.log("Strict:", a === b, "Loose:", a == b);
const marks = 88;
const grade = marks >= 90 ? "A+" : "A";
console.log("Grade:", grade, "| Bitwise/Mod:", 17 % 5);`,
    lineByLine: [
      { line: 'a === b', explain: 'Checks both value and type without coercion (false).' },
      { line: 'marks >= 90 ? "A+" : "A"', explain: 'Inline ternary conditional expression.' },
    ],
    expectedOutput: 'Strict: false Loose: true\nGrade: A | Bitwise/Mod: 2',
    realWorld: 'React JSX uses ternary `condition ? <A /> : <B />` and `&&` continuously for conditional rendering.',
    commonMistakes: ['Using `==` instead of `===`, causing subtle truthy/coercion bugs.'],
    bestPractices: ['Always use `===` and `!==`.'],
    practiceQuestions: ['Evaluate `"10" + 5` vs `"10" - 5` and explain why they differ.'],
    interviewQA: [{ q: 'Why is === preferred over ==?', a: '=== compares both type and value with zero implicit type coercion.' }],
    relatedTopics: ['Conditional Statements', 'If, Else and Nested If'],
  }),
  t('javascript', {
    slug: 'conditional-statements',
    title: 'Conditional Statements (switch & ternary)',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'Branch execution cleanly using switch-case, break, default, and ternary expressions.',
    definition: 'Conditional statements execute different code blocks depending on whether boolean conditions evaluate to true or false.',
    explanation: 'Use `switch` when comparing one expression against multiple discrete constant values (e.g., user roles or HTTP status codes). Never forget `break` between cases to avoid fall-through!',
    syntax: 'switch (role) { case "ADMIN": ...; break; default: ...; }',
    codeExample: `const batch = "Evening";
switch (batch) {
  case "Morning":
    console.log("Starts at 8:00 AM");
    break;
  case "Evening":
    console.log("Starts at 6:00 PM");
    break;
  default:
    console.log("Check timetable");
}`,
    lineByLine: [
      { line: 'switch (batch)', explain: 'Matches batch strictly (===) against each case label.' },
      { line: 'break;', explain: 'Exits the switch block so subsequent cases do not run.' },
    ],
    expectedOutput: 'Starts at 6:00 PM',
    realWorld: 'Redux reducers, API action dispatchers, and role-based dashboards use switch statements or object lookup tables.',
    commonMistakes: ['Omitting break in switch cases, causing unintended fall-through.'],
    bestPractices: ['For large key-to-value mappings, prefer an object map `{ Morning: "8:00 AM" }[batch]`.'],
    practiceQuestions: ['Write a switch statement mapping day numbers 1–7 to weekday names.'],
    interviewQA: [{ q: 'Does switch use == or === in JavaScript?', a: 'switch uses strict equality (===) when comparing the expression to case values.' }],
    relatedTopics: ['If, Else and Nested If', 'Loops'],
  }),
  t('javascript', {
    slug: 'if-else-nested-if',
    title: 'If, Else, Else-If & Nested If',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'Write clear branching logic and simplify deep nested ifs using early returns.',
    definition: '`if / else if / else` evaluates sequential boolean conditions and runs the first matching branch.',
    explanation: 'You can nest `if` inside another `if` for multi-factor checks (e.g., logged in AND verified), though flattening nested ifs with `&&` or early returns improves readability.',
    syntax: 'if (cond1) { ... } else if (cond2) { ... } else { ... }',
    codeExample: `function checkEligibility(age, hasId) {
  if (age >= 15) {
    if (hasId) return "Eligible for Lab Access";
    return "Bring Student ID";
  }
  return "Minimum age is 15";
}
console.log(checkEligibility(19, true));`,
    lineByLine: [
      { line: 'if (age >= 15)', explain: 'Outer guard checking age threshold first.' },
      { line: 'if (hasId) return ...', explain: 'Nested check verifying ID possession.' },
    ],
    expectedOutput: 'Eligible for Lab Access',
    realWorld: 'Form validation, pricing discounts, and authentication middleware evaluate multi-branch rules.',
    commonMistakes: ['Writing `if (x = 5)` (assignment) instead of `if (x === 5)` (comparison).'],
    bestPractices: ['Use early guard returns to avoid 4+ levels of nested braces.'],
    practiceQuestions: ['Write a grading function returning A (>=90), B (>=75), C (>=50), or Needs Improvement.'],
    interviewQA: [{ q: 'List all 6 falsy values in JavaScript.', a: 'false, 0, -0, 0n, "", null, undefined, and NaN (technically 7/8 counting -0 and 0n).' }],
    relatedTopics: ['Loops (For, While, Do While)', 'Break and Continue'],
  }),
  t('javascript', {
    slug: 'loops',
    title: 'Loops (for, while, do-while, for..of)',
    difficulty: 'Beginner',
    readTime: '8 min',
    summary: 'Iterate arrays, ranges, and objects using classic for, while, do-while, for..of, and for..in.',
    definition: 'Loops repeat a block of code while a condition remains true or across every element of an iterable.',
    explanation: 'Use `for` when the iteration count is known, `while` when stopping depends on a dynamic condition, `do...while` when the body must execute at least once, and `for...of` to iterate array/string values cleanly.',
    syntax: 'for (const item of arr) { console.log(item); }',
    codeExample: `const nums = [10, 20, 30];
let sum = 0;
for (const n of nums) sum += n;

let w = 2;
while (w > 0) { console.log("While:", w--); }

let d = 0;
do { console.log("Do-While ran once:", d); } while (d > 0);
console.log("Sum:", sum);`,
    lineByLine: [
      { line: 'for (const n of nums)', explain: 'Cleanly iterates array values without manual index tracking.' },
      { line: 'do { ... } while (d > 0);', explain: 'Executes body once before evaluating the false condition.' },
    ],
    expectedOutput: 'While: 2\nWhile: 1\nDo-While ran once: 0\nSum: 60',
    realWorld: 'Paginating API results, rendering lists, and DSA array traversals rely on loops.',
    commonMistakes: ['Writing `for...in` on Arrays (iterates keys/strings and prototype properties) instead of `for...of`.'],
    bestPractices: ['Use `for...of` for arrays/strings/Sets and `Object.entries()` for objects.'],
    practiceQuestions: ['Print all even numbers from 2 to 20 using a `for` loop.'],
    interviewQA: [{ q: 'What is the difference between for...of and for...in?', a: 'for...of iterates over iterable values (Arrays, Strings, Maps, Sets); for...in iterates over enumerable property keys of an object.' }],
    relatedTopics: ['Break and Continue', 'Functions'],
  }),
  t('javascript', {
    slug: 'break-and-continue',
    title: 'Break and Continue',
    difficulty: 'Beginner',
    readTime: '5 min',
    summary: 'Exit loops early with break or skip individual iterations with continue.',
    definition: '`break` immediately terminates the enclosing loop, while `continue` skips the rest of the current iteration and jumps to the next step.',
    explanation: 'Stopping early as soon as a target item is found saves CPU work and avoids unnecessary loop iterations.',
    syntax: 'if (x === target) break; if (x < 0) continue;',
    codeExample: `const scores = [45, -1, 88, 99, 72];
for (const s of scores) {
  if (s < 0) continue; // skip invalid entry
  if (s === 99) {
    console.log("Found top score 99, stopping!");
    break;
  }
  console.log("Processed:", s);
}`,
    lineByLine: [
      { line: 'if (s < 0) continue;', explain: 'Skips -1 without logging it.' },
      { line: 'break;', explain: 'Exits the loop before reaching 72.' },
    ],
    expectedOutput: 'Processed: 45\nProcessed: 88\nFound top score 99, stopping!',
    realWorld: 'Linear search stops immediately via `break` once the match is located.',
    commonMistakes: ['Trying to use `break` or `continue` inside `.forEach()`—it throws a SyntaxError!'],
    bestPractices: ['Use `for...of` or `.some()`/`.find()` whenever you need early termination.'],
    practiceQuestions: ['Sum only positive numbers in `[5, -3, 8, -1, 10]` using `continue`.'],
    interviewQA: [{ q: 'Can you use break inside Array.prototype.forEach?', a: 'No. forEach invokes a callback function on each element; use for...of, Array.prototype.some, or Array.prototype.find for early exit.' }],
    relatedTopics: ['Functions', 'Parameters and Return Values'],
  }),
  t('javascript', {
    slug: 'functions',
    title: 'Functions (Declarations, Expressions & Arrow)',
    difficulty: 'Beginner',
    readTime: '8 min',
    summary: 'Write reusable logic using function declarations, expressions, and ES6 arrow functions.',
    definition: 'A JavaScript function is a first-class reusable block of code that can be stored in variables, passed as arguments, and returned from other functions.',
    explanation: 'Function declarations (`function add() {}`) are hoisted; function expressions (`const add = function() {}`) and arrow functions (`const add = (a, b) => a + b`) are not hoisted and arrow functions inherit lexical `this`.',
    syntax: 'const greet = (name) => `Hello, ${name}!`;',
    codeExample: `function square(n) { return n * n; }
const cube = (n) => n * n * n;
console.log(square(4), cube(3));`,
    lineByLine: [
      { line: 'function square(n)', explain: 'Hoisted declaration callable anywhere in its scope.' },
      { line: '(n) => n * n * n', explain: 'Concise arrow function with implicit return.' },
    ],
    expectedOutput: '16 27',
    realWorld: 'Event handlers, React components, Express route handlers, and utility helpers are all functions.',
    commonMistakes: ['Writing `(x) => { name: x }` without parentheses—JS treats `{` as a function body! Use `({ name: x })`.'],
    bestPractices: ['Keep functions small, focused on one task, and pure when possible.'],
    practiceQuestions: ['Convert a regular function `multiply(a, b)` into a one-line arrow function.'],
    interviewQA: [{ q: 'How do arrow functions differ from regular functions?', a: 'Arrow functions do not have their own `this`, `arguments`, or `prototype`, cannot be called with `new`, and inherit `this` lexically from their enclosing scope.' }],
    relatedTopics: ['Parameters and Return Values', 'Arrays'],
  }),
  t('javascript', {
    slug: 'parameters-and-return-values',
    title: 'Parameters, Defaults, Rest & Return Values',
    difficulty: 'Beginner',
    readTime: '7 min',
    summary: 'Use default parameters, rest (...args), destructured options, and return values.',
    definition: 'Parameters are named placeholders in a function signature; arguments are actual values passed at call time; `return` sends output back to the caller.',
    explanation: 'ES6 supports default values (`rate = 0.18`), rest parameters (`...nums`) collecting variable arguments into a true Array, and object destructuring for clean named options.',
    syntax: 'function sum(first = 0, ...rest) { return first + rest.reduce((a,b) => a+b, 0); }',
    codeExample: `function calculateTotal(price, taxRate = 0.18, ...fees) {
  const extra = fees.reduce((acc, f) => acc + f, 0);
  return Math.round(price * (1 + taxRate) + extra);
}
console.log(calculateTotal(1000));
console.log(calculateTotal(1000, 0.1, 50, 25));`,
    lineByLine: [
      { line: 'taxRate = 0.18', explain: 'Default value used if second argument is undefined.' },
      { line: '...fees', explain: 'Rest parameter captures any remaining arguments as an array.' },
    ],
    expectedOutput: '1180\n1175',
    realWorld: 'Configuration APIs use destructured default parameters like `function fetchUsers({ page = 1, limit = 20 } = {})`.',
    commonMistakes: ['Putting a rest parameter before the last parameter—rest must always be last.'],
    bestPractices: ['Pass an options object when a function takes more than 3 parameters.'],
    practiceQuestions: ['Write `avg(...nums)` returning the average of any count of numbers.'],
    interviewQA: [{ q: 'What does a function return if there is no return statement?', a: 'It implicitly returns undefined.' }],
    relatedTopics: ['Arrays', 'Strings'],
  }),
  t('javascript', {
    slug: 'arrays',
    title: 'Arrays & Higher-Order Methods',
    difficulty: 'Intermediate',
    readTime: '9 min',
    summary: 'Master push/pop, slice/splice, map, filter, reduce, find, and sorting.',
    definition: 'A JavaScript Array is a dynamic, zero-indexed ordered collection supporting heterogeneous elements and rich functional methods.',
    explanation: 'Prefer non-mutating methods (`map`, `filter`, `slice`, `[...arr]`) in React/stateful apps, and remember `.sort()` sorts lexicographically unless given `(a, b) => a - b`!',
    syntax: 'const doubled = nums.map(n => n * 2);',
    codeExample: `const marks = [72, 95, 84, 61, 90];
const top = marks.filter(m => m >= 80).sort((a, b) => b - a);
const total = top.reduce((acc, m) => acc + m, 0);
console.log("Top:", top, "Total:", total);`,
    lineByLine: [
      { line: '.filter(m => m >= 80)', explain: 'Returns a new array keeping only marks >= 80.' },
      { line: '.sort((a, b) => b - a)', explain: 'Numeric comparator sorting descending.' },
    ],
    expectedOutput: 'Top: [ 95, 90, 84 ] Total: 269',
    realWorld: 'Filtering search results, rendering React `.map()` lists, and summing shopping carts.',
    commonMistakes: ['Calling `[10, 2, 1].sort()` without a comparator—it produces `[1, 10, 2]`!'],
    bestPractices: ['Use `toSorted()` or `[...arr].sort(...)` to avoid mutating original state arrays.'],
    practiceQuestions: ['Given prices `[100, 250, 80]`, apply 10% discount via `.map()` and sum via `.reduce()`.'],
    interviewQA: [{ q: 'What is the difference between slice() and splice()?', a: 'slice(start, end) returns a shallow copy without mutating the array; splice(start, deleteCount, ...items) mutates the original array in place.' }],
    relatedTopics: ['Strings', 'Lists and Tuples'],
  }),
  t('javascript', {
    slug: 'strings',
    title: 'Strings & Template Literals',
    difficulty: 'Beginner',
    readTime: '7 min',
    summary: 'Manipulate immutable JS strings with slice, split, replaceAll, includes, and template literals.',
    definition: 'A JavaScript String is an immutable UTF-16 sequence of characters indexed from `0`.',
    explanation: 'Every string method returns a new string rather than modifying the original. Template literals (backticks) support multi-line text and `${expression}` interpolation.',
    syntax: 'const slug = title.trim().toLowerCase().replaceAll(" ", "-");',
    codeExample: `const raw = "  SK KeyCode JavaScript  ";
const clean = raw.trim();
console.log(clean.toUpperCase());
console.log(clean.includes("KeyCode"), clean.split(" "));`,
    lineByLine: [
      { line: 'raw.trim()', explain: 'Removes leading and trailing whitespace.' },
      { line: 'clean.split(" ")', explain: 'Splits string into an array of words.' },
    ],
    expectedOutput: 'SK KEYCODE JAVASCRIPT\ntrue [ \'SK\', \'KeyCode\', \'JavaScript\' ]',
    realWorld: 'URL slugification, form input sanitization, and email/CSV formatting.',
    commonMistakes: ['Trying `str[0] = "X"` expecting mutation—JS strings are immutable and ignore it silently (or throw in strict mode).'],
    bestPractices: ['Use `trim()` and `toLowerCase()` when normalizing user emails or search queries.'],
    practiceQuestions: ['Reverse a word `"keycode"` using `.split("").reverse().join("")`.'],
    interviewQA: [{ q: 'Are strings mutable in JavaScript?', a: 'No, all primitives including strings are immutable; string methods always return a brand-new string.' }],
    relatedTopics: ['Lists and Tuples', 'Dictionaries and Sets'],
  }),
  t('javascript', {
    slug: 'lists-and-tuples',
    title: 'Arrays as Lists & Destructured Tuples',
    difficulty: 'Intermediate',
    readTime: '7 min',
    summary: 'Use dynamic JS Arrays as lists and fixed-shape `[key, val]` pairs as tuples.',
    definition: 'JavaScript implements dynamic lists via `Array` and represents tuple-like fixed pairs using array destructuring (as seen in `Object.entries()` and React `useState`).',
    explanation: 'While JS has no separate runtime Tuple type yet, fixed-length arrays destructured as `const [count, setCount] = useState(0)` act as ergonomic tuples across the ecosystem.',
    syntax: 'const [x, y] = [10, 20];',
    codeExample: `const courses = ["C", "C++", "Java"];
courses.push("Python");
const [first, second, ...others] = courses;
const point = Object.freeze([28.61, 77.20]); // immutable tuple pattern
console.log(first, second, others, point);`,
    lineByLine: [
      { line: 'const [first, second, ...others]', explain: 'Unpacks positional list items and gathers remaining items.' },
      { line: 'Object.freeze([...])', explain: 'Prevents accidental push/mutation on a fixed tuple.' },
    ],
    expectedOutput: 'C C++ [ \'Java\', \'Python\' ] [ 28.61, 77.2 ]',
    realWorld: 'React Hooks (`[state, setState]`), `Promise.all` destructuring, and `Map` `[key, value]` entries.',
    commonMistakes: ['Mutating arrays returned by `Object.freeze` in non-strict mode (fails silently).'],
    bestPractices: ['Use destructuring for clean positional tuple unpacking.'],
    practiceQuestions: ['Swap two variables `[a, b] = [b, a]` without a temp variable using array destructuring.'],
    interviewQA: [{ q: 'How do React Hooks use tuple-style destructuring?', a: 'useState returns a 2-element array [currentValue, setterFunction] so callers can name each slot freely via destructuring.' }],
    relatedTopics: ['Dictionaries and Sets', 'Object-Oriented Programming'],
  }),
  t('javascript', {
    slug: 'dictionaries-and-sets',
    title: 'Objects, Map (Dictionaries) & Set',
    difficulty: 'Intermediate',
    readTime: '8 min',
    summary: 'Store key-value pairs in Objects/Map and unique collections in Set.',
    definition: 'JavaScript provides plain Objects (`{}`), `Map` (key-value dictionary preserving insertion order for any key type), and `Set` (unique values collection).',
    explanation: 'Use plain Objects for JSON records and structured data, `Map` when keys are dynamic or non-string (e.g., frequency counters in DSA), and `Set` for O(1) membership checks and deduplication.',
    syntax: 'const freq = new Map(); const unique = new Set(arr);',
    codeExample: `const nums = [1, 2, 2, 3, 3, 3];
const unique = [...new Set(nums)];
const freq = new Map();
for (const n of nums) freq.set(n, (freq.get(n) || 0) + 1);
console.log("Unique:", unique, "Count of 3:", freq.get(3));`,
    lineByLine: [
      { line: 'new Set(nums)', explain: 'Automatically deduplicates array elements in O(n).' },
      { line: 'freq.set(n, (freq.get(n) || 0) + 1)', explain: 'Builds a frequency map cleanly.' },
    ],
    expectedOutput: 'Unique: [ 1, 2, 3 ] Count of 3: 3',
    realWorld: 'Two-Sum caching, rate limiters, tag deduplication, and graph visited sets.',
    commonMistakes: ['Using `JSON.stringify(new Map())` directly—convert via `Object.fromEntries(map)` first!'],
    bestPractices: ['Use `Set` for `.has()` checks instead of `Array.includes()` on large lists.'],
    practiceQuestions: ['Count word frequencies in `"sk classes key of success sk"` using a `Map`.'],
    interviewQA: [{ q: 'When should you use Map instead of a plain Object {}?', a: 'Use Map when keys can be non-strings (objects/numbers), when insertion order or frequent additions/deletions matter, or to avoid prototype key collisions like __proto__.' }],
    relatedTopics: ['Object-Oriented Programming', 'Classes and Objects'],
  }),
  t('javascript', {
    slug: 'object-oriented-programming',
    title: 'Object-Oriented Programming in JavaScript',
    difficulty: 'Intermediate',
    readTime: '7 min',
    summary: 'Understand prototype-based OOP and ES6 class syntax in JavaScript.',
    definition: 'JavaScript OOP organizes state and behavior into objects linked via prototypes, with clean ES6 `class` syntax over prototype chains.',
    explanation: 'Under the hood, JS uses prototypal inheritance rather than traditional class blueprints—meaning objects inherit directly from prototype objects. ES6 `class` gives developers familiar syntax for encapsulation, inheritance, and clean methods.',
    syntax: 'class Base {} class Derived extends Base {}',
    codeExample: `const mentorProto = {
  greet() { return \`Hello from \${this.name}\`; }
};
const sk = Object.create(mentorProto);
sk.name = "SK Sir";
console.log(sk.greet());`,
    lineByLine: [
      { line: 'Object.create(mentorProto)', explain: 'Creates a new object whose prototype points to mentorProto.' },
    ],
    expectedOutput: 'Hello from SK Sir',
    realWorld: 'Custom Error subclasses, service wrappers, and game/canvas entities use JS OOP.',
    commonMistakes: ['Thinking JS classes are identical to Java classes—they are syntactic sugar over prototypes.'],
    bestPractices: ['Prefer composition over deep inheritance hierarchies in JS.'],
    practiceQuestions: ['Verify `Object.getPrototypeOf(sk) === mentorProto`.'],
    interviewQA: [{ q: 'How does prototypal inheritance work in JS?', a: 'When a property is not found on an object, JS walks up its [[Prototype]] chain until found or reaching null.' }],
    relatedTopics: ['Classes and Objects', 'Constructors'],
  }),
  t('javascript', {
    slug: 'classes-and-objects',
    title: 'Classes and Objects',
    difficulty: 'Intermediate',
    readTime: '7 min',
    summary: 'Define ES6 classes with instance properties, methods, and static utilities.',
    definition: 'A `class` is a template for creating object instances with shared methods using the `new` keyword.',
    explanation: 'Inside a `class`, define instance methods directly on the prototype and `static` helper methods on the class itself.',
    syntax: 'class Student { study() {} static count() {} }',
    codeExample: `class Course {
  constructor(name, weeks) {
    this.name = name;
    this.weeks = weeks;
  }
  info() { return \`\${this.name} (\${this.weeks}w)\`; }
}
const c1 = new Course("DSA", 12);
console.log(c1.info());`,
    lineByLine: [
      { line: 'new Course("DSA", 12)', explain: 'Allocates a new instance and runs constructor().' },
    ],
    expectedOutput: 'DSA (12w)',
    realWorld: 'API clients, custom store models, and validation helpers.',
    commonMistakes: ['Calling a class without `new`—throws TypeError.'],
    bestPractices: ['Name classes in PascalCase.'],
    practiceQuestions: ['Add a `static compareDuration(a, b)` method to `Course`.'],
    interviewQA: [{ q: 'What is a static method in a JS class?', a: 'A method attached to the class itself rather than instances, called via ClassName.method().' }],
    relatedTopics: ['Constructors', 'Inheritance'],
  }),
  t('javascript', {
    slug: 'constructors',
    title: 'Constructors in JavaScript',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'Initialize instance state and default fields with constructor().',
    definition: 'The `constructor` is a special method executed automatically when `new ClassName()` creates an instance.',
    explanation: 'Each class can have at most one `constructor`. In derived classes, `super(...)` must run before accessing `this`.',
    syntax: 'constructor(name = "Guest") { this.name = name; }',
    codeExample: `class Student {
  constructor(name, batch = "Morning") {
    this.name = name;
    this.batch = batch;
  }
}
const s = new Student("Kabir");
console.log(s);`,
    lineByLine: [
      { line: 'batch = "Morning"', explain: 'Provides constructor default argument since JS has no constructor overloading.' },
    ],
    expectedOutput: 'Student { name: \'Kabir\', batch: \'Morning\' }',
    realWorld: 'Initializing database connections or SDK clients (`new Groq({ apiKey })`).',
    commonMistakes: ['Declaring two constructor() methods in one class—throws SyntaxError.'],
    bestPractices: ['Validate required arguments inside constructor() and throw clear Errors if invalid.'],
    practiceQuestions: ['Create a `BankAccount` class initializing `owner` and `balance = 0`.'],
    interviewQA: [{ q: 'Does JavaScript support multiple overloaded constructors?', a: 'No, a class can have only one constructor; use default parameters or an options object instead.' }],
    relatedTopics: ['Inheritance', 'Polymorphism'],
  }),
  t('javascript', {
    slug: 'inheritance',
    title: 'Inheritance (extends & super)',
    difficulty: 'Intermediate',
    readTime: '7 min',
    summary: 'Extend base classes and invoke parent constructors/methods with super.',
    definition: 'Inheritance allows a child class (`extends`) to reuse and specialize properties and methods of a parent class.',
    explanation: 'Always call `super(...)` inside a child class constructor before using `this`.',
    syntax: 'class Child extends Parent { constructor(a) { super(a); } }',
    codeExample: `class User {
  constructor(name) { this.name = name; }
  role() { return "Member"; }
}
class Admin extends User {
  constructor(name, level) {
    super(name);
    this.level = level;
  }
  role() { return \`Admin L\${this.level}\`; }
}
console.log(new Admin("SK", 1).role());`,
    lineByLine: [
      { line: 'super(name);', explain: 'Calls User constructor to initialize `this.name`.' },
    ],
    expectedOutput: 'Admin L1',
    realWorld: 'Extending built-in `Error` (`class ValidationError extends Error`) for typed API error handling.',
    commonMistakes: ['Accessing `this` before calling `super()` in a subclass constructor.'],
    bestPractices: ['Limit inheritance depth to 1–2 levels; prefer composition for complex sharing.'],
    practiceQuestions: ['Create `AppError extends Error` carrying an HTTP `statusCode`.'],
    interviewQA: [{ q: 'Why must super() be called before this in a subclass constructor?', a: 'In ES6 classes, the parent constructor allocates and initializes `this`; accessing `this` beforehand throws a ReferenceError.' }],
    relatedTopics: ['Polymorphism', 'Encapsulation'],
  }),
  t('javascript', {
    slug: 'polymorphism',
    title: 'Polymorphism (Method Overriding)',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'Override parent methods so different subclasses respond uniquely to the same call.',
    definition: 'Polymorphism lets different object types share a common interface/method name while implementing type-specific behavior.',
    explanation: 'Because JavaScript is dynamically typed, any objects sharing a `.pay()` or `.area()` method work polymorphically without strict type casting.',
    syntax: 'shapes.forEach(s => console.log(s.area()));',
    codeExample: `class Circle { constructor(r) { this.r = r; } area() { return +(Math.PI * this.r ** 2).toFixed(2); } }
class Square { constructor(s) { this.s = s; } area() { return this.s * this.s; } }
const shapes = [new Circle(3), new Square(4)];
console.log(shapes.map(s => s.area()));`,
    lineByLine: [
      { line: 'shapes.map(s => s.area())', explain: 'Calls each shape’s own area() implementation uniformly.' },
    ],
    expectedOutput: '[ 28.27, 16 ]',
    realWorld: 'Payment gateways (`StripeProvider.charge()`, `RazorpayProvider.charge()`) share a unified interface.',
    commonMistakes: ['Writing big `if (type === "A") ... else if (type === "B")` switches instead of polymorphism.'],
    bestPractices: ['Design consistent method signatures across implementations.'],
    practiceQuestions: ['Create `EmailNotifier` and `WhatsAppNotifier` sharing a `.send(msg)` method.'],
    interviewQA: [{ q: 'Does JS support compile-time method overloading?', a: 'No; JS supports runtime overriding and handles variable signatures via default/rest parameters.' }],
    relatedTopics: ['Encapsulation', 'Abstraction'],
  }),
  t('javascript', {
    slug: 'encapsulation',
    title: 'Encapsulation & Private Fields (#)',
    difficulty: 'Intermediate',
    readTime: '7 min',
    summary: 'Protect internal class state using ES2022 `#private` fields and getters/setters.',
    definition: 'Encapsulation bundles data and methods together while restricting direct external modification of internal state.',
    explanation: 'Prefixing a class field with `#` makes it genuinely private at runtime—accessing `account.#balance` outside the class throws a SyntaxError.',
    syntax: 'class Account { #balance = 0; get balance() { return this.#balance; } }',
    codeExample: `class Wallet {
  #balance = 0;
  deposit(amt) { if (amt > 0) this.#balance += amt; }
  get balance() { return this.#balance; }
}
const w = new Wallet();
w.deposit(500);
console.log("Balance:", w.balance);`,
    lineByLine: [
      { line: '#balance = 0;', explain: 'Private class field inaccessible outside Wallet.' },
      { line: 'get balance()', explain: 'Exposes read-only controlled access.' },
    ],
    expectedOutput: 'Balance: 500',
    realWorld: 'Auth token managers and stateful SDK clients hide credentials using `#apiKey` or closures.',
    commonMistakes: ['Using `_balance` underscore convention expecting real privacy—only `#balance` enforces privacy.'],
    bestPractices: ['Guard state mutations inside validated methods instead of exposing raw fields.'],
    practiceQuestions: ['Add a `withdraw(amt)` method preventing negative balances.'],
    interviewQA: [{ q: 'How do you make a property truly private in modern JS classes?', a: 'Use the ES2022 #privateField syntax (or closures).' }],
    relatedTopics: ['Abstraction', 'Exception Handling'],
  }),
  t('javascript', {
    slug: 'abstraction',
    title: 'Abstraction in JavaScript',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'Hide implementation complexity behind clean public methods and base contracts.',
    definition: 'Abstraction exposes only essential operations to callers while hiding low-level mechanics.',
    explanation: 'In JavaScript, you can simulate abstract base classes by checking `if (new.target === Base)` in the constructor and throwing errors on unimplemented methods.',
    syntax: 'if (new.target === Storage) throw new Error("Abstract class");',
    codeExample: `class Storage {
  constructor() {
    if (new.target === Storage) throw new Error("Cannot instantiate abstract Storage");
  }
  save() { throw new Error("Must implement save()"); }
}
class LocalStorage extends Storage {
  save(data) { console.log("Saved locally:", data); }
}
new LocalStorage().save("SKC-001");`,
    lineByLine: [
      { line: 'new.target === Storage', explain: 'Prevents direct `new Storage()` instantiation.' },
    ],
    expectedOutput: 'Saved locally: SKC-001',
    realWorld: 'Our `apiFetch()` helper in SK KeyCode abstracts JWT headers, JSON parsing, and HTTP error checks.',
    commonMistakes: ['Exposing internal retry/header details to every UI component instead of abstracting them in a service helper.'],
    bestPractices: ['Keep public module APIs minimal and cohesive.'],
    practiceQuestions: ['Write a `fetchJson(url)` wrapper abstracting `fetch` + `res.ok` error checking.'],
    interviewQA: [{ q: 'What is new.target in JavaScript?', a: 'A meta-property inside constructors/functions referring to the constructor invoked with `new`, enabling abstract base checks.' }],
    relatedTopics: ['Exception Handling', 'File Handling'],
  }),
  t('javascript', {
    slug: 'exception-handling',
    title: 'Exception Handling (try, catch, finally, throw)',
    difficulty: 'Intermediate',
    readTime: '7 min',
    summary: 'Handle runtime and async errors gracefully without crashing your app.',
    definition: 'Exception handling intercepts runtime errors using `try / catch / finally` and raises domain errors with `throw new Error(...)`.',
    explanation: 'Always wrap `JSON.parse`, network `fetch` calls, and file I/O in `try/catch`. Use `finally` to stop loading spinners regardless of success or failure.',
    syntax: 'try { ... } catch (err) { ... } finally { ... }',
    codeExample: `function parseAdmission(jsonStr) {
  try {
    const data = JSON.parse(jsonStr);
    if (!data.name) throw new Error("Missing name");
    return data;
  } catch (err) {
    console.error("Handled:", err.message);
    return null;
  } finally {
    console.log("Parse attempt finished.");
  }
}
parseAdmission("{bad-json}");`,
    lineByLine: [
      { line: 'throw new Error("Missing name")', explain: 'Raises a structured Error with stack trace and message.' },
      { line: 'finally { ... }', explain: 'Always executes whether try succeeded or catch ran.' },
    ],
    expectedOutput: 'Handled: Expected property name or \'}\' in JSON at position 1\nParse attempt finished.',
    realWorld: 'Every API call in SK KeyCode uses `try/catch/finally` to clear loading states (`setLoading(false)`) and show toast notifications.',
    commonMistakes: ['Swallowing errors with an empty `catch (e) {}` block.'],
    bestPractices: ['Always throw `Error` instances (never raw strings) so stack traces are preserved.'],
    practiceQuestions: ['Write a `safeDivide(a, b)` throwing an Error when `b === 0`.'],
    interviewQA: [{ q: 'Does try/catch catch errors inside setTimeout?', a: 'No; synchronous try/catch only catches errors on the current call stack. Use try/catch inside the async callback or async/await.' }],
    relatedTopics: ['File Handling', 'Modules and Packages'],
  }),
  t('javascript', {
    slug: 'file-handling',
    title: 'File Handling (Node.js fs & Browser File API)',
    difficulty: 'Intermediate',
    readTime: '7 min',
    summary: 'Read and write files asynchronously in Node.js using fs/promises.',
    definition: 'In Node.js, the built-in `fs/promises` module reads, writes, and manages filesystem files asynchronously; in browsers, `File`/`Blob` APIs handle user-selected uploads/downloads.',
    explanation: 'Prefer `fs.promises` (`await fs.readFile(...)`) over synchronous `readFileSync` inside web servers so the Node.js event loop never blocks.',
    syntax: 'const text = await fs.readFile("notes.txt", "utf8");',
    codeExample: `// Node.js fs/promises example (conceptual trace)
const path = require("path");
const filePath = path.join("data", "students.json");
console.log("Safe cross-platform path:", filePath);`,
    lineByLine: [
      { line: 'path.join("data", "students.json")', explain: 'Builds OS-safe slashes (/ on Linux, \\ on Windows).' },
    ],
    expectedOutput: 'Safe cross-platform path: data\\students.json (or data/students.json on Linux)',
    realWorld: 'Our `editor-service` uses `fs.mkdtempSync` and `fs.writeFileSync` in OS temp folders to compile/run C, C++, and Python code.',
    commonMistakes: ['Hardcoding `/` or `\\` paths instead of `path.join()`.'],
    bestPractices: ['Use `fs/promises` in async server routes and `path.join()` everywhere.'],
    practiceQuestions: ['Write a Node script that saves `{ name: "SK" }` to `config.json` and reads it back.'],
    interviewQA: [{ q: 'Why avoid fs.readFileSync inside Express route handlers?', a: 'Sync calls block the single-threaded event loop, stalling every other concurrent user request.' }],
    relatedTopics: ['Modules and Packages', 'Libraries and Frameworks'],
  }),
  t('javascript', {
    slug: 'modules-and-packages',
    title: 'Modules (ESM import/export) & npm Packages',
    difficulty: 'Intermediate',
    readTime: '7 min',
    summary: 'Organize code across files with ES Modules and manage dependencies with npm.',
    definition: 'Modules split code into isolated files exposing explicit `export` bindings consumed via `import` (ESM) or `require()` (CommonJS).',
    explanation: 'Browsers, Next.js, and modern Node.js use ES Modules (`export function ...`, `import ... from ...`). `package.json` tracks dependencies and scripts.',
    syntax: 'export const API_URL = "..."; import { API_URL } from "./api";',
    codeExample: `// math.js -> export const add = (a, b) => a + b;
const add = (a, b) => a + b;
console.log("Module helper result:", add(15, 25));`,
    lineByLine: [
      { line: 'export const add', explain: 'Named export imported with curly braces { add }.' },
    ],
    expectedOutput: 'Module helper result: 40',
    realWorld: 'SK KeyCode separates API config in `frontend/lib/api.ts` and imports it across all 14 routes.',
    commonMistakes: ['Confusing default exports (`import Foo from ...`) with named exports (`import { Foo } from ...`).'],
    bestPractices: ['Prefer named exports for easier refactoring and tree-shaking.'],
    practiceQuestions: ['Create `format.js` exporting `formatINR(amount)` and import it in `index.js`.'],
    interviewQA: [{ q: 'What is the difference between CommonJS and ES Modules?', a: 'CommonJS uses dynamic synchronous require()/module.exports; ES Modules use static import/export enabling browser support and tree-shaking.' }],
    relatedTopics: ['Libraries and Frameworks', 'Advanced Concepts'],
  }),
  t('javascript', {
    slug: 'libraries-and-frameworks',
    title: 'JavaScript Libraries and Frameworks',
    difficulty: 'Intermediate',
    readTime: '7 min',
    summary: 'Tour the JS ecosystem: React, Next.js, Express, Zustand, Zod, and Framer Motion.',
    definition: 'Libraries solve targeted problems (date math, charts, validation), while frameworks define overall app architecture (Next.js, Express, NestJS).',
    explanation: 'SK KeyCode showcases the modern production JS stack: Next.js + React on the frontend, Zustand for state, Zod for schema validation, jsPDF for PDFs, and Express + Prisma on the backend.',
    syntax: 'import { z } from "zod"; const schema = z.object({ email: z.string().email() });',
    codeExample: `// Ecosystem overview example
const stack = {
  ui: "React + Next.js",
  state: "Zustand",
  backend: "Express + Prisma",
  validation: "Zod",
};
console.table ? console.log(JSON.stringify(stack)) : console.log(stack);`,
    lineByLine: [
      { line: 'JSON.stringify(stack)', explain: 'Serializes the tech stack map into JSON.' },
    ],
    expectedOutput: '{"ui":"React + Next.js","state":"Zustand","backend":"Express + Prisma","validation":"Zod"}',
    realWorld: 'Choosing well-maintained libraries prevents reinventing routing, auth, and validation.',
    commonMistakes: ['Installing heavy 100KB packages for trivial 5-line utilities.'],
    bestPractices: ['Master core JavaScript fundamentals first so learning any framework takes days, not months.'],
    practiceQuestions: ['Compare a library (Lodash/Zod) vs a framework (Next.js/Angular) in your own words.'],
    interviewQA: [{ q: 'What is the difference between a library and a framework?', a: 'Inversion of Control: your code calls a library, whereas a framework calls your code within its lifecycle.' }],
    relatedTopics: ['Advanced Concepts', 'Real-World Applications'],
  }),
  t('javascript', {
    slug: 'advanced-concepts',
    title: 'Advanced Concepts (Closures, Promises, Async/Await & Event Loop)',
    difficulty: 'Advanced',
    readTime: '11 min',
    summary: 'Master lexical closures, Promise.all, async/await, and the microtask event loop.',
    definition: 'A closure is a function bundled with its lexical scope; Promises and `async/await` manage non-blocking asynchronous operations scheduled by the Event Loop.',
    explanation: 'Because JS has a single call stack, slow network/timer tasks offload to Web APIs/libuv. Completed Promise callbacks enter the **Microtask Queue**, which drains completely before the next `setTimeout` macrotask runs.',
    syntax: 'const res = await Promise.all([fetchA(), fetchB()]);',
    codeExample: `function makeTracker(label) {
  let count = 0; // closed-over private state
  return () => ++count + " " + label;
}
const hit = makeTracker("views");
console.log(hit(), "|", hit());
Promise.resolve("Microtask!").then(console.log);
console.log("Sync finished first");`,
    lineByLine: [
      { line: 'let count = 0;', explain: 'Preserved inside the returned closure even after makeTracker returns.' },
      { line: 'Promise.resolve(...).then', explain: 'Queues a microtask running right after synchronous code finishes.' },
    ],
    expectedOutput: '1 views | 2 views\nSync finished first\nMicrotask!',
    realWorld: 'Debouncing search inputs, caching API calls, and streaming SSE AI tokens.',
    commonMistakes: ['Running independent `await` calls sequentially instead of `Promise.all([...])`.'],
    bestPractices: ['Use `Promise.all` for parallel async requests and `AbortController` to cancel stale fetches.'],
    practiceQuestions: ['Explain the exact output order of `sync`, `setTimeout(0)`, and `Promise.resolve().then(...)`.'],
    interviewQA: [{ q: 'Why does Promise.then run before setTimeout(fn, 0)?', a: 'Promise callbacks live in the Microtask Queue, which the Event Loop empties completely after each synchronous turn before picking one Macrotask (setTimeout).' }],
    relatedTopics: ['Real-World Applications', 'Best Practices'],
  }),
  t('javascript', {
    slug: 'real-world-applications',
    title: 'Real-World Applications of JavaScript',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'How JS powers SPAs, REST/GraphQL microservices, real-time chat, and serverless APIs.',
    definition: 'JavaScript enables end-to-end full-stack engineering with a single language across browser, server, and database tooling.',
    explanation: 'From streaming Groq AI responses via Server-Sent Events to generating client-side PDFs and running sandboxed code evaluators, JS handles both UI and backend microservices.',
    syntax: 'fetch("/api/admission/apply", { method: "POST", body: JSON.stringify(payload) });',
    codeExample: `// Simulating real-world API payload formatting
const application = { name: "Riya", course: "Full Stack" };
const payload = JSON.stringify(application);
console.log("Sending bytes:", payload.length);`,
    lineByLine: [
      { line: 'JSON.stringify(application)', explain: 'Converts JS object into wire-ready JSON string.' },
    ],
    expectedOutput: 'Sending bytes: 39',
    realWorld: 'SK KeyCode’s 8 Express microservices and Next.js frontend communicate over JSON HTTP/SSE in pure JS/TS.',
    commonMistakes: ['Forgetting `Content-Type: application/json` header on POST requests.'],
    bestPractices: ['Centralize API base URLs and error parsing in one `lib/api.ts` module.'],
    practiceQuestions: ['Write a fetch wrapper that throws an Error when `!res.ok`.'],
    interviewQA: [{ q: 'What is Server-Sent Events (SSE) vs WebSockets?', a: 'SSE is lightweight one-way server-to-client HTTP streaming (ideal for AI token streams); WebSockets provide full-duplex bidirectional communication.' }],
    relatedTopics: ['Best Practices', 'Interview Questions'],
  }),
  t('javascript', {
    slug: 'best-practices',
    title: 'JavaScript Best Practices',
    difficulty: 'Intermediate',
    readTime: '7 min',
    summary: 'Write predictable, bug-free JS using immutability, strict checks, and clean async error handling.',
    definition: 'Clean JavaScript emphasizes `const` by default, strict equality `===`, pure functions, and proper async error boundaries.',
    explanation: 'Avoid mutating input arguments, guard against nullish values with `?.`/`??`, and keep functions concise with early returns.',
    syntax: 'const updated = items.map(x => x.id === id ? { ...x, done: true } : x);',
    codeExample: `const tasks = [{ id: 1, done: false }, { id: 2, done: false }];
const next = tasks.map(t => (t.id === 1 ? { ...t, done: true } : t));
console.log("Original:", tasks[0].done, "Updated:", next[0].done);`,
    lineByLine: [
      { line: '{ ...t, done: true }', explain: 'Returns a fresh object copy without mutating the original array element.' },
    ],
    expectedOutput: 'Original: false Updated: true',
    realWorld: 'React and Zustand require immutable updates so UI re-renders trigger reliably.',
    commonMistakes: ['Mutating state arrays directly with `.push()` or `.sort()` inside React components.'],
    bestPractices: ['Always use `const`, `===`, `??`, and immutable state updates.'],
    practiceQuestions: ['Remove item with `id === 2` from an array immutably using `.filter()`.'],
    interviewQA: [{ q: 'Why does React require immutable state updates?', a: 'React uses shallow Object.is reference comparison; mutating an existing object keeps the same reference so React skips re-rendering.' }],
    relatedTopics: ['Interview Questions', 'Practical Projects'],
  }),
  t('javascript', {
    slug: 'interview-questions',
    title: 'JavaScript Interview Questions & Answers',
    difficulty: 'Intermediate',
    readTime: '9 min',
    summary: 'Master top JS interview topics: hoisting, closures, `this`, debouncing, and shallow vs deep copy.',
    definition: 'JS technical interviews test core execution mechanics—scope chains, closures, event loop order, and prototype behavior.',
    explanation: 'Practice implementing `debounce`, explaining why `this` changes in callbacks, and tracing `var` vs `let` inside `setTimeout` loops.',
    syntax: 'function debounce(fn, ms) { let id; return (...a) => { clearTimeout(id); id = setTimeout(() => fn(...a), ms); }; }',
    codeExample: `// Classic loop closure test
for (let i = 1; i <= 3; i++) {
  console.log("Block-scoped i:", i);
}`,
    lineByLine: [
      { line: 'for (let i = 1; ...)', explain: 'Creates a fresh `i` binding per iteration (unlike `var`).' },
    ],
    expectedOutput: 'Block-scoped i: 1\nBlock-scoped i: 2\nBlock-scoped i: 3',
    realWorld: 'Search bars debounce keystrokes by 250ms before calling backend `/search` APIs.',
    commonMistakes: ['Confusing debouncing (runs after pause) with throttling (runs at most once per interval).'],
    bestPractices: ['Be able to trace synchronous, microtask, and macrotask order on a whiteboard.'],
    practiceQuestions: ['Write a `debounce(fn, delay)` function from scratch.'],
    interviewQA: [
      { q: 'What is hoisting in JavaScript?', a: 'During creation phase, function declarations and `var` bindings are moved to the top of their scope (`var` initialized to undefined; `let`/`const` remain uninitialized in the TDZ).' },
      { q: 'How do you deep-clone an object cleanly?', a: 'Use `structuredClone(obj)` in modern JS (handles nested objects, arrays, Dates, Maps, Sets).' },
    ],
    relatedTopics: ['Practical Projects', 'TypeScript Introduction'],
  }),
  t('javascript', {
    slug: 'practical-projects',
    title: 'JavaScript Practical Projects',
    difficulty: 'Intermediate',
    readTime: '9 min',
    summary: 'Build a Debounced Search Filter, Expense Tracker, and Quiz Timer App in JS.',
    definition: 'Hands-on JS projects combine DOM/state updates, array transformations, localStorage persistence, and async API calls.',
    explanation: 'Build a lightweight Expense Tracker summarizing totals by category using `.reduce()` and `Map`.',
    syntax: 'expenses.reduce((acc, e) => acc + e.amount, 0)',
    codeExample: `const expenses = [
  { title: "DSA Book", cat: "Study", amt: 450 },
  { title: "Domain", cat: "Tech", amt: 800 },
  { title: "Notebook", cat: "Study", amt: 120 },
];
const total = expenses.reduce((sum, e) => sum + e.amt, 0);
console.log("Total Spent: INR", total);`,
    lineByLine: [
      { line: '.reduce((sum, e) => sum + e.amt, 0)', explain: 'Accumulates total expense cleanly starting from 0.' },
    ],
    expectedOutput: 'Total Spent: INR 1370',
    realWorld: 'Personal finance apps, cart calculators, and student fee trackers use these exact patterns.',
    commonMistakes: ['Omitting the initial value `0` in `.reduce()`, which crashes on empty arrays.'],
    bestPractices: ['Always supply the initial accumulator value to `.reduce()`.'],
    practiceQuestions: ['Extend the Expense Tracker to group totals by `cat` using an object or `Map`.'],
    interviewQA: [{ q: 'Why should you always pass an initial value to Array.prototype.reduce?', a: 'Without an initial value, an empty array throws TypeError and the first element is skipped as the callback input.' }],
    relatedTopics: ['TypeScript Introduction'],
  }),
];

// Generate full 34-chapter TypeScript track cleanly with authentic TS syntax & types
const tsTopics = [
  t('typescript', {
    slug: 'introduction',
    title: 'Introduction to TypeScript',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'Add static type safety, autocomplete, and compile-time checks to JavaScript.',
    definition: 'TypeScript (TS) is a strongly typed superset of JavaScript developed by Microsoft that compiles down to clean JavaScript.',
    explanation: 'Every valid `.js` file is valid TypeScript, but TS adds type annotations, interfaces, generics, and union types so bugs like `undefined is not a function` are caught in your editor before code ever runs.',
    syntax: 'const name: string = "SK Classes";',
    codeExample: `function greet(student: string, batchYear: number): string {
  return \`Welcome \${student} to Batch \${batchYear}!\`;
}
console.log(greet("Aarav", 2026));`,
    lineByLine: [
      { line: 'student: string', explain: 'Enforces that only string arguments can be passed.' },
      { line: '): string', explain: 'Verifies the function always returns a string.' },
    ],
    expectedOutput: 'Welcome Aarav to Batch 2026!',
    realWorld: 'SK KeyCode’s entire Next.js 14 frontend uses strict TypeScript across every component and API call.',
    commonMistakes: ['Overusing `: any`, which disables TypeScript’s type checking completely.'],
    bestPractices: ['Enable `"strict": true` in `tsconfig.json`.'],
    practiceQuestions: ['Write a typed `add(a: number, b: number): number` function.'],
    interviewQA: [{ q: 'Does TypeScript run natively in browsers?', a: 'No; `tsc` or bundlers (SWC/Babel) strip type annotations and emit standard JavaScript for browsers/Node.' }],
    relatedTopics: ['History and Features', 'Installation and Setup'],
  }),
  t('typescript', {
    slug: 'history-and-features',
    title: 'History and Features of TypeScript',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'Created by Anders Hejlsberg at Microsoft (2012) to scale large JS codebases.',
    definition: 'Released in 2012 by Microsoft, TypeScript brings structural typing, type inference, interfaces, and generics to JavaScript.',
    explanation: 'TypeScript powers Angular, VS Code, Next.js, Prisma, and Stripe SDKs because static types make refactoring large multi-file apps safe.',
    syntax: 'type Status = "IN_PROCESS" | "APPROVED" | "REJECTED";',
    codeExample: `type Status = "IN_PROCESS" | "APPROVED";
let status: Status = "IN_PROCESS";
console.log("Application status:", status);`,
    lineByLine: [{ line: 'type Status = ...', explain: 'Literal union type preventing typos like "IN_PROCSES".' }],
    expectedOutput: 'Application status: IN_PROCESS',
    realWorld: 'Prisma Client generates exact TypeScript types directly from your database schema.',
    commonMistakes: ['Thinking TypeScript adds runtime overhead—all types are erased at compile time.'],
    bestPractices: ['Use string literal unions for finite statuses and roles.'],
    practiceQuestions: ['Define a `BatchTiming` union type for Morning, Afternoon, Evening, Weekend.'],
    interviewQA: [{ q: 'What is structural typing (duck typing) in TypeScript?', a: 'Two types are compatible if they share the same shape/properties, even without sharing an explicit class/interface name.' }],
    relatedTopics: ['Installation and Setup', 'First Program (Hello World)'],
  }),
  t('typescript', {
    slug: 'installation-and-setup',
    title: 'Installation and Setup (tsc & tsconfig.json)',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'Install TypeScript via npm, initialize tsconfig.json, and compile `.ts` files.',
    definition: 'Install `typescript` globally or per-project and configure strict compiler rules in `tsconfig.json`.',
    explanation: 'Run `npm install -D typescript`, create config via `npx tsc --init`, and compile with `npx tsc`.',
    syntax: 'npx tsc --init && npx tsc',
    codeExample: `// tsconfig.json snippet
// { "compilerOptions": { "target": "ES2022", "strict": true, "noEmit": false } }
const ready: boolean = true;
console.log("TS configured:", ready);`,
    lineByLine: [{ line: '"strict": true', explain: 'Turns on strictNullChecks, noImplicitAny, and full type safety.' }],
    expectedOutput: 'TS configured: true',
    realWorld: 'Next.js auto-configures `tsconfig.json` and fails production builds on any type error.',
    commonMistakes: ['Leaving `strictNullChecks` off, allowing `null`/`undefined` crashes.'],
    bestPractices: ['Always keep `"strict": true` enabled on new projects.'],
    practiceQuestions: ['Initialize a `tsconfig.json` and inspect its generated options.'],
    interviewQA: [{ q: 'What does `noEmit: true` do in tsconfig.json?', a: 'It runs type-checking without writing `.js` output files—used when Next.js/Vite handles bundling.' }],
    relatedTopics: ['First Program (Hello World)', 'Syntax and Basic Structure'],
  }),
  t('typescript', {
    slug: 'hello-world',
    title: 'First Program (Hello World)',
    difficulty: 'Beginner',
    readTime: '4 min',
    summary: 'Write, type-check, and run your first `.ts` Hello World program.',
    definition: 'A TypeScript Hello World script explicitly types variables or lets TS infer them cleanly.',
    explanation: 'Create `hello.ts`, compile with `tsc hello.ts`, and execute `node hello.js` (or run directly via `tsx`).',
    syntax: 'const msg: string = "Hello, TypeScript!"; console.log(msg);',
    codeExample: `const msg: string = "Hello, World from SK KeyCode TS!";
console.log(msg);`,
    lineByLine: [{ line: ': string', explain: 'Explicit string type annotation.' }],
    expectedOutput: 'Hello, World from SK KeyCode TS!',
    realWorld: 'Every TS microservice or CLI tool starts from a typed entry file `src/index.ts`.',
    commonMistakes: ['Trying to execute `node hello.ts` on older Node versions without compiling or tsx.'],
    bestPractices: ['Let TS infer simple literals (`const x = 5`) and annotate function params/returns explicitly.'],
    practiceQuestions: ['Write `hello.ts` with typed `name: string` and `year: number`.'],
    interviewQA: [{ q: 'When should you rely on type inference vs explicit annotations?', a: 'Infer local variables initialized immediately; annotate function parameters, return types, and shared interfaces explicitly.' }],
    relatedTopics: ['Syntax and Basic Structure', 'Variables'],
  }),
  t('typescript', {
    slug: 'syntax-and-basic-structure',
    title: 'Syntax, Type Annotations & Interfaces',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'Learn type annotations, `interface`, `type` aliases, and optional `?` properties.',
    definition: 'TypeScript attaches `: Type` annotations after identifiers and defines object contracts with `interface` or `type`.',
    explanation: 'Interfaces describe object shapes cleanly and support optional (`?`) and `readonly` fields.',
    syntax: 'interface Student { readonly id: string; name: string; phone?: string; }',
    codeExample: `interface Student {
  readonly id: string;
  name: string;
  phone?: string;
}
const s: Student = { id: "SKC-1", name: "Riya" };
console.log(s.id, s.name);`,
    lineByLine: [
      { line: 'readonly id: string;', explain: 'Prevents reassigning `s.id` after creation.' },
      { line: 'phone?: string;', explain: 'Optional property that may be omitted.' },
    ],
    expectedOutput: 'SKC-1 Riya',
    realWorld: 'React component `Props` and API response models use `interface` across SK KeyCode.',
    commonMistakes: ['Mutating a `readonly` field—caught at compile time!'],
    bestPractices: ['Mark IDs and timestamps `readonly` on domain models.'],
    practiceQuestions: ['Define an `AdmissionDTO` interface matching our admission fields.'],
    interviewQA: [{ q: 'What is the difference between `interface` and `type`?', a: 'Both describe object shapes; `interface` supports declaration merging and `extends`, while `type` can also alias primitives, unions (`|`), and tuples.' }],
    relatedTopics: ['Variables', 'Data Types'],
  }),
  t('typescript', {
    slug: 'variables',
    title: 'Variables & Type Inference',
    difficulty: 'Beginner',
    readTime: '5 min',
    summary: 'Use let/const with explicit annotations or automatic inference.',
    definition: 'TypeScript variables follow JS `const`/`let` scoping while locking each variable’s static type.',
    explanation: 'Once `let score = 95;` is inferred as `number`, assigning `"ninety"` later fails at compile time.',
    syntax: 'let count: number = 0; const title = "DSA";',
    codeExample: `let xp = 100; // inferred as number
const track: string = "Full Stack";
xp += 25;
console.log(track, xp);`,
    lineByLine: [{ line: 'let xp = 100;', explain: 'TS automatically infers `number`.' }],
    expectedOutput: 'Full Stack 125',
    realWorld: 'Prevents accidental string-vs-number bugs like `"100" + 25 === "10025"`.',
    commonMistakes: ['Declaring `let x;` with no initializer or type—inferred as `any`.'],
    bestPractices: ['Always give a type annotation if a `let` variable starts uninitialized.'],
    practiceQuestions: ['Declare an uninitialized `let selectedCourse: string | null = null;`.'],
    interviewQA: [{ q: 'What is `any` vs `unknown` in TypeScript?', a: '`any` turns off type checking entirely; `unknown` accepts any value safely while requiring type narrowing before use.' }],
    relatedTopics: ['Data Types', 'Operators'],
  }),
  t('typescript', {
    slug: 'data-types',
    title: 'Data Types (Primitives, Union, Never, Unknown)',
    difficulty: 'Beginner',
    readTime: '7 min',
    summary: 'Master TS-specific types: unknown, never, void, unions, and intersections.',
    definition: 'TypeScript adds `unknown`, `never`, `void`, literal unions, and intersection types (`&`) on top of JS types.',
    explanation: 'Use `void` for functions returning nothing, `never` for functions that always throw or exhaustive switch checks, and `unknown` for untrusted JSON inputs.',
    syntax: 'type ID = string | number;',
    codeExample: `function formatInput(val: unknown): string {
  if (typeof val === "string") return val.trim().toUpperCase();
  if (typeof val === "number") return val.toFixed(2);
  return "Unsupported";
}
console.log(formatInput(" sk "), formatInput(42));`,
    lineByLine: [{ line: 'typeof val === "string"', explain: 'Type narrowing unlocks string methods on `unknown` safely.' }],
    expectedOutput: 'SK 42.00',
    realWorld: 'Parsing API errors (`catch (err: unknown)`) safely with `err instanceof Error`.',
    commonMistakes: ['Casting `as any` instead of narrowing `unknown`.'],
    bestPractices: ['Prefer `unknown` over `any` for external inputs and catch blocks.'],
    practiceQuestions: ['Write a function taking `string | number` and narrowing via `typeof`.'],
    interviewQA: [{ q: 'When is the `never` type used?', a: 'For functions that never return (always throw or infinite loop) and for unreachable branches in exhaustive switch checks.' }],
    relatedTopics: ['Operators', 'Conditional Statements'],
  }),
  t('typescript', {
    slug: 'operators',
    title: 'Type Operators (typeof, keyof, as const, ?? )',
    difficulty: 'Intermediate',
    readTime: '7 min',
    summary: 'Use keyof, typeof, non-null assertion (!), and type guards effectively.',
    definition: 'TypeScript adds type-level operators (`keyof`, `typeof`, `in`, `is`) alongside JS runtime operators.',
    explanation: '`keyof User` produces a union of valid property keys (`"id" | "name"`), preventing typos in dynamic property access.',
    syntax: 'function getProp<T, K extends keyof T>(obj: T, key: K): T[K] { return obj[key]; }',
    codeExample: `const course = { name: "TypeScript", weeks: 8 } as const;
type CourseKey = keyof typeof course;
const pick = (k: CourseKey) => course[k];
console.log(pick("name"), pick("weeks"));`,
    lineByLine: [
      { line: 'as const', explain: 'Deeply freezes literal types (`"TypeScript"`, `8`).' },
      { line: 'keyof typeof course', explain: 'Creates union `"name" | "weeks"`.' },
    ],
    expectedOutput: 'TypeScript 8',
    realWorld: 'Form field helpers and table column definitions use `keyof T` so column names stay typo-proof.',
    commonMistakes: ['Abusing non-null assertion `user!.name` when `user` might actually be null at runtime.'],
    bestPractices: ['Use `if (!user) return;` narrowing instead of `user!`.'],
    practiceQuestions: ['Use `keyof` to build a type-safe `pluck(obj, key)` helper.'],
    interviewQA: [{ q: 'What does `as const` do?', a: 'It turns an object or array literal into readonly with exact literal types instead of widened `string`/`number`.' }],
    relatedTopics: ['Conditional Statements', 'If, Else and Nested If'],
  }),
  t('typescript', {
    slug: 'conditional-statements',
    title: 'Conditional Statements & Exhaustive Switch',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'Narrow discriminated unions using switch and never exhaustiveness checks.',
    definition: 'Discriminated unions paired with `switch` let TypeScript verify at compile time that every variant is handled.',
    explanation: 'Attach a literal tag like `kind: "circle" | "square"` to each union member; TypeScript narrows fields inside each `case`.',
    syntax: 'switch (shape.kind) { case "circle": ... }',
    codeExample: `type Shape = { kind: "circle"; r: number } | { kind: "square"; s: number };
function area(sh: Shape): number {
  switch (sh.kind) {
    case "circle": return +(Math.PI * sh.r ** 2).toFixed(2);
    case "square": return sh.s * sh.s;
  }
}
console.log(area({ kind: "square", s: 5 }));`,
    lineByLine: [{ line: 'case "square":', explain: 'TS automatically knows `sh.s` exists here and `sh.r` does not.' }],
    expectedOutput: '25',
    realWorld: 'Reducer actions (`{ type: "ADD_ITEM", payload }` | `{ type: "CLEAR" }`) rely on discriminated unions.',
    commonMistakes: ['Forgetting a `default: const _exhaustive: never = x` check when new cases are added later.'],
    bestPractices: ['Use discriminated unions for multi-state UI (`loading` | `error` | `success`).'],
    practiceQuestions: ['Model an API state union (`loading`, `error`, `data`) and render each case.'],
    interviewQA: [{ q: 'What is a discriminated union?', a: 'A union of object types sharing a common literal property (discriminant) used by TypeScript to narrow types automatically.' }],
    relatedTopics: ['If, Else and Nested If', 'Loops'],
  }),
  t('typescript', {
    slug: 'if-else-nested-if',
    title: 'If, Else, Nested If & Control-Flow Narrowing',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'Leverage TypeScript control-flow analysis inside if/else blocks.',
    definition: 'TypeScript tracks `if/else` guards (`typeof`, `instanceof`, `in`) and automatically narrows types inside each branch.',
    explanation: 'When you check `if (typeof x === "string")`, TS knows `x` is `string` in the `if` block and excludes `string` in the `else` block!',
    syntax: 'if ("email" in contact) { console.log(contact.email); }',
    codeExample: `type Contact = { email: string } | { phone: string };
function notify(c: Contact) {
  if ("email" in c) console.log("Emailing:", c.email);
  else console.log("Calling:", c.phone);
}
notify({ phone: "9876543210" });`,
    lineByLine: [{ line: '"email" in c', explain: 'In-operator type guard narrows `Contact` to `{ email: string }`.' }],
    expectedOutput: 'Calling: 9876543210',
    realWorld: 'Validating heterogeneous webhook payloads or student contact methods.',
    commonMistakes: ['Writing custom boolean check functions without `x is Type` return type predicate.'],
    bestPractices: ['Use `typeof`, `Array.isArray`, `in`, and `instanceof` for instant zero-boilerplate narrowing.'],
    practiceQuestions: ['Write a guard checking `if (err instanceof Error)` inside a catch block.'],
    interviewQA: [{ q: 'What is a custom type predicate (`param is Type`)?', a: 'A function return type annotation telling TypeScript that if it returns true, the argument has that narrower type.' }],
    relatedTopics: ['Loops', 'Break and Continue'],
  }),
  t('typescript', {
    slug: 'loops',
    title: 'Loops (for, while, do-while, for..of)',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'Iterate typed arrays and tuples cleanly with loop variable inference.',
    definition: 'TypeScript supports all JavaScript loops while automatically inferring loop variable types from typed iterables.',
    explanation: 'In `for (const item of items)`, `item` automatically receives the element type of `items` so you get full autocomplete inside the loop body.',
    syntax: 'for (const item of items) { ... }',
    codeExample: `const scores: number[] = [85, 92, 78];
let sum = 0;
for (const s of scores) sum += s;
let i = 1;
do { console.log("Attempt:", i++); } while (i <= 2);
console.log("Avg:", (sum / scores.length).toFixed(1));`,
    lineByLine: [{ line: 'for (const s of scores)', explain: 'TS infers `s: number` automatically.' }],
    expectedOutput: 'Attempt: 1\nAttempt: 2\nAvg: 85.0',
    realWorld: 'Iterating typed database rows and chart datasets.',
    commonMistakes: ['Using `for...in` expecting element values instead of string keys.'],
    bestPractices: ['Prefer `for...of` over manual index loops when index is not needed.'],
    practiceQuestions: ['Loop over a typed `Student[]` array and print names of students scoring >= 80.'],
    interviewQA: [{ q: 'What type does `for (const k in obj)` assign to `k`?', a: 'String (`string`), because JavaScript object keys in `for...in` are always strings.' }],
    relatedTopics: ['Break and Continue', 'Functions'],
  }),
  t('typescript', {
    slug: 'break-and-continue',
    title: 'Break and Continue',
    difficulty: 'Beginner',
    readTime: '5 min',
    summary: 'Control typed loop flow early with break and continue.',
    definition: '`break` exits the current loop immediately; `continue` advances to the next iteration while preserving TypeScript narrowing.',
    explanation: 'If you write `if (!item) continue;`, TypeScript automatically narrows `item` to non-null for the rest of the loop body!',
    syntax: 'if (!row) continue; if (row.id === target) break;',
    codeExample: `const entries: (number | null)[] = [10, null, 25, -99, 40];
for (const val of entries) {
  if (val === null) continue;
  if (val < 0) break;
  console.log("Valid value:", val);
}`,
    lineByLine: [{ line: 'if (val === null) continue;', explain: 'Narrows `val` to `number` on subsequent lines!' }],
    expectedOutput: 'Valid value: 10\nValid value: 25',
    realWorld: 'Skipping null records when processing CSV/JSON batches.',
    commonMistakes: ['Using `break` inside `.forEach()`.'],
    bestPractices: ['Combine `if (!item) continue;` to keep loop bodies shallow and type-narrowed.'],
    practiceQuestions: ['Filter out null items in a loop using `continue` and verify TS treats `val` as non-null.'],
    interviewQA: [{ q: 'Does `if (!x) continue;` narrow types in TypeScript?', a: 'Yes, TS control-flow analysis excludes null/undefined for all lines following the `continue` guard.' }],
    relatedTopics: ['Functions', 'Parameters and Return Values'],
  }),
  t('typescript', {
    slug: 'functions',
    title: 'Functions & Function Overloads',
    difficulty: 'Intermediate',
    readTime: '7 min',
    summary: 'Type function signatures, callbacks, and TypeScript function overloads.',
    definition: 'TypeScript functions explicitly type parameter lists, return types, and callback types `(arg: T) => R`.',
    explanation: 'You can define reusable function types (`type Formatter = (s: string) => string`) and overload signatures when return types depend on argument types.',
    syntax: 'type Handler = (id: string) => Promise<void>;',
    codeExample: `type MathOp = (a: number, b: number) => number;
const multiply: MathOp = (a, b) => a * b;
console.log(multiply(6, 7));`,
    lineByLine: [{ line: 'type MathOp = ...', explain: 'Reusable function signature automatically typing `(a, b)`.' }],
    expectedOutput: '42',
    realWorld: 'Typing React event props (`onSubmit: (data: FormValues) => void`).',
    commonMistakes: ['Forgetting `void` return type on callback types.'],
    bestPractices: ['Always explicitly type exported utility function parameters and return types.'],
    practiceQuestions: ['Define a typed `Predicate<T> = (item: T) => boolean` type.'],
    interviewQA: [{ q: 'What is the difference between `void` and `undefined` as a return type?', a: '`void` ignores whatever value a callback returns (handy for `() => void`); `undefined` requires returning nothing or explicitly returning undefined.' }],
    relatedTopics: ['Parameters and Return Values', 'Arrays'],
  }),
  t('typescript', {
    slug: 'parameters-and-return-values',
    title: 'Parameters, Optional/Default Params & Return Types',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'Master optional `?`, default `=`, rest `...args: T[]`, and async `Promise<T>` returns.',
    definition: 'TypeScript validates optional parameters (`?`), default values, typed rest arrays, and `Promise<T>` return types on async functions.',
    explanation: 'Note that optional parameters (`b?: number`) must follow required parameters unless using an options object.',
    syntax: 'async function getApp(id: string): Promise<Application> { ... }',
    codeExample: `function formatPrice(amount: number, currency = "INR", discount = 0): string {
  return \`\${currency} \${amount - discount}\`;
}
console.log(formatPrice(5000));
console.log(formatPrice(5000, "INR", 500));`,
    lineByLine: [{ line: 'currency = "INR"', explain: 'Default value automatically makes the parameter optional and inferred as string.' }],
    expectedOutput: 'INR 5000\nINR 4500',
    realWorld: 'Typed `apiFetch<T>(url: string): Promise<T>` helpers.',
    commonMistakes: ['Writing `(a?: number, b: number)`—required params cannot follow optional params.'],
    bestPractices: ['Annotate async functions with `Promise<ReturnType>`.'],
    practiceQuestions: ['Write `joinTags(sep: string, ...tags: string[]): string`.'],
    interviewQA: [{ q: 'Can a parameter have both `?` and a default value `= 10`?', a: 'No in TypeScript—giving a default value already makes it optional.' }],
    relatedTopics: ['Arrays', 'Strings'],
  }),
  t('typescript', {
    slug: 'arrays',
    title: 'Typed Arrays & ReadonlyArray',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'Type homogeneous arrays (`number[]`, `Array<T>`) and immutable `readonly T[]`.',
    definition: 'TypeScript enforces every element of an array matches its declared element type `T[]` or `readonly T[]`.',
    explanation: '`readonly string[]` forbids `.push()`, `.pop()`, or index reassignment at compile time—great for React props.',
    syntax: 'const topics: readonly string[] = ["Intro", "Types"];',
    codeExample: `const nums: number[] = [3, 1, 4, 1, 5];
const doubled: number[] = nums.map(n => n * 2);
console.log(doubled);`,
    lineByLine: [{ line: 'nums: number[]', explain: 'Ensures only numbers can be pushed into `nums`.' }],
    expectedOutput: '[ 6, 2, 8, 2, 10 ]',
    realWorld: 'Ensuring React table rows (`rows: readonly Row[]`) are never mutated in child components.',
    commonMistakes: ['Expecting `arr[99]` to be typed `T | undefined` without `noUncheckedIndexedAccess` enabled.'],
    bestPractices: ['Use `readonly T[]` on function parameters that should only read an array.'],
    practiceQuestions: ['Define an interface `Course` and a typed `courses: Course[]` array.'],
    interviewQA: [{ q: 'Is there any difference between `string[]` and `Array<string>`?', a: 'They are completely identical in TypeScript; `string[]` is more concise while `readonly string[]` cannot use `Array<T>` without `ReadonlyArray<T>`.' }],
    relatedTopics: ['Strings', 'Lists and Tuples'],
  }),
  t('typescript', {
    slug: 'strings',
    title: 'Strings & Template Literal Types',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'Combine JS strings with TypeScript Template Literal Types like `` `SKC-${number}` ``.',
    definition: 'Beyond `string`, TypeScript supports literal string types and Template Literal Types that enforce string patterns at compile time.',
    explanation: 'You can define route prefixes, CSS units (`` `${number}px` ``), or ID formats right inside the type system!',
    syntax: 'type AppId = `SKC-${number}-${string}`;',
    codeExample: `type Size = \`\${number}px\` | \`\${number}rem\`;
const width: Size = "24px";
console.log("Typed CSS size:", width);`,
    lineByLine: [{ line: '`${number}px`', explain: 'Rejects typos like `"24xp"` at compile time!' }],
    expectedOutput: 'Typed CSS size: 24px',
    realWorld: 'Type-safe Next.js routes, Tailwind class generators, and event names (`on${Capitalize<Event>}`).',
    commonMistakes: ['Forgetting that runtime dynamic strings from APIs still need runtime validation (Zod).'],
    bestPractices: ['Pair compile-time TS types with runtime Zod schemas for external data.'],
    practiceQuestions: ['Create a `HexColor` template type starting with `#`.'],
    interviewQA: [{ q: 'What are TS intrinsic string manipulation types?', a: 'Uppercase<S>, Lowercase<S>, Capitalize<S>, and Uncapitalize<S>.' }],
    relatedTopics: ['Lists and Tuples', 'Dictionaries and Sets'],
  }),
  t('typescript', {
    slug: 'lists-and-tuples',
    title: 'Lists (Array<T>) and Fixed Tuples ([T, U])',
    difficulty: 'Intermediate',
    readTime: '7 min',
    summary: 'Use strongly typed Tuples with labeled elements and optional positions.',
    definition: 'A TypeScript Tuple is a fixed-length array type where each index has its own exact type (`[string, number]`).',
    explanation: 'Tuples guarantee order and length: `const pair: [string, number] = ["DSA", 95]` rejects `["DSA"]` or `[95, "DSA"]` at compile time.',
    syntax: 'type Coordinate = readonly [lat: number, lng: number];',
    codeExample: `type Entry = readonly [subject: string, score: number];
const row: Entry = ["TypeScript", 98];
const [sub, pts] = row;
console.log(\`\${sub}: \${pts}%\`);`,
    lineByLine: [{ line: 'readonly [subject: string, score: number]', explain: 'Named, immutable 2-element tuple.' }],
    expectedOutput: 'TypeScript: 98%',
    realWorld: 'React `useState` returns a tuple `[state, Dispatch<SetStateAction<S>>]`.',
    commonMistakes: ['Calling `.push()` on a mutable tuple—always mark tuples `readonly` to prevent accidental length changes.'],
    bestPractices: ['Use `readonly` on tuple types.'],
    practiceQuestions: ['Define a `[statusCode: number, message: string]` response tuple.'],
    interviewQA: [{ q: 'How does a Tuple differ from an Array in TypeScript?', a: 'An Array has variable length and a uniform element type; a Tuple specifies exact length and per-index types.' }],
    relatedTopics: ['Dictionaries and Sets', 'Object-Oriented Programming'],
  }),
  t('typescript', {
    slug: 'dictionaries-and-sets',
    title: 'Record<K, V>, Map<K, V> and Set<T>',
    difficulty: 'Intermediate',
    readTime: '7 min',
    summary: 'Build type-safe dictionaries with Record<K, V>, Map<K, V>, and Set<T>.',
    definition: '`Record<K, V>` types plain-object dictionaries, while generic `Map<K, V>` and `Set<T>` enforce key/value types on ES6 collections.',
    explanation: 'Use `Record<string, number>` (or `Record<Role, string[]>`) when every key in a union must have an entry.',
    syntax: 'const fees: Record<"DSA" | "Python", number> = { DSA: 6000, Python: 5000 };',
    codeExample: `type Role = "ADMIN" | "STUDENT";
const permissions: Record<Role, string[]> = {
  ADMIN: ["read", "write", "approve"],
  STUDENT: ["read"],
};
const tags = new Set<string>(["TS", "React", "TS"]);
console.log(permissions.STUDENT, [...tags]);`,
    lineByLine: [{ line: 'Record<Role, string[]>', explain: 'Compiler forces every Role in the union to be present in the object.' }],
    expectedOutput: '[ \'read\' ] [ \'TS\', \'React\' ]',
    realWorld: 'Role-based access control maps, i18n translation tables, and difficulty badge color maps.',
    commonMistakes: ['Using `{}` index signatures without checking `undefined` when looking up arbitrary keys.'],
    bestPractices: ['Use `Record<UnionType, ValueType>` so adding a new enum/union member forces you to update every lookup table.'],
    practiceQuestions: ['Create a `Record<"Easy" | "Medium" | "Hard", string>` color map.'],
    interviewQA: [{ q: 'What does `Record<K, V>` compile to at runtime?', a: 'Nothing extra—it is purely a compile-time TypeScript type over a standard JS object.' }],
    relatedTopics: ['Object-Oriented Programming', 'Classes and Objects'],
  }),
  t('typescript', {
    slug: 'object-oriented-programming',
    title: 'Object-Oriented Programming in TypeScript',
    difficulty: 'Intermediate',
    readTime: '7 min',
    summary: 'Combine ES6 OOP with TS access modifiers, interfaces (`implements`), and `abstract` classes.',
    definition: 'TypeScript enhances JS OOP with compile-time `public`, `private`, `protected`, `readonly`, `implements`, and `abstract` keywords.',
    explanation: 'These compile-time tools allow Java/C#-style clean architecture without changing how JS runs in production.',
    syntax: 'class Repo implements IStorage { ... }',
    codeExample: `interface Printable { print(): string; }
class Receipt implements Printable {
  constructor(public readonly id: string) {}
  print() { return \`Receipt #\${this.id}\`; }
}
console.log(new Receipt("SKC-01").print());`,
    lineByLine: [{ line: 'implements Printable', explain: 'Ensures Receipt defines `print(): string`.' }],
    expectedOutput: 'Receipt #SKC-01',
    realWorld: 'NestJS services, TypeORM entities, and pluggable storage adapters.',
    commonMistakes: ['Expecting `private` in TS to be hidden from `JSON.stringify` at runtime—use `#field` for runtime privacy.'],
    bestPractices: ['Use interfaces (`implements`) to decouple services from concrete classes.'],
    practiceQuestions: ['Create an interface `Serializable` and implement it in two classes.'],
    interviewQA: [{ q: 'What is the difference between TS `private` and JS `#private`?', a: 'TS `private` is enforced only at compile time and erased in JS output; `#private` is enforced at runtime by the JS engine.' }],
    relatedTopics: ['Classes and Objects', 'Constructors'],
  }),
  t('typescript', {
    slug: 'classes-and-objects',
    title: 'Classes and Objects with Parameter Properties',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'Declare and initialize fields concisely using constructor parameter properties.',
    definition: 'TypeScript classes enforce property types and support shorthand `constructor(public name: string)` declarations.',
    explanation: 'Adding `public`, `private`, or `readonly` directly in constructor parameters automatically creates and assigns those properties.',
    syntax: 'class Student { constructor(public readonly id: string, public name: string) {} }',
    codeExample: `class Student {
  constructor(public readonly id: string, public name: string) {}
  describe(): string { return \`\${this.id}: \${this.name}\`; }
}
console.log(new Student("SK-10", "Aarav").describe());`,
    lineByLine: [{ line: 'public readonly id: string', explain: 'Auto-declares and assigns `this.id` in one line.' }],
    expectedOutput: 'SK-10: Aarav',
    realWorld: 'Dependency injection in Angular and NestJS.',
    commonMistakes: ['Writing duplicate `id: string;` field declarations when already using parameter properties.'],
    bestPractices: ['Use parameter properties to eliminate boilerplate `this.x = x` assignments.'],
    practiceQuestions: ['Build a `Topic` class using parameter properties for `slug`, `title`, and `minutes`.'],
    interviewQA: [{ q: 'How do parameter properties work in TypeScript?', a: 'Prefixing a constructor parameter with public/private/protected/readonly tells tsc to declare the property and assign it automatically.' }],
    relatedTopics: ['Constructors', 'Inheritance'],
  }),
  t('typescript', {
    slug: 'constructors',
    title: 'Constructors & Constructor Overloading',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'Initialize typed classes cleanly with defaults or overload signatures.',
    definition: 'TS constructors enforce typed initialization parameters and support compile-time overload signatures above a single implementation.',
    explanation: 'All non-optional class fields must be initialized in the constructor when `strictPropertyInitialization` is enabled.',
    syntax: 'constructor(name: string); constructor(opts: Options); constructor(arg: string | Options) {}',
    codeExample: `class Batch {
  title: string;
  size: number;
  constructor(title: string, size = 30) {
    this.title = title;
    this.size = size;
  }
}
console.log(new Batch("Evening DSA"));`,
    lineByLine: [{ line: 'size = 30', explain: 'Provides typed default capacity.' }],
    expectedOutput: 'Batch { title: \'Evening DSA\', size: 30 }',
    realWorld: 'Config builders and service clients.',
    commonMistakes: ['Disabling strictPropertyInitialization instead of initializing fields properly.'],
    bestPractices: ['Prefer factory static methods like `Batch.fromJSON(raw)` over complex overloaded constructors.'],
    practiceQuestions: ['Add a static `fromString()` factory constructor to `Batch`.'],
    interviewQA: [{ q: 'What is `strictPropertyInitialization`?', a: 'A strict TS flag ensuring every non-nullable class property is initialized either inline or in the constructor.' }],
    relatedTopics: ['Inheritance', 'Polymorphism'],
  }),
  t('typescript', {
    slug: 'inheritance',
    title: 'Inheritance (extends, override & super)',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'Use `extends` and TS `override` keyword for safe subclassing.',
    definition: 'TypeScript supports single class inheritance via `extends` plus the `override` keyword checking that a parent method truly exists.',
    explanation: 'Marking overridden methods with `override` catches bugs if the parent method is renamed or deleted later.',
    syntax: 'override describe(): string { return super.describe(); }',
    codeExample: `class Person {
  constructor(public name: string) {}
  greet(): string { return \`Hi, \${this.name}\`; }
}
class Mentor extends Person {
  override greet(): string { return \`\${super.greet()} (SK Mentor)\`; }
}
console.log(new Mentor("SK Sir").greet());`,
    lineByLine: [{ line: 'override greet()', explain: 'Compiler verifies `greet` exists on `Person`.' }],
    expectedOutput: 'Hi, SK Sir (SK Mentor)',
    realWorld: 'Extending base Error or Controller classes safely.',
    commonMistakes: ['Accidentally misspelling an overridden method name without `override` enabled.'],
    bestPractices: ['Enable `noImplicitOverride` in `tsconfig.json`.'],
    practiceQuestions: ['Create `BaseService` and `AdmissionService extends BaseService`.'],
    interviewQA: [{ q: 'Why does TypeScript provide the `override` keyword?', a: 'It guarantees at compile time that the method actually overrides a method in the parent class.' }],
    relatedTopics: ['Polymorphism', 'Encapsulation'],
  }),
  t('typescript', {
    slug: 'polymorphism',
    title: 'Polymorphism & Interfaces',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'Write polymorphic functions accepting interfaces or generic constraints.',
    definition: 'Polymorphism in TypeScript lets functions work over any object satisfying an interface contract or generic constraint.',
    explanation: 'Instead of depending on concrete classes, accept an interface like `PaymentMethod` so testing with mock providers becomes trivial.',
    syntax: 'function processPayment(p: PaymentMethod, amt: number) { return p.pay(amt); }',
    codeExample: `interface Notifier { send(msg: string): string; }
class WhatsAppNotifier implements Notifier {
  send(msg: string) { return \`WhatsApp: \${msg}\`; }
}
class EmailNotifier implements Notifier {
  send(msg: string) { return \`Email: \${msg}\`; }
}
const channels: Notifier[] = [new WhatsAppNotifier(), new EmailNotifier()];
console.log(channels.map(c => c.send("Admission Received")));`,
    lineByLine: [{ line: 'channels: Notifier[]', explain: 'Any class implementing Notifier fits safely into this array.' }],
    expectedOutput: '[ \'WhatsApp: Admission Received\', \'Email: Admission Received\' ]',
    realWorld: 'Notification dispatchers, file storage adapters (S3 vs Local), and auth providers.',
    commonMistakes: ['Coupling business logic directly to concrete classes instead of interfaces.'],
    bestPractices: ['Program to interfaces, not concrete implementations.'],
    practiceQuestions: ['Add an `SMSNotifier` implementing `Notifier` without changing the loop.'],
    interviewQA: [{ q: 'Can a TypeScript class implement multiple interfaces?', a: 'Yes: `class MyClass implements InterfaceA, InterfaceB {}`.' }],
    relatedTopics: ['Encapsulation', 'Abstraction'],
  }),
  t('typescript', {
    slug: 'encapsulation',
    title: 'Encapsulation (public, private, protected)',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'Control member visibility across classes, subclasses, and callers.',
    definition: 'TypeScript provides `public` (anywhere), `protected` (class + subclasses), and `private` (class only) modifiers.',
    explanation: 'Use `protected` for helpers meant only for subclasses and `private` (or `#`) for internal invariants.',
    syntax: 'protected logInternal(msg: string) {}',
    codeExample: `class Counter {
  private count = 0;
  inc() { this.count++; }
  get value() { return this.count; }
}
const c = new Counter();
c.inc();
console.log("Count:", c.value);`,
    lineByLine: [{ line: 'private count = 0;', explain: 'Prevents `c.count = -5` outside Counter.' }],
    expectedOutput: 'Count: 1',
    realWorld: 'State stores and domain aggregates.',
    commonMistakes: ['Accessing `private` fields using bracket notation `c["count"]`—avoid bypassing encapsulation.'],
    bestPractices: ['Expose read-only getters rather than mutable public fields.'],
    practiceQuestions: ['Add a `protected` helper method accessible from a child class.'],
    interviewQA: [{ q: 'What is the difference between `private` and `protected`?', a: '`private` is accessible only within the declaring class; `protected` is also accessible in subclasses.' }],
    relatedTopics: ['Abstraction', 'Exception Handling'],
  }),
  t('typescript', {
    slug: 'abstraction',
    title: 'Abstraction (abstract classes & interfaces)',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'Define abstract base contracts and partial shared implementations.',
    definition: 'An `abstract class` cannot be instantiated directly and may mix implemented methods with `abstract` method signatures subclasses must implement.',
    explanation: 'Use `interface` when defining pure shape contracts and `abstract class` when sharing reusable base logic across subclasses.',
    syntax: 'abstract class Exporter { abstract export(): void; }',
    codeExample: `abstract class Report {
  abstract render(): string;
  print() { console.log("=== REPORT ===\\n" + this.render()); }
}
class PDFReport extends Report {
  render() { return "SK Classes Admission Receipt"; }
}
new PDFReport().print();`,
    lineByLine: [{ line: 'abstract render(): string;', explain: 'Forces subclasses to provide render().' }],
    expectedOutput: '=== REPORT ===\nSK Classes Admission Receipt',
    realWorld: 'Template Method pattern in report generators and data exporters.',
    commonMistakes: ['Forgetting to implement an `abstract` member in a concrete subclass.'],
    bestPractices: ['Prefer `interface` for lightweight contracts and `abstract class` when sharing template code.'],
    practiceQuestions: ['Create `CSVReport extends Report` and call `.print()`.'],
    interviewQA: [{ q: 'When would you use an abstract class vs an interface in TypeScript?', a: 'Interfaces have zero runtime footprint and support multiple implementation; abstract classes exist at runtime and can contain shared implementation logic.' }],
    relatedTopics: ['Exception Handling', 'File Handling'],
  }),
  t('typescript', {
    slug: 'exception-handling',
    title: 'Exception Handling in TypeScript',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'Safely narrow `catch (err: unknown)` errors and model typed Result objects.',
    definition: 'Because anything can be thrown in JS, TypeScript strict mode types `catch (err)` as `unknown` so you safely narrow before reading `.message`.',
    explanation: 'You can also model expected domain failures with discriminated Result types `{ ok: true; data: T } | { ok: false; error: string }`.',
    syntax: 'catch (err: unknown) { const msg = err instanceof Error ? err.message : "Error"; }',
    codeExample: `type Result<T> = { ok: true; data: T } | { ok: false; error: string };
function parseAge(s: string): Result<number> {
  const n = Number(s);
  return Number.isInteger(n) && n > 0
    ? { ok: true, data: n }
    : { ok: false, error: "Invalid age" };
}
console.log(parseAge("20"), parseAge("abc"));`,
    lineByLine: [{ line: 'type Result<T>', explain: 'Forces callers to check `res.ok` before accessing `res.data`.' }],
    expectedOutput: '{ ok: true, data: 20 } { ok: false, error: \'Invalid age\' }',
    realWorld: 'Zod `.safeParse()` uses this exact `{ success: true, data } | { success: false, error }` pattern!',
    commonMistakes: ['Reading `err.message` directly inside `catch (err)` without checking `err instanceof Error`.'],
    bestPractices: ['Use Result unions for expected validation failures and `try/catch` for unexpected runtime exceptions.'],
    practiceQuestions: ['Write a `getErrorMessage(err: unknown): string` utility.'],
    interviewQA: [{ q: 'Why does TypeScript default `catch (err)` to `unknown` instead of `Error`?', a: 'Because JavaScript allows throwing any value (`throw "oops"`, `throw 404`), not just Error objects.' }],
    relatedTopics: ['File Handling', 'Modules and Packages'],
  }),
  t('typescript', {
    slug: 'file-handling',
    title: 'File Handling in TypeScript (@types/node)',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'Read and parse typed JSON files cleanly using Node fs/promises + @types/node.',
    definition: 'With `@types/node` installed, Node’s `fs/promises` APIs return strongly typed `Promise<string>` and `Promise<Buffer>`.',
    explanation: 'Combine `fs.readFile` with generic parsing or Zod validation so file contents are type-checked right after loading.',
    syntax: 'import { readFile } from "node:fs/promises";',
    codeExample: `interface Config { port: number; app: string; }
const raw = '{"port":4008,"app":"admission-service"}';
const cfg = JSON.parse(raw) as Config;
console.log(\`\${cfg.app} on \${cfg.port}\`);`,
    lineByLine: [{ line: 'JSON.parse(raw) as Config', explain: 'Associates parsed JSON structure with the Config interface.' }],
    expectedOutput: 'admission-service on 4008',
    realWorld: 'Typed config loaders and seed scripts.',
    commonMistakes: ['Trusting `as Config` without validating untrusted external files at runtime.'],
    bestPractices: ['Validate parsed JSON with Zod when reading user-editable files.'],
    practiceQuestions: ['Write a typed helper `loadJson<T>(raw: string): T`.'],
    interviewQA: [{ q: 'What package provides TypeScript types for Node built-in modules like fs and path?', a: '`@types/node`.' }],
    relatedTopics: ['Modules and Packages', 'Libraries and Frameworks'],
  }),
  t('typescript', {
    slug: 'modules-and-packages',
    title: 'Modules & Type-Only Imports (import type)',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'Separate runtime imports from compile-time `import type` across TypeScript modules.',
    definition: 'TypeScript supports ES Module `import`/`export` plus `import type` so type-only imports disappear completely in emitted JS.',
    explanation: 'Using `import type { AuthUser }` prevents circular runtime dependencies and keeps client bundles slim.',
    syntax: 'import type { AdmissionFormData } from "@/hooks/useAdmissionStore";',
    codeExample: `// export type User = { id: string; name: string };
// import type { User } from "./types";
const u = { id: "1", name: "SK" };
console.log(u);`,
    lineByLine: [{ line: 'import type', explain: 'Guaranteed zero runtime JS import emitted.' }],
    expectedOutput: '{ id: \'1\', name: \'SK\' }',
    realWorld: 'SK KeyCode imports `AdmissionPDFData` and `AuthUser` cleanly across components and hooks.',
    commonMistakes: ['Importing a server-only runtime module when only its TypeScript interface was needed.'],
    bestPractices: ['Always use `import type` when importing only interfaces or type aliases.'],
    practiceQuestions: ['Create `types.ts` exporting 2 interfaces and import them with `import type`.'],
    interviewQA: [{ q: 'Why use `import type`?', a: 'It guarantees the import is erased during compilation, preventing accidental bundling of server modules or circular runtime imports.' }],
    relatedTopics: ['Libraries and Frameworks', 'Advanced Concepts'],
  }),
  t('typescript', {
    slug: 'libraries-and-frameworks',
    title: 'TypeScript Libraries & Frameworks (Zod, Prisma, Next.js)',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'Leverage schema-first TypeScript libraries like Zod, Prisma, and React Hook Form.',
    definition: 'Modern TS libraries infer compile-time types directly from schemas (`z.infer<typeof schema>`) so runtime checks and types never drift.',
    explanation: 'Instead of maintaining separate validation rules and TypeScript interfaces, `z.infer` derives your TS type from your Zod schema automatically!',
    syntax: 'type FormValues = z.infer<typeof admissionSchema>;',
    codeExample: `// Concept: Schema-driven Type Inference (Zod pattern)
type Admission = { fullName: string; course: string };
const sample: Admission = { fullName: "Riya", course: "DSA" };
console.log(sample);`,
    lineByLine: [{ line: 'Admission', explain: 'Single source of truth shared between form validation and API payloads.' }],
    expectedOutput: '{ fullName: \'Riya\', course: \'DSA\' }',
    realWorld: 'SK KeyCode’s `/admission` page uses `z.infer<typeof fullSchema>` with `@hookform/resolvers/zod`.',
    commonMistakes: ['Duplicating validation types manually instead of deriving via `z.infer`.'],
    bestPractices: ['Use `z.infer` and Prisma generated types as your single source of truth.'],
    practiceQuestions: ['Explain how `z.infer<typeof schema>` eliminates type-validation drift.'],
    interviewQA: [{ q: 'What makes Zod special for TypeScript developers?', a: 'Zod validates data at runtime while automatically inferring the exact TypeScript static type via `z.infer<>`.' }],
    relatedTopics: ['Advanced Concepts', 'Real-World Applications'],
  }),
  t('typescript', {
    slug: 'advanced-concepts',
    title: 'Advanced Concepts (Generics & Utility Types)',
    difficulty: 'Advanced',
    readTime: '9 min',
    summary: 'Master Generics <T>, Partial<T>, Pick<T, K>, Omit<T, K>, and ReturnType.',
    definition: 'Generics parameterize types across functions, interfaces, and classes; Utility Types transform existing types declaratively.',
    explanation: 'Built-in utilities like `Partial<User>` (for PATCH updates), `Pick<User, "id" | "name">`, and `Omit<User, "passwordHash">` eliminate repetitive type definitions.',
    syntax: 'type PublicUser = Omit<User, "passwordHash">;',
    codeExample: `interface User { id: string; name: string; passwordHash: string; }
type PublicUser = Omit<User, "passwordHash">;
function wrap<T>(data: T): { ok: true; data: T } {
  return { ok: true, data };
}
const u: PublicUser = { id: "1", name: "Aarav" };
console.log(wrap(u));`,
    lineByLine: [
      { line: 'Omit<User, "passwordHash">', explain: 'Derives a safe public DTO without passwordHash.' },
      { line: 'wrap<T>(data: T)', explain: 'Preserves the exact type `T` inside the wrapper.' },
    ],
    expectedOutput: '{ ok: true, data: { id: \'1\', name: \'Aarav\' } }',
    realWorld: 'Typed `apiFetch<T>()` and DTO transformations across frontend and backend.',
    commonMistakes: ['Using `any` in generic helpers instead of `<T>`.'],
    bestPractices: ['Derive update/preview DTOs using `Partial`, `Pick`, and `Omit` instead of copy-pasting interfaces.'],
    practiceQuestions: ['Use `Pick` to create a `TopicSummary` type from a full `Topic` interface.'],
    interviewQA: [{ q: 'What is the difference between Pick<T, K> and Omit<T, K>?', a: 'Pick selects only the listed keys K from T; Omit removes keys K and keeps all remaining keys.' }],
    relatedTopics: ['Real-World Applications', 'Best Practices'],
  }),
  t('typescript', {
    slug: 'real-world-applications',
    title: 'Real-World Applications of TypeScript',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'Enterprise React/Next.js frontends, typed REST/tRPC APIs, and cross-team SDKs.',
    definition: 'TypeScript is the industry standard for production full-stack web apps, design systems, and developer SDKs.',
    explanation: 'Large teams rely on TS so changing an API response property immediately highlights every affected UI component across hundreds of files.',
    syntax: 'export async function apiFetch<T>(url: string): Promise<T>',
    codeExample: `interface ApiOk<T> { status: number; payload: T; }
const res: ApiOk<{ applicationId: string }> = {
  status: 201,
  payload: { applicationId: "SKC-2026-00001" },
};
console.log(res.payload.applicationId);`,
    lineByLine: [{ line: 'ApiOk<{ applicationId: string }>', explain: 'Typed API envelope catching payload typos instantly.' }],
    expectedOutput: 'SKC-2026-00001',
    realWorld: 'Stripe, Vercel, Airbnb, and SK KeyCode ship production frontends in TypeScript.',
    commonMistakes: ['Disabling TypeScript checks during builds with `ignoreBuildErrors: true`.'],
    bestPractices: ['Treat TS build errors as blockers in CI/CD.'],
    practiceQuestions: ['Type an `ApiResponse<T>` covering both `{ ok: true; data: T }` and `{ ok: false; error: string }`.'],
    interviewQA: [{ q: 'Why do large teams adopt TypeScript over plain JavaScript?', a: 'Compile-time bug detection, self-documenting API contracts, safe refactoring, and superior IDE IntelliSense.' }],
    relatedTopics: ['Best Practices', 'Interview Questions'],
  }),
  t('typescript', {
    slug: 'best-practices',
    title: 'TypeScript Best Practices',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'Enable strict mode, ban `any`, narrow `unknown`, and derive types from schemas.',
    definition: 'Idiomatic TypeScript balances maximum safety with minimal redundant annotations through smart type inference.',
    explanation: 'Avoid `any` and unsafe `as` casts; prefer type guards, `satisfies`, `unknown`, and utility types.',
    syntax: 'const routes = { home: "/", notes: "/notes" } satisfies Record<string, string>;',
    codeExample: `const routes = { home: "/", notes: "/notes" } as const;
console.log(routes.notes);`,
    lineByLine: [{ line: 'as const', explain: 'Locks exact string literals instead of widening to `string`.' }],
    expectedOutput: '/notes',
    realWorld: 'Clean Next.js route configs and theme color maps.',
    commonMistakes: ['Writing `const x = data as MyType` without validating `data`.'],
    bestPractices: ['Replace `any` with `unknown` + type guards or generics `<T>`.'],
    practiceQuestions: ['Refactor a function using `any` to use `<T>` generics safely.'],
    interviewQA: [{ q: 'What does the `satisfies` operator do (TS 4.9+)?', a: 'It checks that a value matches a target type while preserving the narrower inferred literal types of its properties.' }],
    relatedTopics: ['Interview Questions', 'Practical Projects'],
  }),
  t('typescript', {
    slug: 'interview-questions',
    title: 'TypeScript Interview Questions & Answers',
    difficulty: 'Intermediate',
    readTime: '8 min',
    summary: 'Top TS interview topics: Generics, Conditional Types, Mapped Types, and Variance.',
    definition: 'TypeScript interviews assess practical type modeling, narrowing, generics, and utility type mastery.',
    explanation: 'Expect questions comparing `interface` vs `type`, `any` vs `unknown` vs `never`, and writing generic wrappers.',
    syntax: 'type MyReadonly<T> = { readonly [P in keyof T]: T[P] };',
    codeExample: `type Nullable<T> = { [K in keyof T]: T[K] | null };
type Student = { name: string; age: number };
const draft: Nullable<Student> = { name: "Riya", age: null };
console.log(draft);`,
    lineByLine: [{ line: '[K in keyof T]', explain: 'Mapped type iterating over every key K of T.' }],
    expectedOutput: '{ name: \'Riya\', age: null }',
    realWorld: 'Form draft states where optional fields may initially be `null`.',
    commonMistakes: ['Confusing mapped types (`[K in keyof T]`) with runtime loops.'],
    bestPractices: ['Practice writing `Partial`, `Pick`, and `Readonly` from scratch as mapped types.'],
    practiceQuestions: ['Implement `MyPick<T, K extends keyof T>` using a mapped type.'],
    interviewQA: [
      { q: 'Explain `unknown` vs `any` vs `never`.', a: '`any` bypasses type checks; `unknown` is the type-safe top type requiring narrowing; `never` is the bottom type representing impossible values.' },
      { q: 'How do conditional types work?', a: '`T extends U ? X : Y` selects type X if T is assignable to U, otherwise Y.' },
    ],
    relatedTopics: ['Practical Projects', 'React.js Introduction'],
  }),
  t('typescript', {
    slug: 'practical-projects',
    title: 'TypeScript Practical Projects',
    difficulty: 'Intermediate',
    readTime: '8 min',
    summary: 'Build a Type-Safe Event Bus, Generic State Store, and Admission Form Validator.',
    definition: 'Practical TypeScript projects demonstrate end-to-end type safety across events, state, and APIs.',
    explanation: 'Build a typed Event Emitter mapping event names to exact payload types using generics.',
    syntax: 'emit<K extends keyof Events>(event: K, payload: Events[K])',
    codeExample: `type Events = { login: { userId: string }; xpEarned: { xp: number } };
function logEvent<K extends keyof Events>(name: K, payload: Events[K]) {
  console.log(\`[\${name}]\`, payload);
}
logEvent("xpEarned", { xp: 25 });`,
    lineByLine: [{ line: 'K extends keyof Events', explain: 'Links each event name strictly to its matching payload object.' }],
    expectedOutput: '[xpEarned] { xp: 25 }',
    realWorld: 'Analytics SDKs and micro-frontend event buses.',
    commonMistakes: ['Typing event payloads as `any`, losing autocomplete on event names.'],
    bestPractices: ['Map event names to payload types in one central `Events` interface.'],
    practiceQuestions: ['Build a typed `LocalCache<T>` class with `set(key, val, ttl)` and `get(key): T | null`.'],
    interviewQA: [{ q: 'How do generics prevent mismatched event names and payloads?', a: 'Constraining `K extends keyof Events` ties the second argument `Events[K]` directly to the first argument `K`.' }],
    relatedTopics: ['React.js Introduction'],
  }),
];

module.exports = { javascriptTopics, tsTopics };
