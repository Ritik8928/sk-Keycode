const { makeTopic } = require('./builder');

function t(lang, cfg) {
  return makeTopic({ lang, ...cfg });
}

const dsaTopics = [
  t('javascript', {
    slug: 'introduction',
    title: 'Introduction to Data Structures & Algorithms',
    difficulty: 'Beginner',
    readTime: '7 min',
    summary: 'Understand why DSA is the core of fast software and technical interviews.',
    definition: 'A Data Structure organizes data in memory for efficient access/modification; an Algorithm is a finite step-by-step procedure solving a problem.',
    explanation: 'Picking the right data structure turns a 10-second `O(n²)` bottleneck into a 1-millisecond `O(n)` or `O(log n)` operation. Every search engine, social network, GPS map, and compiler runs on DSA.',
    syntax: '// Data Structure + Algorithm = Fast, Scalable Software',
    codeExample: `// O(n) linear scan vs O(1) Set lookup
const arr = [10, 20, 30, 40, 50];
const set = new Set(arr);
console.log("Has 40:", set.has(40));`,
    lineByLine: [{ line: 'set.has(40)', explain: 'Hash-based lookup runs in O(1) average time.' }],
    expectedOutput: 'Has 40: true',
    realWorld: 'Autocomplete (Tries), Google Maps shortest path (Dijkstra/A*), Database indexes (B-Trees).',
    commonMistakes: ['Memorizing code solutions instead of understanding underlying patterns and invariants.'],
    bestPractices: ['Always analyze input constraints (e.g. `N <= 10^5` rules out `O(N²)`) before coding.'],
    practiceQuestions: ['Classify Arrays, Linked Lists, Trees, and Graphs into Linear vs Non-Linear structures.'],
    interviewQA: [{ q: 'What is the difference between a Data Structure and an Abstract Data Type (ADT)?', a: 'An ADT specifies logical operations/behavior (e.g., Stack: push/pop/peek), while a Data Structure is the concrete memory implementation (Array or Linked List).' }],
    relatedTopics: ['History and Complexity (Big-O)', 'Arrays & Two Pointers'],
  }),
  t('javascript', {
    slug: 'complexity-big-o',
    title: 'Time & Space Complexity (Big-O Notation)',
    difficulty: 'Beginner',
    readTime: '8 min',
    summary: 'Measure algorithm scaling across O(1), O(log n), O(n), O(n log n), and O(2^n).',
    definition: 'Big-O notation expresses the upper bound of how runtime or extra memory grows relative to input size `n` as `n -> ∞`.',
    explanation: 'Drop constants and lower-order terms: `3n² + 5n + 20` simplifies to `O(n²)`. Remember for `n = 10^5`, `O(n log n)` (~1.7M ops) passes easily in 1 second while `O(n²)` (`10^10` ops) times out!',
    syntax: 'O(1) < O(log n) < O(n) < O(n log n) < O(n^2) < O(2^n)',
    codeExample: `function binarySearch(nums, target) {
  let l = 0, r = nums.length - 1;
  while (l <= r) {
    const mid = (l + r) >> 1;
    if (nums[mid] === target) return mid;
    if (nums[mid] < target) l = mid + 1;
    else r = mid - 1;
  }
  return -1;
}
console.log("Index:", binarySearch([2, 5, 9, 14, 21], 14));`,
    lineByLine: [{ line: 'l = mid + 1 / r = mid - 1', explain: 'Halves search space every step -> O(log n) time, O(1) space.' }],
    expectedOutput: 'Index: 3',
    realWorld: 'Searching 1 billion sorted records in ~30 comparisons with Binary Search.',
    commonMistakes: ['Assuming nested loops are always `O(n²)`—a sliding window with two pointers advancing `<= n` times total is `O(n)`!'],
    bestPractices: ['State BOTH Time Complexity and Auxiliary Space Complexity after solving every problem.'],
    practiceQuestions: ['Determine time & space complexity of recursive Fibonacci without vs with memoization.'],
    interviewQA: [{ q: 'Why does Binary Search require O(log n) steps?', a: 'Each comparison eliminates half of the remaining candidates, so `n / 2^k = 1` gives `k = log₂(n)`.' }],
    relatedTopics: ['Arrays, Two Pointers & Sliding Window', 'Linked Lists'],
  }),
  t('javascript', {
    slug: 'arrays-two-pointers-sliding-window',
    title: 'Arrays, Prefix Sums, Two Pointers & Sliding Window',
    difficulty: 'Intermediate',
    readTime: '9 min',
    summary: 'Turn O(n²) brute-force subarray scans into O(n) single-pass linear solutions.',
    definition: 'Two Pointers tracks two indices converging or moving in tandem; Sliding Window maintains a valid dynamic subarray `[l..r]`; Prefix Sums answer range sums in O(1).',
    explanation: 'Whenever a problem asks for "longest/shortest subarray with condition X" on positive numbers or characters, think Sliding Window!',
    syntax: 'while (windowInvalid) { remove(arr[l]); l++; }',
    codeExample: `function maxSubarraySumK(arr, k) {
  let sum = 0, best = -Infinity;
  for (let i = 0; i < arr.length; i++) {
    sum += arr[i];
    if (i >= k) sum -= arr[i - k];
    if (i >= k - 1) best = Math.max(best, sum);
  }
  return best;
}
console.log("Max window sum:", maxSubarraySumK([2, 1, 5, 1, 3, 2], 3));`,
    lineByLine: [{ line: 'sum += arr[i]; if (i >= k) sum -= arr[i - k];', explain: 'Slides window in O(1) per step instead of re-summing k items.' }],
    expectedOutput: 'Max window sum: 9',
    realWorld: 'Rate limiters ("max 100 requests in any 60s window") and moving stock averages.',
    commonMistakes: ['Resetting the window back to `l + 1` instead of shrinking `l++` cleanly.'],
    bestPractices: ['Practice Two Sum (sorted two-pointer & unsorted HashMap), Container With Most Water, and Longest Substring Without Repeating Characters.'],
    practiceQuestions: ['Solve Two Sum in `/practice` using a HashMap in O(n).'],
    interviewQA: [{ q: 'When does Sliding Window NOT work directly for subarray sum = K?', a: 'When the array contains negative numbers (shrinking the window might increase the sum!); use Prefix Sum + HashMap instead.' }],
    relatedTopics: ['Linked Lists', 'Stacks & Queues'],
  }),
  t('javascript', {
    slug: 'linked-lists',
    title: 'Linked Lists (Singly, Doubly & Floyd’s Cycle)',
    difficulty: 'Intermediate',
    readTime: '9 min',
    summary: 'Master pointer reversal, dummy head nodes, and fast/slow middle & cycle detection.',
    definition: 'A Linked List stores nodes in non-contiguous memory where each node holds a value and a `next` (and optionally `prev`) pointer.',
    explanation: 'Using a `dummy` sentinel node eliminates edge-case checks when inserting or deleting the head node. Fast/slow pointers (`slow += 1, fast += 2`) find the middle or detect cycles in O(1) space.',
    syntax: 'let prev = null, curr = head; while (curr) { const nxt = curr.next; curr.next = prev; prev = curr; curr = nxt; }',
    codeExample: `class Node { constructor(v, next = null) { this.v = v; this.next = next; } }
let head = new Node(1, new Node(2, new Node(3)));
let prev = null, curr = head;
while (curr) { const nxt = curr.next; curr.next = prev; prev = curr; curr = nxt; }
const out = []; while (prev) { out.push(prev.v); prev = prev.next; }
console.log("Reversed:", out.join(" -> "));`,
    lineByLine: [{ line: 'curr.next = prev', explain: 'Reverses pointer direction in-place in O(n) time and O(1) space.' }],
    expectedOutput: 'Reversed: 3 -> 2 -> 1',
    realWorld: 'LRU Cache (Doubly Linked List + HashMap), browser history, and OS free-block lists.',
    commonMistakes: ['Overwriting `curr.next = prev` before saving `const nxt = curr.next`—loses the rest of the list!'],
    bestPractices: ['Always draw 3 nodes (`prev`, `curr`, `next`) on paper when tracing pointer updates.'],
    practiceQuestions: ['Detect if a linked list has a cycle in O(1) extra space using Floyd’s Tortoise & Hare.'],
    interviewQA: [{ q: 'How does LRU Cache achieve O(1) get and put?', a: 'By combining a HashMap (O(1) key lookup to node reference) with a Doubly Linked List (O(1) move-to-front and tail eviction).' }],
    relatedTopics: ['Stacks & Queues', 'Trees & Binary Search Trees'],
  }),
  t('javascript', {
    slug: 'stacks-and-queues',
    title: 'Stacks, Monotonic Stacks, Queues & Deques',
    difficulty: 'Intermediate',
    readTime: '8 min',
    summary: 'Use LIFO Stacks for parentheses/Next Greater Element and FIFO Queues for BFS.',
    definition: 'A Stack is LIFO (Last-In First-Out); a Queue is FIFO (First-In First-Out); a Deque allows O(1) push/pop at both ends.',
    explanation: 'Monotonic stacks solve "Next Greater Element", "Daily Temperatures", and "Largest Rectangle in Histogram" in O(n) linear time.',
    syntax: 'while (st.length && nums[st[st.length-1]] < nums[i]) res[st.pop()] = nums[i];',
    codeExample: `function isValid(s) {
  const st = [], map = { ")": "(", "}": "{", "]": "[" };
  for (const ch of s) {
    if (!map[ch]) st.push(ch);
    else if (st.pop() !== map[ch]) return false;
  }
  return st.length === 0;
}
console.log("Valid ({[]}):", isValid("({[]})"), "| Valid (]:", isValid("(]"));`,
    lineByLine: [{ line: 'st.pop() !== map[ch]', explain: 'Ensures the most recent opening bracket matches the closing one.' }],
    expectedOutput: 'Valid ({[]}): true | Valid (]: false',
    realWorld: 'Undo/Redo stacks, function call stack, printer/task queues, and BFS level traversal.',
    commonMistakes: ['Forgetting `return st.length === 0` at the end—`"((("` would wrongly pass!'],
    bestPractices: ['Use an index pointer (`head++`) or ring buffer for large queues in JS instead of `arr.shift()` (`O(n)`).'],
    practiceQuestions: ['Solve Valid Parentheses and Next Greater Element in `/practice`.'],
    interviewQA: [{ q: 'How do you implement a Queue using two Stacks?', a: 'Push into `inStack`; on `dequeue()`, if `outStack` is empty, pop all items from `inStack` into `outStack` and pop—giving O(1) amortized time!' }],
    relatedTopics: ['Trees & BSTs', 'Heaps & Priority Queues'],
  }),
  t('javascript', {
    slug: 'trees-and-bst',
    title: 'Binary Trees, BSTs & Traversals (DFS / BFS)',
    difficulty: 'Intermediate',
    readTime: '9 min',
    summary: 'Traverse trees with Preorder/Inorder/Postorder DFS and Level-Order BFS.',
    definition: 'A Binary Tree has nodes with at most two children (`left`, `right`); a Binary Search Tree (BST) satisfies `left < root < right` at every node.',
    explanation: 'Inorder DFS (`left -> root -> right`) on any BST visits all values in **sorted ascending order**!',
    syntax: 'function inorder(n) { if (!n) return; inorder(n.l); visit(n.v); inorder(n.r); }',
    codeExample: `const bst = { v: 10, l: { v: 5, l: null, r: null }, r: { v: 15, l: null, r: null } };
function inorder(n, res = []) {
  if (!n) return res;
  inorder(n.l, res); res.push(n.v); inorder(n.r, res);
  return res;
}
console.log("BST Sorted:", inorder(bst));`,
    lineByLine: [{ line: 'inorder(n.l); res.push(n.v); inorder(n.r);', explain: 'Visits left subtree, root, then right subtree.' }],
    expectedOutput: 'BST Sorted: [ 5, 10, 15 ]',
    realWorld: 'HTML DOM tree, JSON ASTs, file directories, and B-Tree database indexes.',
    commonMistakes: ['Checking only immediate `root.left < root < root.right` when validating a BST—you must pass `(min, max)` bounds down the whole subtree!'],
    bestPractices: ['Think recursively: define what a function returns for a subtree and trust the base case `if (!node) return ...`.'],
    practiceQuestions: ['Compute the maximum depth (height) of a binary tree recursively.'],
    interviewQA: [{ q: 'Which traversal prints a BST in sorted order?', a: 'Inorder traversal (Left -> Root -> Right).' }],
    relatedTopics: ['Heaps & Graphs', 'Dynamic Programming & Backtracking'],
  }),
  t('javascript', {
    slug: 'heaps-and-graphs',
    title: 'Heaps, Priority Queues & Graph Algorithms (BFS/DFS/Dijkstra)',
    difficulty: 'Advanced',
    readTime: '10 min',
    summary: 'Solve Top-K problems with Heaps and shortest-path/connectivity problems with BFS, DFS, and Dijkstra.',
    definition: 'A Heap is a complete binary tree keeping the min/max at the root in `O(log n)` per insert/pop; a Graph models vertices `V` and edges `E` via adjacency lists.',
    explanation: 'Use BFS (Queue) for shortest paths in unweighted graphs, DFS (Recursion/Stack) for connected components & topological sort, and Dijkstra (Min-Heap) for non-negative weighted shortest paths.',
    syntax: 'const adj = { A: ["B", "C"], B: ["D"], C: ["D"], D: [] };',
    codeExample: `const adj = { A: ["B", "C"], B: ["D"], C: ["D"], D: [] };
const vis = new Set(["A"]), q = ["A"], order = [];
while (q.length) {
  const u = q.shift();
  order.push(u);
  for (const v of adj[u]) if (!vis.has(v)) { vis.add(v); q.push(v); }
}
console.log("BFS:", order.join(" -> "));`,
    lineByLine: [{ line: 'if (!vis.has(v)) { vis.add(v); ... }', explain: 'Mark visited WHEN ENQUEUING to prevent duplicate pushes!' }],
    expectedOutput: 'BFS: A -> B -> C -> D',
    realWorld: 'Google Maps routing, LinkedIn connections ("2nd degree"), and task schedulers.',
    commonMistakes: ['Marking graph nodes visited on `pop()` instead of on `push()`, causing exponential duplicate visits in grids!'],
    bestPractices: ['Always mark `visited` immediately when pushing onto the BFS queue.'],
    practiceQuestions: ['Count the number of connected islands in a 2D binary grid using DFS or BFS.'],
    interviewQA: [{ q: 'When does Dijkstra’s algorithm fail?', a: 'When edges have negative weights (use Bellman-Ford instead).' }],
    relatedTopics: ['Sorting, Greedy & Dynamic Programming', 'Real-World Applications'],
  }),
  t('javascript', {
    slug: 'sorting-greedy-dp',
    title: 'Sorting, Greedy, Backtracking & Dynamic Programming',
    difficulty: 'Advanced',
    readTime: '11 min',
    summary: 'Master Merge/Quick Sort, Interval Greedy, Backtracking subsets, and 1D/2D DP.',
    definition: 'Greedy chooses locally optimal steps; Backtracking explores & undoes candidate paths; Dynamic Programming caches overlapping subproblems via Memoization or Tabulation.',
    explanation: 'To solve any DP problem: 1) Define state `dp[i]`, 2) Write recurrence transition, 3) Set base cases, 4) Optimize space if only `dp[i-1]`/`dp[i-2]` is needed.',
    syntax: 'dp[a] = Math.min(dp[a], dp[a - coin] + 1);',
    codeExample: `function coinChange(coins, amount) {
  const dp = Array(amount + 1).fill(Infinity);
  dp[0] = 0;
  for (let a = 1; a <= amount; a++) {
    for (const c of coins) if (a - c >= 0) dp[a] = Math.min(dp[a], dp[a - c] + 1);
  }
  return dp[amount] === Infinity ? -1 : dp[amount];
}
console.log("Min coins for 11:", coinChange([1, 2, 5], 11));`,
    lineByLine: [{ line: 'dp[a] = Math.min(dp[a], dp[a - c] + 1)', explain: 'Builds optimal answer bottom-up from smaller amounts.' }],
    expectedOutput: 'Min coins for 11: 3',
    realWorld: 'Git diff (Longest Common Subsequence DP), GPS routing, and compiler register allocation.',
    commonMistakes: ['Using Greedy for Coin Change with arbitrary coins (e.g., coins `[1, 3, 4]`, amount `6`: Greedy picks `4+1+1=3`, DP finds `3+3=2`!).'],
    bestPractices: ['Verify if a greedy choice has an exchange argument; if counterexamples exist, reach for DP!'],
    practiceQuestions: ['Solve Climbing Stairs, Coin Change, and Edit Distance in `/practice`.'],
    interviewQA: [{ q: 'What are the two properties required for Dynamic Programming?', a: '1) Overlapping Subproblems and 2) Optimal Substructure.' }],
    relatedTopics: ['Real-World Applications', 'Best Practices'],
  }),
  t('javascript', {
    slug: 'real-world-applications',
    title: 'Real-World Applications of DSA',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'How Tries, Heaps, Graphs, and B-Trees power everyday apps.',
    definition: 'Every high-scale system depends on specialized DSA: Tries for search autocomplete, B-Trees for DBs, Graphs for social networks, and Priority Queues for schedulers.',
    explanation: 'Understanding DSA helps you diagnose slow APIs, design caches, and pick the right collection instantly.',
    syntax: '// LRU Cache = HashMap + Doubly Linked List',
    codeExample: `const words = ["skclasses", "skkeycode", "success", "sql"];
console.log("Autocomplete 'sk':", words.filter(w => w.startsWith("sk")));`,
    lineByLine: [{ line: 'startsWith("sk")', explain: 'In production, a Trie answers prefix queries in O(L) regardless of dictionary size!' }],
    expectedOutput: "Autocomplete 'sk': [ 'skclasses', 'skkeycode' ]",
    realWorld: 'Google Search autocomplete, Git DAG commit graphs, and Linux CFS scheduler (Red-Black Tree).',
    commonMistakes: ['Scanning 100k items linearly on every request instead of indexing with a HashMap or Trie.'],
    bestPractices: ['Match the data structure to your dominant operation (lookup vs range query vs ordering).'],
    practiceQuestions: ['Name the data structures powering: a) Git history, b) Undo button, c) Top-K leaderboard.'],
    interviewQA: [{ q: 'What data structure powers Git commit history?', a: 'A Directed Acyclic Graph (DAG) of immutable commit objects.' }],
    relatedTopics: ['Best Practices', 'Interview Questions'],
  }),
  t('javascript', {
    slug: 'best-practices',
    title: 'DSA Problem-Solving Best Practices',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'Follow the UMPIRE interview framework: Understand, Match, Plan, Implement, Review, Evaluate.',
    definition: 'Structured problem solving prevents jumping into buggy code before validating edge cases and complexity.',
    explanation: 'Test empty arrays `[]`, single-element `[1]`, duplicates, negative numbers, and sorted/reverse-sorted edge cases mentally before hitting Submit.',
    syntax: '// Clarify constraints -> Brute Force -> Optimize -> Code -> Dry Run',
    codeExample: `console.log("Checklist: Empty? Single item? Duplicates? Negatives? Integer overflow?");`,
    lineByLine: [{ line: 'Edge cases', explain: 'Catches 80% of Wrong Answer submissions before running.' }],
    expectedOutput: 'Checklist: Empty? Single item? Duplicates? Negatives? Integer overflow?',
    realWorld: 'FAANG/product company technical interviews reward clear communication and edge-case rigor.',
    commonMistakes: ['Coding silently without explaining brute-force vs optimal tradeoff first.'],
    bestPractices: ['Dry-run your code line-by-line on a small custom example before submitting.'],
    practiceQuestions: ['Pick any Easy problem in `/practice` and list 4 edge cases before coding.'],
    interviewQA: [{ q: 'What should you do if stuck on an interview problem?', a: 'State the brute-force solution and its complexity, identify the repeated work (bottleneck), and check standard patterns (HashMap, Two Pointers, Sort, Stack, BFS, DP).' }],
    relatedTopics: ['Interview Questions', 'Practical Projects'],
  }),
  t('javascript', {
    slug: 'interview-questions',
    title: 'Top DSA Interview Questions & Pattern Map',
    difficulty: 'Intermediate',
    readTime: '8 min',
    summary: 'Pattern recognition cheat sheet mapping problem clues to the optimal DSA pattern.',
    definition: 'Recognizing problem clues immediately maps new interview questions to known optimal patterns.',
    explanation: 'Sorted array -> Binary Search / Two Pointers. Top K -> Heap. Shortest unweighted path -> BFS. All subsets/permutations -> Backtracking. Overlapping choices -> DP.',
    syntax: '// Pattern Map: Clue -> Optimal Structure',
    codeExample: `const patterns = {
  "Sorted array": "Binary Search / Two Pointers",
  "Next greater element": "Monotonic Stack",
  "Top K elements": "Min/Max Heap",
  "Shortest unweighted path": "BFS Queue",
};
console.log(patterns);`,
    lineByLine: [{ line: 'patterns', explain: 'Instant mental lookup table during timed assessments.' }],
    expectedOutput: 'Sorted array -> Binary Search / Two Pointers ...',
    realWorld: 'Timed coding rounds and system design bottlenecks.',
    commonMistakes: ['Using DFS when shortest path in unweighted graph is asked (BFS finds shortest path; DFS does not!).'],
    bestPractices: ['Solve all 16 problems in SK KeyCode’s `/practice` arena to internalize these patterns.'],
    practiceQuestions: ['Match "Merge overlapping intervals" and "Trapping Rain Water" to their optimal patterns.'],
    interviewQA: [
      { q: 'Why does BFS find the shortest path in an unweighted graph while DFS does not?', a: 'BFS explores nodes level-by-level in increasing distance `d = 0, 1, 2, ...`, guaranteeing the first time a node is reached is via a minimum-edge path.' },
    ],
    relatedTopics: ['Practical Projects', 'Git & GitHub Introduction'],
  }),
  t('javascript', {
    slug: 'practical-projects',
    title: 'DSA Practical Projects',
    difficulty: 'Intermediate',
    readTime: '8 min',
    summary: 'Build an LRU Cache, Autocomplete Trie Engine, and Pathfinding Visualizer.',
    definition: 'Applying DSA in real mini-projects turns abstract algorithms into tangible engineering tools.',
    explanation: 'Implement an in-memory LRU Cache using JavaScript `Map` (which maintains insertion order in O(1)!).',
    syntax: 'class LRUCache { constructor(cap) { this.cap = cap; this.map = new Map(); } }',
    codeExample: `class LRUCache {
  constructor(cap) { this.cap = cap; this.cache = new Map(); }
  get(k) {
    if (!this.cache.has(k)) return -1;
    const v = this.cache.get(k);
    this.cache.delete(k); this.cache.set(k, v);
    return v;
  }
  put(k, v) {
    if (this.cache.has(k)) this.cache.delete(k);
    this.cache.set(k, v);
    if (this.cache.size > this.cap) this.cache.delete(this.cache.keys().next().value);
  }
}
const lru = new LRUCache(2);
lru.put(1, "A"); lru.put(2, "B"); lru.get(1); lru.put(3, "C");
console.log("Keys remaining:", [...lru.cache.keys()]);`,
    lineByLine: [{ line: 'this.cache.keys().next().value', explain: 'Evicts the oldest (least recently used) key in O(1).' }],
    expectedOutput: 'Keys remaining: [ 1, 3 ]',
    realWorld: 'Redis eviction policies, browser asset caches, and API response memoization.',
    commonMistakes: ['Forgetting to refresh key recency inside `get(k)` as well as `put(k, v)`.'],
    bestPractices: ['Benchmark and unit-test edge cases like capacity = 1 and repeated key updates.'],
    practiceQuestions: ['Build a Trie autocomplete class supporting `insert(word)` and `startsWith(prefix)`.'],
    interviewQA: [{ q: 'Why does `Map` in JavaScript allow O(1) LRU Cache without writing a custom Doubly Linked List?', a: 'ECMAScript guarantees `Map` preserves insertion order and `.keys().next()` retrieves the oldest entry in O(1).' }],
    relatedTopics: ['Git & GitHub Introduction'],
  }),
];

const gitTopics = [
  t('bash', {
    slug: 'introduction',
    title: 'Introduction to Git & Version Control',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'Track every code change safely, collaborate in teams, and roll back bugs with Git.',
    definition: 'Git is a distributed version control system (DVCS) that snapshots project history locally and syncs with remote hosts like GitHub.',
    explanation: 'Instead of naming folders `project_final`, `project_final_v2`, Git records lightweight cryptographic snapshots (commits), lets you experiment on isolated branches, and merges contributions cleanly.',
    syntax: 'git init && git status',
    codeExample: `git init
git config --global user.name "Aarav Sharma"
git config --global user.email "aarav@example.com"
git status`,
    lineByLine: [
      { line: 'git init', explain: 'Initializes a hidden `.git` repository in the current folder.' },
      { line: 'git status', explain: 'Shows current branch, staged changes, and untracked files.' },
    ],
    expectedOutput: 'Initialized empty Git repository in .../my-project/.git/\nOn branch main\nNo commits yet',
    realWorld: 'Every modern software team—from solo freelancers to Google and Microsoft—tracks code with Git.',
    commonMistakes: ['Never initializing `.gitignore` before committing `node_modules/` or `.env` secrets!'],
    bestPractices: ['Always create `.gitignore` first and run `git status` before committing.'],
    practiceQuestions: ['Initialize a Git repo, configure user.name/email, and add `.gitignore` for `node_modules/`.'],
    interviewQA: [{ q: 'What is the difference between Git and GitHub?', a: 'Git is the local distributed version control CLI/engine; GitHub is a cloud hosting platform for Git repositories adding Pull Requests, Issues, and CI/CD Actions.' }],
    relatedTopics: ['History and Features', 'Staging, Commits & Log'],
  }),
  t('bash', {
    slug: 'history-and-features',
    title: 'History & Features of Git & GitHub',
    difficulty: 'Beginner',
    readTime: '5 min',
    summary: 'Created by Linus Torvalds (2005) for the Linux kernel; fast local branching and SHA-1 integrity.',
    definition: 'Linus Torvalds built Git in 2005 for speed, non-linear branching, and cryptographic integrity; GitHub (2008) popularized Pull Requests.',
    explanation: 'Because every developer holds the full history locally, creating branches, viewing `git log`, and committing work offline with zero server latency.',
    syntax: 'git log --oneline --graph --all',
    codeExample: `git log --oneline -n 5`,
    lineByLine: [{ line: '--oneline -n 5', explain: 'Prints compact hash + message for the latest 5 commits.' }],
    expectedOutput: 'a1b2c3d feat: add admission PDF generator\n9f8e7d6 init: scaffold SK KeyCode',
    realWorld: 'Code archaeology (`git blame`, `git bisect`) tracks down which commit introduced a bug in seconds.',
    commonMistakes: ['Using vague commit messages like `"fix"` or `"changes"` instead of descriptive conventional messages.'],
    bestPractices: ['Write clear imperative commits like `feat: add WhatsApp enquiry button` or `fix: handle null email`.'],
    practiceQuestions: ['Explain how `git bisect` finds a regression commit in O(log n) steps.'],
    interviewQA: [{ q: 'Why is Git called a "distributed" version control system?', a: 'Every clone contains the complete repository history and branches, not just a single working copy from a central server.' }],
    relatedTopics: ['Staging, Commits & Undo', 'Branching, Merging & Rebase'],
  }),
  t('bash', {
    slug: 'staging-commits-undo',
    title: 'Working Tree, Staging Area, Commits & Undoing',
    difficulty: 'Beginner',
    readTime: '7 min',
    summary: 'Master the 3 Git zones (Working Directory, Staging Index, Repository) and safe undos.',
    definition: 'Git moves changes through three stages: Working Tree -> Staging Area (`git add`) -> Commit History (`git commit`).',
    explanation: 'Need to undo? Use `git restore <file>` to discard unstaged edits, `git revert <hash>` to safely undo a pushed commit with a new inverse commit, and `git stash` to pause unfinished work.',
    syntax: 'git add . && git commit -m "feat: add notes search"',
    codeExample: `git add README.md
git commit -m "docs: add setup guide"
git status`,
    lineByLine: [
      { line: 'git add README.md', explain: 'Stages specific file changes into the index.' },
      { line: 'git commit -m "..."', explain: 'Creates permanent snapshot with commit message.' },
    ],
    expectedOutput: '[main 4f2a10c] docs: add setup guide\n1 file changed, 12 insertions(+)',
    realWorld: 'Keeping commits atomic (one logical change per commit) makes code reviews effortless.',
    commonMistakes: ['Running `git reset --hard` on shared branches or losing uncommitted local work.'],
    bestPractices: ['Use `git revert` on shared/pushed branches instead of rewriting public history with `reset --hard`.'],
    practiceQuestions: ['Practice `git stash` -> switch branch -> `git stash pop`.'],
    interviewQA: [{ q: 'What is the difference between `git reset` and `git revert`?', a: '`git reset` moves the branch pointer backward (rewriting history—unsafe for shared branches); `git revert` creates a new commit that cleanly reverses an older commit.' }],
    relatedTopics: ['Branching, Merging & Conflicts', 'GitHub Remotes & Pull Requests'],
  }),
  t('bash', {
    slug: 'branching-merging-rebase',
    title: 'Branching, Merging, Conflicts & Rebase',
    difficulty: 'Intermediate',
    readTime: '8 min',
    summary: 'Develop features safely on branches, resolve merge conflicts, and contrast merge vs rebase.',
    definition: 'A Git branch is a lightweight movable pointer to a commit; `merge` combines branch histories while `rebase` replays commits cleanly onto a new base.',
    explanation: 'Create a feature branch (`git switch -c feat/admission-pdf`), commit work, and merge back cleanly. If two people edit the same lines, resolve `<<<<<<<`, `=======`, `>>>>>>>` markers and commit.',
    syntax: 'git switch -c feat/chatbot && git merge main',
    codeExample: `git switch -c feat/notes-search
# ... make commits ...
git switch main
git merge --no-ff feat/notes-search`,
    lineByLine: [
      { line: 'git switch -c feat/notes-search', explain: 'Modern command to create and switch to a new branch.' },
      { line: 'git merge --no-ff', explain: 'Merges feature branch while preserving a merge commit record.' },
    ],
    expectedOutput: 'Switched to a new branch \'feat/notes-search\'\nMerge made by the \'ort\' strategy.',
    realWorld: 'Feature-branch workflow keeps `main` deployable at all times.',
    commonMistakes: ['Rebasing commits that were already pushed to a shared team branch (Golden Rule of Rebasing!).'],
    bestPractices: ['Never rebase public/shared branches (`main`); rebase only your own local feature branch before opening a PR.'],
    practiceQuestions: ['Simulate and resolve a merge conflict between two branches editing line 1 of `notes.txt`.'],
    interviewQA: [{ q: 'What is the difference between `git merge` and `git rebase`?', a: '`git merge` preserves full branching history with a merge commit; `git rebase` replays commits linearly on top of the target branch for a cleaner linear log.' }],
    relatedTopics: ['GitHub Remotes, PRs & CI/CD', 'Best Practices'],
  }),
  t('bash', {
    slug: 'github-prs-workflows',
    title: 'GitHub Remotes, Pull Requests & GitHub Actions',
    difficulty: 'Intermediate',
    readTime: '7 min',
    summary: 'Push branches with `origin`, open Pull Requests, fork open source, and automate CI.',
    definition: 'GitHub hosts remote repositories (`origin`), enables peer code review via Pull Requests (PRs), and automates tests with GitHub Actions.',
    explanation: 'Remember `git pull` = `git fetch` + `git merge`. Always review diffs in a Pull Request before merging to `main`.',
    syntax: 'git push -u origin feat/admission',
    codeExample: `git remote add origin https://github.com/skclasses/sk-keycode.git
git push -u origin main`,
    lineByLine: [{ line: '-u origin main', explain: 'Links local `main` to remote `origin/main` so future `git push`/`git pull` need no arguments.' }],
    expectedOutput: 'Branch \'main\' set up to track \'origin/main\'.',
    realWorld: 'Open-source contributions (Fork -> Clone -> Branch -> Push -> Pull Request) and CI checks.',
    commonMistakes: ['Pushing directly to `main` on team repos instead of opening a reviewed Pull Request.'],
    bestPractices: ['Protect `main` with branch rules requiring passing CI build checks and 1 review.'],
    practiceQuestions: ['Explain the difference between `git fetch` and `git pull`.'],
    interviewQA: [{ q: 'What is the difference between `git fetch` and `git pull`?', a: '`git fetch` downloads remote commits/refs safely without touching your working branch; `git pull` fetches AND immediately merges/rebases into your current branch.' }],
    relatedTopics: ['Real-World Applications', 'Best Practices'],
  }),
  t('bash', {
    slug: 'real-world-applications',
    title: 'Real-World Team Git Workflows',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'GitHub Flow, Trunk-Based Development, Semantic Versioning, and `.gitignore`.',
    definition: 'Production teams standardize Git workflows (GitHub Flow, Trunk-Based Dev) with automated CI/CD deployment from `main`.',
    explanation: 'Pushing a PR to `main` triggers GitHub Actions to run linting, TypeScript checks, unit tests, and deploy to production automatically.',
    syntax: '# GitHub Flow: main (always deployable) <- short-lived feature branches',
    codeExample: `# Essential .gitignore entries for Node/Next.js projects:
# node_modules/
# .next/
# .env
# *.sqlite`,
    lineByLine: [{ line: '.env & *.sqlite', explain: 'Keeps secrets and local dev databases out of Git history.' }],
    expectedOutput: 'Clean repository tracking only source code and configuration templates (.env.example).',
    realWorld: 'Vercel, GitHub Actions, and Docker automated CI/CD pipelines.',
    commonMistakes: ['Accidentally committing `.env` with API keys—even deleting it in a later commit leaves it in Git history unless rotated!'],
    bestPractices: ['If an API key is ever committed, REVOKE/ROTATE the key immediately.'],
    practiceQuestions: ['Write a complete `.gitignore` for a monorepo containing Next.js + Prisma SQLite services.'],
    interviewQA: [{ q: 'What should you do if a secret `.env` key was accidentally pushed to GitHub?', a: 'Immediately revoke/rotate the leaked key on the provider dashboard first, then remove it from history (`git filter-repo`) and add `.env` to `.gitignore`.' }],
    relatedTopics: ['Best Practices', 'Interview Questions'],
  }),
  t('bash', {
    slug: 'best-practices',
    title: 'Git & GitHub Best Practices',
    difficulty: 'Intermediate',
    readTime: '5 min',
    summary: 'Small atomic commits, descriptive PRs, Conventional Commits, and clean history.',
    definition: 'Disciplined Git habits keep repositories fast, auditable, and conflict-free.',
    explanation: 'Use Conventional Commits (`feat:`, `fix:`, `docs:`, `refactor:`), commit often on feature branches, and pull/rebase regularly against `main` so conflicts stay tiny.',
    syntax: 'git commit -m "feat(notes): add 20 complete learning tracks"',
    codeExample: `git status
git diff --staged`,
    lineByLine: [{ line: 'git diff --staged', explain: 'Review exact staged changes right before committing.' }],
    expectedOutput: 'Displays clean line-by-line diff of changes about to be committed.',
    realWorld: 'Automated changelog generators read `feat:` and `fix:` commit prefixes to publish release notes.',
    commonMistakes: ['Making one massive 80-file commit at the end of the week.'],
    bestPractices: ['Review `git diff --staged` before every commit and keep commits small and focused.'],
    practiceQuestions: ['Rewrite 3 vague commit messages into Conventional Commits format.'],
    interviewQA: [{ q: 'Why are small, atomic commits preferred over giant commits?', a: 'They make code reviews faster, merge conflicts smaller, and `git revert` / `git bisect` clean and surgical.' }],
    relatedTopics: ['Interview Questions', 'Practical Projects'],
  }),
  t('bash', {
    slug: 'interview-questions',
    title: 'Git & GitHub Interview Questions & Answers',
    difficulty: 'Intermediate',
    readTime: '7 min',
    summary: 'HEAD, detached HEAD, cherry-pick, stash, squash, and pull vs fetch.',
    definition: 'Git interviews evaluate practical debugging skills when branches diverge, HEAD detaches, or a single commit needs moving.',
    explanation: 'Know what `HEAD` points to (usually a branch ref like `refs/heads/main`), how `git cherry-pick <hash>` copies one specific fix across branches, and how `git reflog` rescues lost commits!',
    syntax: 'git reflog && git cherry-pick <commit-hash>',
    codeExample: `git reflog -n 5`,
    lineByLine: [{ line: 'git reflog', explain: 'Local safety net recording every HEAD movement so even reset commits can be recovered.' }],
    expectedOutput: 'a1b2c3d HEAD@{0}: commit: feat: update notes',
    realWorld: 'Hotfixing a single bug commit from `main` onto a `release/v1` branch via `cherry-pick`.',
    commonMistakes: ['Panicking after an accidental `git reset`—`git reflog` keeps deleted local commits for ~30+ days!'],
    bestPractices: ['Remember `git reflog` is your ultimate local undo history.'],
    practiceQuestions: ['Explain how to recover a commit lost after `git reset --hard HEAD~1` using `git reflog`.'],
    interviewQA: [
      { q: 'What is a "detached HEAD" state in Git?', a: 'When `HEAD` points directly to a specific commit hash instead of a branch name; create a branch (`git switch -c temp`) before committing so new commits are not orphaned.' },
      { q: 'What does `git cherry-pick` do?', a: 'Applies the changes from one specific commit on another branch onto your current branch as a new commit.' },
    ],
    relatedTopics: ['Practical Projects'],
  }),
  t('bash', {
    slug: 'practical-projects',
    title: 'Git & GitHub Practical Projects',
    difficulty: 'Intermediate',
    readTime: '7 min',
    summary: 'Simulate a Full Team PR Workflow, Open-Source Fork Contribution, and CI Pipeline.',
    definition: 'Real Git mastery comes from creating branches, resolving conflicts, opening PRs, and tagging releases.',
    explanation: 'Practice cloning a repo, creating `feat/profile`, resolving a deliberate conflict with `main`, squashing commits, and tagging `v1.0.0`.',
    syntax: 'git tag -a v1.0.0 -m "SK KeyCode v1.0 release"',
    codeExample: `git tag -a v1.0.0 -m "Initial SK KeyCode production release"
git tag`,
    lineByLine: [{ line: 'git tag -a v1.0.0', explain: 'Creates an annotated SemVer release tag.' }],
    expectedOutput: 'v1.0.0',
    realWorld: 'Software releases and npm/Docker version tagging.',
    commonMistakes: ['Forgetting `git push origin --tags`—`git push` does not push tags automatically.'],
    bestPractices: ['Follow Semantic Versioning (`MAJOR.MINOR.PATCH`) on release tags.'],
    practiceQuestions: ['Complete a full branch -> commit -> conflict resolution -> merge -> tag workflow locally.'],
    interviewQA: [{ q: 'What is Semantic Versioning (SemVer)?', a: '`MAJOR.MINOR.PATCH`: increment MAJOR for breaking changes, MINOR for backward-compatible features, PATCH for backward-compatible bug fixes.' }],
    relatedTopics: ['HTML Introduction'],
  }),
];

module.exports = { dsaTopics, gitTopics };
