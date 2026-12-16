const { makeTopic } = require('./builder');

function t(lang, cfg) {
  return makeTopic({ lang, ...cfg });
}

const pythonTopics = [
  t('python', {
    slug: 'introduction',
    title: 'Introduction to Python',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'Discover why Python is the #1 language for beginners, AI, automation, and backend engineering.',
    definition: 'Python is a high-level, interpreted, dynamically typed, multi-paradigm programming language emphasizing readability and clean indentation.',
    explanation: 'Designed to read almost like English, Python lets you write web backends (Django/FastAPI), automation scripts, data science pipelines (Pandas), and AI models (PyTorch) in half the lines of traditional languages.',
    syntax: 'print("Hello, Python!")',
    codeExample: `institute = "SK Classes"
students = 150
print(f"Welcome to {institute}! Active Python learners: {students}")`,
    lineByLine: [
      { line: 'institute = "SK Classes"', explain: 'Creates a string variable with no explicit type keyword.' },
      { line: 'f"..."', explain: 'F-string interpolates variables directly inside braces {}.' },
    ],
    expectedOutput: 'Welcome to SK Classes! Active Python learners: 150',
    realWorld: 'Instagram, Spotify, Netflix, NASA, and modern LLM frameworks run Python.',
    commonMistakes: ['Mixing tabs and spaces for indentation—always use 4 spaces.'],
    bestPractices: ['Follow PEP 8 style guidelines and use virtual environments (`venv`) per project.'],
    practiceQuestions: ['Print your name, city, and dream role using a single Python f-string.'],
    interviewQA: [{ q: 'Why is Python called an interpreted, dynamically typed language?', a: 'Python compiles source to bytecode executed by the CPython VM without a separate manual compile step, and variable types are bound to values at runtime.' }],
    relatedTopics: ['History and Features', 'Variables'],
  }),
  t('python', {
    slug: 'history-and-features',
    title: 'History and Features of Python',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'From Guido van Rossum (1991) and Python 3 to pattern matching and batteries-included.',
    definition: 'Created by Guido van Rossum in 1991, Python prioritizes developer productivity and ships with a massive "batteries-included" standard library.',
    explanation: 'Python 3 (2008+) modernized Unicode strings, integer division, `asyncio`, type hints (`def add(a: int) -> int`), and structural `match/case` (3.10+).',
    syntax: 'def add(a: int, b: int) -> int: return a + b',
    codeExample: `def greet(name: str) -> str:
    return f"Namaste, {name}!"

print(greet("Riya"))`,
    lineByLine: [{ line: 'name: str -> str', explain: 'Optional type hints checked by tools like mypy and IDEs.' }],
    expectedOutput: 'Namaste, Riya!',
    realWorld: 'FastAPI uses Python type hints to auto-generate OpenAPI docs and validate request JSON.',
    commonMistakes: ['Using Python 2 syntax like `print "hi"` without parentheses.'],
    bestPractices: ['Always use Python 3.10+ and add type hints on public functions.'],
    practiceQuestions: ['Write a typed function `area(w: float, h: float) -> float`.'],
    interviewQA: [{ q: 'Do Python type hints enforce types at runtime?', a: 'No, Python’s interpreter ignores annotations at runtime unless validated by libraries like Pydantic or static checkers like mypy.' }],
    relatedTopics: ['Installation and Setup', 'First Program (Hello World)'],
  }),
  t('python', {
    slug: 'installation-and-setup',
    title: 'Installation and Setup (Python 3, pip & venv)',
    difficulty: 'Beginner',
    readTime: '5 min',
    summary: 'Install Python 3, verify PATH, and isolate dependencies with venv.',
    definition: 'Python installs from python.org with `pip` package manager and built-in `venv` virtual environments.',
    explanation: 'Create a virtual environment per project (`python -m venv .venv`) so packages installed for ML never clash with web project versions.',
    syntax: 'python -m venv .venv && pip install requests',
    codeExample: `import sys
print("Python executable:", sys.executable)
print("Version:", sys.version.split()[0])`,
    lineByLine: [{ line: 'import sys', explain: 'Accesses Python interpreter version and path details.' }],
    expectedOutput: 'Python executable: ...\nVersion: 3.12.x',
    realWorld: 'Every production Python repo includes `requirements.txt` or `pyproject.toml`.',
    commonMistakes: ['Installing packages globally instead of activating `.venv` first.'],
    bestPractices: ['Always check "Add Python to PATH" on Windows installer and use `.venv`.'],
    practiceQuestions: ['Create a virtual environment and run `pip list`.'],
    interviewQA: [{ q: 'Why do Python developers use virtual environments (`venv`)?', a: 'To isolate project-specific library versions so upgrading a dependency in Project A never breaks Project B.' }],
    relatedTopics: ['First Program (Hello World)', 'Syntax and Basic Structure'],
  }),
  t('python', {
    slug: 'hello-world',
    title: 'First Program (Hello World)',
    difficulty: 'Beginner',
    readTime: '4 min',
    summary: 'Write and execute your first Python script with print().',
    definition: 'Python’s `print()` writes text or expressions to standard output with a trailing newline by default.',
    explanation: 'You can customize `sep` (separator between arguments) and `end` (line ending) inside `print()`.',
    syntax: 'print("Hello, World!")',
    codeExample: `print("Hello, World!")
print("SK", "KeyCode", "2026", sep=" | ")`,
    lineByLine: [{ line: 'sep=" | "', explain: 'Joins multiple print arguments with " | " instead of a space.' }],
    expectedOutput: 'Hello, World!\nSK | KeyCode | 2026',
    realWorld: 'CLI scripts and quick diagnostic outputs.',
    commonMistakes: ['Indentation error: adding an accidental leading space before `print()` at top level.'],
    bestPractices: ['Save Python scripts with `.py` extension and run via `python app.py`.'],
    practiceQuestions: ['Print 3 items on one line separated by `" -> "`.'],
    interviewQA: [{ q: 'How do you print without a newline at the end in Python?', a: 'Pass `end=""` to `print("Hello", end="")`.' }],
    relatedTopics: ['Syntax and Basic Structure', 'Variables'],
  }),
  t('python', {
    slug: 'syntax-and-basic-structure',
    title: 'Syntax and Basic Structure (Indentation & Comments)',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'Understand Python’s significant whitespace blocks, colons, and docstrings.',
    definition: 'Python uses colons `:` and consistent 4-space indentation instead of `{ }` curly braces to define code blocks.',
    explanation: 'Single-line comments start with `#`, and triple-quoted strings `"""..."""` right inside functions/classes act as documentation strings (`__doc__`).',
    syntax: 'if condition:\n    do_something()',
    codeExample: `# Calculate total fee
def calc_fee(base):
    """Return base fee plus 18% GST."""
    return round(base * 1.18, 2)

print(calc_fee(5000))`,
    lineByLine: [
      { line: 'def calc_fee(base):', explain: 'Colon starts an indented block.' },
      { line: '"""Return base..."""', explain: 'Docstring documenting function behavior.' },
    ],
    expectedOutput: '5900.0',
    realWorld: 'IDEs and Sphinx/MkDocs auto-generate API reference docs from Python docstrings.',
    commonMistakes: ['Forgetting the trailing colon `:` after `if`, `for`, `def`, or `class`.'],
    bestPractices: ['Use 4 spaces per indent level (never mix tabs and spaces).'],
    practiceQuestions: ['Write a documented function `is_even(n)` with a clear docstring.'],
    interviewQA: [{ q: 'What is PEP 8?', a: 'Python’s official style guide recommending 4-space indentation, snake_case variables/functions, PascalCase classes, and max 79/88-char lines.' }],
    relatedTopics: ['Variables', 'Data Types'],
  }),
  t('python', {
    slug: 'variables',
    title: 'Variables & Dynamic Assignment',
    difficulty: 'Beginner',
    readTime: '5 min',
    summary: 'Bind names to objects, unpack multiple variables, and follow snake_case naming.',
    definition: 'In Python, variables are dynamic name references bound to objects in memory via `=`, requiring no declaration keyword.',
    explanation: 'Python supports chained assignment (`a = b = 0`) and tuple unpacking (`x, y = 10, 20`) plus instant swapping (`x, y = y, x`).',
    syntax: 'student_name = "Aarav"; a, b = 10, 20',
    codeExample: `x, y = 10, 25
x, y = y, x  # swap without temp variable!
PI = 3.14159 # UPPERCASE signals constant by convention
print(f"x={x}, y={y}, PI={PI}")`,
    lineByLine: [{ line: 'x, y = y, x', explain: 'Evaluates right-hand tuple `(25, 10)` then unpacks back into `x, y`.' }],
    expectedOutput: 'x=25, y=10, PI=3.14159',
    realWorld: 'Unpacking coordinates, RGB values, and multiple function return values.',
    commonMistakes: ['Naming variables after built-ins like `list = [1,2]` or `str = "abc"`, shadowing built-in constructors!'],
    bestPractices: ['Use `snake_case` for variables and `UPPER_SNAKE_CASE` for module constants.'],
    practiceQuestions: ['Swap three variables `a, b, c` circularly in a single Python line.'],
    interviewQA: [{ q: 'Does Python pass arguments by value or by reference?', a: 'Pass-by-object-reference (pass-by-assignment): mutating a passed mutable object (list/dict) affects the caller, while reassigning the parameter name does not.' }],
    relatedTopics: ['Data Types', 'Operators'],
  }),
  t('python', {
    slug: 'data-types',
    title: 'Data Types (int, float, str, bool, None)',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'Master Python’s built-in scalar & collection types and type casting.',
    definition: 'Every value in Python is an object with a runtime type inspectable via `type(val)`, including arbitrary-precision `int`, `float`, `str`, `bool`, and `None`.',
    explanation: 'Python integers never overflow (unlike 32-bit C ints!). Use `int()`, `float()`, `str()`, and `bool()` for explicit conversion.',
    syntax: 'type(42)  # <class \'int\'>',
    codeExample: `age = 20
gpa = 9.2
is_active = True
middle_name = None
print(type(age).__name__, type(gpa).__name__, middle_name is None)`,
    lineByLine: [{ line: 'middle_name is None', explain: 'Use `is None` (identity check) rather than `== None`.' }],
    expectedOutput: 'int float True',
    realWorld: 'Handling optional database columns and big-integer cryptography/combinatorics.',
    commonMistakes: ['Writing `if x == None:` instead of Pythonic `if x is None:`.'],
    bestPractices: ['Always test `None` with `is None` / `is not None`.'],
    practiceQuestions: ['Compute `2 ** 100` in Python and check its `type()`.'],
    interviewQA: [{ q: 'What is the difference between `is` and `==` in Python?', a: '`==` compares value equality; `is` compares object identity (same memory address via `id()`).' }],
    relatedTopics: ['Operators', 'Conditional Statements'],
  }),
  t('python', {
    slug: 'operators',
    title: 'Operators (Arithmetic, //, **, Logical & Membership)',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'Use `/` vs `//` floor division, `**` power, `and`/`or`/`not`, and `in` membership.',
    definition: 'Python operators perform arithmetic (`+`, `-`, `*`, `/`, `//`, `%`, `**`), comparisons, logical operations (`and`, `or`, `not`), and membership (`in`).',
    explanation: 'Note that `/` ALWAYS performs float division (`5 / 2 == 2.5`), whereas `//` performs integer floor division (`5 // 2 == 2`).',
    syntax: 'mid = (left + right) // 2',
    codeExample: `print("Float div:", 7 / 2, "| Floor div:", 7 // 2, "| Power:", 2 ** 5)
courses = ["C", "Python", "DSA"]
print("Python in courses:", "Python" in courses)`,
    lineByLine: [
      { line: '7 // 2', explain: 'Floor division returns integer quotient `3`.' },
      { line: '"Python" in courses', explain: 'Membership operator checks presence cleanly.' },
    ],
    expectedOutput: 'Float div: 3.5 | Floor div: 3 | Power: 32\nPython in courses: True',
    realWorld: 'Binary search midpoint `(l + r) // 2` and authorization checks (`"ADMIN" in roles`).',
    commonMistakes: ['Using `&&` or `||` from C/JS instead of Python’s `and` / `or`.'],
    bestPractices: ['Use chained comparisons like `0 <= score <= 100`—valid and super readable in Python!'],
    practiceQuestions: ['Check whether a score is between 60 and 100 inclusive using a chained comparison.'],
    interviewQA: [{ q: 'What is the difference between `/` and `//` in Python 3?', a: '`/` returns a floating-point quotient (`4 / 2 == 2.0`), while `//` performs floor division rounding toward negative infinity.' }],
    relatedTopics: ['Conditional Statements', 'If, Else and Nested If'],
  }),
  t('python', {
    slug: 'conditional-statements',
    title: 'Conditional Statements (Ternary & match-case)',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'Write concise conditional expressions and Python 3.10+ structural match-case.',
    definition: 'Python provides conditional ternary expressions (`a if cond else b`) and structural pattern matching (`match / case`).',
    explanation: 'Unlike C/JS `switch`, Python `match/case` has NO fall-through (`break` is not needed) and can destructure tuples and dictionaries!',
    syntax: 'label = "Pass" if marks >= 40 else "Fail"',
    codeExample: `batch = "Evening"
match batch:
    case "Morning":
        print("8:00 AM")
    case "Evening":
        print("6:00 PM")
    case _:
        print("Weekend / Flexible")`,
    lineByLine: [{ line: 'case _:', explain: 'Wildcard default branch matching anything else.' }],
    expectedOutput: '6:00 PM',
    realWorld: 'Command parsers, CLI routers, and AST interpreters.',
    commonMistakes: ['Writing C-style `cond ? a : b` ternary—Python syntax is `a if cond else b`.'],
    bestPractices: ['Keep ternary expressions on one simple line; use `if/elif/else` for complex checks.'],
    practiceQuestions: ['Use `match/case` to map HTTP status codes `200`, `404`, `500` to messages.'],
    interviewQA: [{ q: 'How does Python ternary operator syntax differ from JavaScript/C?', a: 'Python writes `true_val if condition else false_val` instead of `condition ? true_val : false_val`.' }],
    relatedTopics: ['If, Else and Nested If', 'Loops'],
  }),
  t('python', {
    slug: 'if-else-nested-if',
    title: 'If, Elif, Else & Nested If',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'Branch logic cleanly using if, elif, else, and indented nested blocks.',
    definition: 'Python uses `if`, `elif` (short for else-if), and `else` to execute mutually exclusive branches.',
    explanation: 'Empty containers (`[]`, `{}`, `""`), `0`, and `None` are falsy, so `if items:` cleanly checks non-emptiness.',
    syntax: 'if x > 0:\n    ...\nelif x == 0:\n    ...\nelse:\n    ...',
    codeExample: `marks = 86
if marks >= 90:
    grade = "A+"
elif marks >= 75:
    grade = "A"
else:
    grade = "B"
print("Grade:", grade)`,
    lineByLine: [{ line: 'elif marks >= 75:', explain: 'Evaluated only if previous `if` was False.' }],
    expectedOutput: 'Grade: A',
    realWorld: 'Tax brackets, grading rules, and input validation.',
    commonMistakes: ['Writing `else if` instead of `elif`—causes a SyntaxError in Python.'],
    bestPractices: ['Use `if my_list:` instead of `if len(my_list) > 0:`.'],
    practiceQuestions: ['Write a nested `if` checking `has_id` inside `age >= 18`.'],
    interviewQA: [{ q: 'What keyword does Python use instead of "else if"?', a: '`elif`.' }],
    relatedTopics: ['Loops', 'Break and Continue'],
  }),
  t('python', {
    slug: 'loops',
    title: 'Loops (for, range, enumerate & while)',
    difficulty: 'Beginner',
    readTime: '7 min',
    summary: 'Iterate sequences with `for`, `range()`, `enumerate()`, `zip()`, and `while`.',
    definition: 'Python’s `for` loop iterates directly over items of any iterable; `while` repeats while a condition holds (note: Python has no `do-while` keyword—emulate with `while True` + `break`).',
    explanation: 'Use `enumerate(items)` instead of `range(len(items))` whenever you need both index and value.',
    syntax: 'for idx, val in enumerate(items, start=1): ...',
    codeExample: `langs = ["C", "Python", "SQL"]
for i, lang in enumerate(langs, start=1):
    print(f"{i}. {lang}")

n = 3
while n > 0:
    print("Countdown:", n)
    n -= 1`,
    lineByLine: [
      { line: 'enumerate(langs, start=1)', explain: 'Yields `(1, "C"), (2, "Python"), ...` tuples.' },
      { line: 'n -= 1', explain: 'Python has no `n--` operator; use `n -= 1`.' },
    ],
    expectedOutput: '1. C\n2. Python\n3. SQL\nCountdown: 3\nCountdown: 2\nCountdown: 1',
    realWorld: 'Data pipelines, batch row processing, and game loops.',
    commonMistakes: ['Writing `i++`—Python does not support `++` or `--`.'],
    bestPractices: ['Prefer `enumerate()` and `zip()` over manual index variables.'],
    practiceQuestions: ['Emulate a `do-while` loop in Python using `while True:` and an `if ...: break` check at the bottom.'],
    interviewQA: [{ q: 'Does Python have a do-while loop?', a: 'No; emulate it cleanly with `while True:` and a bottom `if not condition: break`.' }],
    relatedTopics: ['Break and Continue', 'Functions'],
  }),
  t('python', {
    slug: 'break-and-continue',
    title: 'Break, Continue, Pass & Loop-Else',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'Control loops with break, continue, pass placeholder, and Python’s unique `for...else`.',
    definition: '`break` exits the loop, `continue` skips to the next iteration, `pass` is a no-op placeholder, and a loop’s `else:` runs only if no `break` occurred.',
    explanation: 'Python’s `for ... else:` is uniquely useful for searches: if you find the target, `break`; if the loop finishes without finding it, `else:` runs!',
    syntax: 'for x in nums:\n    if x == target: break\nelse:\n    print("Not found")',
    codeExample: `nums = [4, 7, 11, 15]
for n in nums:
    if n % 2 == 1 and n < 10:
        continue
    if n == 11:
        print("Found 11!")
        break
else:
    print("11 not present")`,
    lineByLine: [{ line: 'else:', explain: 'Skipped because `break` executed on 11.' }],
    expectedOutput: 'Found 11!',
    realWorld: 'Prime checking and search loops without extra `found = False` flags.',
    commonMistakes: ['Thinking `for...else` runs when the loop breaks—it runs only when the loop completes WITHOUT breaking.'],
    bestPractices: ['Use `pass` only while sketching stubs; never leave empty logic silently in production.'],
    practiceQuestions: ['Write a prime-number check using `for...else`.'],
    interviewQA: [{ q: 'When does the `else` block after a `for` or `while` loop execute?', a: 'Only when the loop finishes naturally without encountering a `break` statement.' }],
    relatedTopics: ['Functions', 'Parameters and Return Values'],
  }),
  t('python', {
    slug: 'functions',
    title: 'Functions (def, lambda & Scope)',
    difficulty: 'Beginner',
    readTime: '7 min',
    summary: 'Define reusable functions with `def`, anonymous `lambda`, and LEGB scope.',
    definition: 'Python functions are first-class objects defined with `def` (or single-expression `lambda`) following the LEGB (Local, Enclosing, Global, Built-in) scope lookup rule.',
    explanation: 'Functions can return multiple values as a tuple (`return min_v, max_v`) and be passed directly as `key=` arguments to `sorted()`.',
    syntax: 'def square(x): return x * x',
    codeExample: `def stats(nums):
    return min(nums), max(nums), sum(nums)

lo, hi, total = stats([10, 40, 25])
print(f"Min={lo}, Max={hi}, Sum={total}")`,
    lineByLine: [{ line: 'return min(nums), max(nums), sum(nums)', explain: 'Automatically packs and returns a 3-tuple.' }],
    expectedOutput: 'Min=10, Max=40, Sum=75',
    realWorld: 'Returning `(result, error)` or `(mean, std_dev)` cleanly from helper functions.',
    commonMistakes: ['Trying to modify a global variable inside a function without `global` (raises UnboundLocalError).'],
    bestPractices: ['Pass dependencies as parameters and return new values instead of mutating globals.'],
    practiceQuestions: ['Sort `[("Aarav", 88), ("Riya", 96)]` by score descending using `lambda`.'],
    interviewQA: [{ q: 'What is Python’s LEGB rule?', a: 'Name lookup order: Local -> Enclosing (nested functions) -> Global (module) -> Built-in (`len`, `print`).' }],
    relatedTopics: ['Parameters and Return Values', 'Arrays'],
  }),
  t('python', {
    slug: 'parameters-and-return-values',
    title: 'Parameters (*args, **kwargs & Default Trap)',
    difficulty: 'Intermediate',
    readTime: '7 min',
    summary: 'Master positional, keyword, `*args`, `**kwargs`, and avoid the mutable default argument bug.',
    definition: 'Python functions accept positional/keyword arguments, arbitrary positional `*args` (tuple), and arbitrary keyword `**kwargs` (dict).',
    explanation: 'CRITICAL PYTHON RULE: Never use a mutable default like `def add(item, bucket=[]):`—the same list is shared across ALL calls! Always use `bucket=None` and initialize inside.',
    syntax: 'def log(*args, **kwargs): ...',
    codeExample: `def enroll(student, courses=None, **meta):
    if courses is None:
        courses = []
    courses.append("Orientation")
    return student, courses, meta

print(enroll("Riya", batch="Evening", city="Pune"))`,
    lineByLine: [
      { line: 'courses=None', explain: 'Prevents shared mutable default list across function calls.' },
      { line: '**meta', explain: 'Collects extra keyword arguments into a dictionary.' },
    ],
    expectedOutput: "('Riya', ['Orientation'], {'batch': 'Evening', 'city': 'Pune'})",
    realWorld: 'Decorators, Matplotlib plotting wrappers, and Django ORM `.filter(**kwargs)`.',
    commonMistakes: ['Writing `def f(items=[]):`—leads to baffling state leaks between calls!'],
    bestPractices: ['Always default mutable parameters (`list`, `dict`, `set`) to `None`.'],
    practiceQuestions: ['Write `build_profile(name, **details)` returning a merged dictionary.'],
    interviewQA: [{ q: 'Why are mutable default arguments dangerous in Python?', a: 'Default argument values are evaluated ONCE when `def` executes, not on each call, so mutating a default list/dict persists across subsequent calls.' }],
    relatedTopics: ['Arrays', 'Strings'],
  }),
  t('python', {
    slug: 'arrays',
    title: 'Arrays in Python (list, array.array & NumPy)',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'Compare Python dynamic lists, typed `array.array`, and contiguous NumPy arrays.',
    definition: 'Python uses `list` as its primary dynamic array and provides the built-in `array` module for compact C-typed primitive arrays.',
    explanation: 'For general coding and DSA, use `list`; for memory-tight binary numeric buffers use `array.array("i", [...])`; for matrix math and ML use `numpy.ndarray`.',
    syntax: 'from array import array; nums = array("i", [10, 20, 30])',
    codeExample: `from array import array
scores = array("i", [85, 90, 95])
scores.append(99)
print(list(scores), "Length:", len(scores))`,
    lineByLine: [{ line: 'array("i", [...])', explain: 'Stores uniform signed integers compactly in contiguous memory.' }],
    expectedOutput: '[85, 90, 95, 99] Length: 4',
    realWorld: 'Binary file I/O and high-performance numeric arrays.',
    commonMistakes: ['Trying to push a string into a typed `array("i")`—raises TypeError.'],
    bestPractices: ['Use `list` for everyday dynamic arrays and NumPy for scientific computation.'],
    practiceQuestions: ['Create an `array("d", [1.5, 2.5, 3.5])` and compute its average.'],
    interviewQA: [{ q: 'How does Python’s `list` differ from `array.array`?', a: '`list` stores pointers to arbitrary heterogeneous Python objects; `array.array` stores uniform C-level primitive values contiguously using far less memory.' }],
    relatedTopics: ['Strings', 'Lists and Tuples'],
  }),
  t('python', {
    slug: 'strings',
    title: 'Strings, Slicing & String Methods',
    difficulty: 'Beginner',
    readTime: '7 min',
    summary: 'Slice strings `[start:stop:step]`, format with f-strings, and use split/join.',
    definition: 'Python strings (`str`) are immutable Unicode sequences supporting negative indexing and powerful slice notation.',
    explanation: 'Reverse any string cleanly with `s[::-1]`, strip whitespace with `.strip()`, and join lists efficiently with `" ".join(words)` instead of `+` in a loop.',
    syntax: 'rev = s[::-1]',
    codeExample: `text = "  SK KeyCode Python  "
clean = text.strip()
print(clean.lower().replace(" ", "-"))
print("Reversed word:", "Python"[::-1])`,
    lineByLine: [{ line: '"Python"[::-1]', explain: 'Slice with step -1 reverses the string in one expression.' }],
    expectedOutput: 'sk-keycode-python\nReversed word: nohtyP',
    realWorld: 'NLP tokenization, URL slugging, and CSV parsing.',
    commonMistakes: ['Concatenating thousands of strings in a loop with `+=` (O(n²)) instead of `"".join(parts)` (O(n)).'],
    bestPractices: ['Use `"".join(list_of_strings)` when assembling strings inside loops.'],
    practiceQuestions: ['Check if a string `s` is a palindrome ignoring case and spaces.'],
    interviewQA: [{ q: 'Why is `"".join(parts)` faster than `+` inside a loop?', a: 'Strings are immutable, so repeated `+` allocates and copies a growing string each iteration (O(n²)), whereas `join` allocates once (O(n)).' }],
    relatedTopics: ['Lists and Tuples', 'Dictionaries and Sets'],
  }),
  t('python', {
    slug: 'lists-and-tuples',
    title: 'Lists, Tuples & List Comprehensions',
    difficulty: 'Intermediate',
    readTime: '8 min',
    summary: 'Master mutable Lists, immutable Tuples, slicing, and Pythonic list comprehensions.',
    definition: 'A `list` (`[...]`) is a mutable ordered sequence; a `tuple` (`(...)`) is an immutable ordered sequence usable as dictionary keys.',
    explanation: 'Tuples protect fixed records (like coordinates or DB rows) from accidental modification and use slightly less memory than lists.',
    syntax: 'squares = [x * x for x in range(1, 6) if x % 2 == 1]',
    codeExample: `courses = ["C", "C++", "Java"]
courses.append("Python")
coords = (18.52, 73.85) # immutable tuple
odd_sq = [x * x for x in range(1, 8) if x % 2 == 1]
print(courses, coords, odd_sq)`,
    lineByLine: [{ line: '[x * x for x in ... if ...]', explain: 'Concise list comprehension filtering and transforming in one pass.' }],
    expectedOutput: "['C', 'C++', 'Java', 'Python'] (18.52, 73.85) [1, 9, 25, 49]",
    realWorld: 'Database query rows returned as tuples and dataset transformations via comprehensions.',
    commonMistakes: ['Writing a 1-element tuple as `(42)`—without a trailing comma `(42,)` it is just an `int`!'],
    bestPractices: ['Prefer list comprehensions over `map(lambda ...)` for clarity; keep nested comprehensions shallow.'],
    practiceQuestions: ['Convert `["  a ", "b  "]` into stripped uppercase strings using a list comprehension.'],
    interviewQA: [{ q: 'Why can a Tuple be a dictionary key while a List cannot?', a: 'Dictionary keys must be hashable (immutable); Lists are mutable and unhashable, whereas Tuples of immutable items are hashable.' }],
    relatedTopics: ['Dictionaries and Sets', 'Object-Oriented Programming'],
  }),
  t('python', {
    slug: 'dictionaries-and-sets',
    title: 'Dictionaries (dict) & Sets (set)',
    difficulty: 'Intermediate',
    readTime: '8 min',
    summary: 'O(1) key-value lookups with `dict` (.get, .items, comprehensions) and unique `set` math.',
    definition: 'A Python `dict` maps hashable keys to values in O(1) average time (preserving insertion order since Python 3.7); a `set` stores unique hashable elements supporting union/intersection.',
    explanation: 'Always read optional keys with `d.get("key", default)` instead of `d["key"]` to avoid `KeyError` crashes.',
    syntax: 'counts[w] = counts.get(w, 0) + 1',
    codeExample: `marks = {"Python": 98, "DSA": 94}
print("SQL marks:", marks.get("SQL", "Not Taken"))
a, b = {"C", "Java", "Python"}, {"Python", "SQL"}
print("Common:", a & b, "| All:", a | b)`,
    lineByLine: [
      { line: 'marks.get("SQL", "Not Taken")', explain: 'Safe lookup returning fallback without KeyError.' },
      { line: 'a & b', explain: 'Set intersection finding courses in both sets.' },
    ],
    expectedOutput: "SQL marks: Not Taken\nCommon: {'Python'} | All: {'C', 'SQL', 'Python', 'Java'}",
    realWorld: 'JSON configs, frequency counters (`collections.Counter`), and deduplicating user emails.',
    commonMistakes: ['Writing `s = {}` expecting an empty set—`{}` creates an empty `dict`! Use `set()`.'],
    bestPractices: ['Use `dict.get()` or `collections.defaultdict` / `Counter` for counting.'],
    practiceQuestions: ['Count character frequencies in `"success"` using a dictionary.'],
    interviewQA: [{ q: 'How do you create an empty set vs an empty dict?', a: '`set()` creates an empty set; `{}` creates an empty dictionary.' }],
    relatedTopics: ['Object-Oriented Programming', 'Classes and Objects'],
  }),
  t('python', {
    slug: 'object-oriented-programming',
    title: 'Object-Oriented Programming in Python',
    difficulty: 'Intermediate',
    readTime: '7 min',
    summary: 'Model domain entities cleanly with Python classes, dunder methods, and @dataclass.',
    definition: 'Python supports full OOP—classes, multiple inheritance, dunder protocols (`__str__`, `__len__`), and `@dataclass`.',
    explanation: 'In Python, "everything is an object"—even integers, functions, and modules! Special double-underscore ("dunder") methods let your classes integrate with `print()`, `len()`, and `+`.',
    syntax: 'from dataclasses import dataclass',
    codeExample: `from dataclasses import dataclass

@dataclass
class Course:
    name: str
    weeks: int

print(Course("Python Mastery", 10))`,
    lineByLine: [{ line: '@dataclass', explain: 'Auto-generates `__init__`, `__repr__`, and `__eq__` cleanly.' }],
    expectedOutput: "Course(name='Python Mastery', weeks=10)",
    realWorld: 'Data models, Pydantic configs, and API DTOs.',
    commonMistakes: ['Using mutable defaults inside `@dataclass` without `field(default_factory=list)`.'],
    bestPractices: ['Use `@dataclass` for data-heavy model classes instead of writing repetitive `__init__` and `__repr__`.'],
    practiceQuestions: ['Create a `@dataclass` `Student` with `name`, `roll`, and a default empty `tags` list via `field(default_factory=list)`.'],
    interviewQA: [{ q: 'What are dunder (magic) methods in Python?', a: 'Special double-underscore methods like `__init__`, `__str__`, `__repr__`, and `__len__` that Python invokes on built-in operations.' }],
    relatedTopics: ['Classes and Objects', 'Constructors'],
  }),
  t('python', {
    slug: 'classes-and-objects',
    title: 'Classes, Objects & `self`',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'Define classes, distinguish class attributes vs instance attributes, and use `self`.',
    definition: 'A Python `class` defines attributes and methods where `self` explicitly represents the current object instance.',
    explanation: 'Attributes assigned on `self.x` belong to that individual object; attributes declared at class body level are shared across all instances.',
    syntax: 'class Student:\n    institute = "SK Classes"\n    def greet(self): ...',
    codeExample: `class Student:
    institute = "SK Classes"
    def __init__(self, name):
        self.name = name
    def card(self):
        return f"{self.name} @ {self.institute}"

s = Student("Aarav")
print(s.card())`,
    lineByLine: [{ line: 'self.name = name', explain: 'Stores unique per-instance name.' }],
    expectedOutput: 'Aarav @ SK Classes',
    realWorld: 'Custom PyTorch `nn.Module` models and Django ORM models.',
    commonMistakes: ['Forgetting `self` as the first parameter of an instance method—raises `TypeError: takes 0 positional arguments but 1 was given`.'],
    bestPractices: ['Never put mutable lists/dicts as shared class-level attributes unless intentionally shared across every object.'],
    practiceQuestions: ['Add a `@classmethod` or `@staticmethod` helper to `Student`.'],
    interviewQA: [{ q: 'What is the difference between @staticmethod and @classmethod?', a: '@classmethod receives the class `cls` as first argument (useful for factory methods); @staticmethod receives neither `self` nor `cls`.' }],
    relatedTopics: ['Constructors', 'Inheritance'],
  }),
  t('python', {
    slug: 'constructors',
    title: 'Constructors (`__init__` vs `__new__`)',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'Initialize object state in `__init__` and understand `__new__` allocation.',
    definition: '`__init__(self, ...)` is Python’s initializer method called automatically right after `__new__` allocates the instance.',
    explanation: 'Technically `__new__` creates the object and `__init__` initializes its attributes. Use default parameter values for flexible initialization.',
    syntax: 'def __init__(self, name, batch="Morning"): self.name = name; self.batch = batch',
    codeExample: `class Ticket:
    def __init__(self, app_id, course="Full Stack"):
        self.app_id = app_id
        self.course = course

t = Ticket("SKC-2026-00001")
print(t.app_id, "-", t.course)`,
    lineByLine: [{ line: 'def __init__(self, ...)', explain: 'Sets up initial object attributes.' }],
    expectedOutput: 'SKC-2026-00001 - Full Stack',
    realWorld: 'Database session wrappers and ML model classes.',
    commonMistakes: ['Returning a value from `__init__`—`__init__` must return `None` or Python raises TypeError.'],
    bestPractices: ['Keep `__init__` lightweight and avoid slow network calls directly inside constructors.'],
    practiceQuestions: ['Write a class with `__init__` validating `price > 0` and raising `ValueError` otherwise.'],
    interviewQA: [{ q: 'What is the difference between `__new__` and `__init__`?', a: '`__new__` is a static method that allocates and returns the new instance; `__init__` initializes that already-created instance and returns None.' }],
    relatedTopics: ['Inheritance', 'Polymorphism'],
  }),
  t('python', {
    slug: 'inheritance',
    title: 'Inheritance & `super()`',
    difficulty: 'Intermediate',
    readTime: '7 min',
    summary: 'Inherit and extend classes cleanly using `class Child(Parent):` and `super()`.',
    definition: 'Inheritance lets a child class reuse methods/attributes of one or more parent classes using `super()` and MRO (Method Resolution Order).',
    explanation: 'Call `super().__init__(...)` so parent initialization executes properly without hardcoding the parent class name.',
    syntax: 'class Child(Parent):\n    def __init__(self, a, b):\n        super().__init__(a)',
    codeExample: `class User:
    def __init__(self, name):
        self.name = name
    def role(self):
        return "User"

class Mentor(User):
    def role(self):
        return f"{super().role()} -> Mentor ({self.name})"

print(Mentor("SK Sir").role())`,
    lineByLine: [{ line: 'super().role()', explain: 'Calls User.role() cleanly via MRO.' }],
    expectedOutput: 'User -> Mentor (SK Sir)',
    realWorld: 'Custom Python Exceptions (`class AdmissionError(Exception): pass`).',
    commonMistakes: ['Forgetting `super().__init__()` when overriding `__init__` in a subclass.'],
    bestPractices: ['Use `isinstance(obj, Parent)` rather than `type(obj) == Parent` so subclasses work properly.'],
    practiceQuestions: ['Create `Rectangle` and `Square(Rectangle)` using `super().__init__(side, side)`.'],
    interviewQA: [{ q: 'How does Python resolve method conflicts in multiple inheritance?', a: 'Using C3 Linearization Method Resolution Order (MRO), inspectable via `ClassName.mro()`.' }],
    relatedTopics: ['Polymorphism', 'Encapsulation'],
  }),
  t('python', {
    slug: 'polymorphism',
    title: 'Polymorphism & Duck Typing',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'Write flexible polymorphic code via Duck Typing and operator overloading.',
    definition: 'Python practices Duck Typing: "If it walks like a duck and quacks like a duck, it’s a duck"—objects only need the expected method regardless of inheritance.',
    explanation: 'Functions like `len(x)` are polymorphic across `str`, `list`, `dict`, and any custom class implementing `__len__`.',
    syntax: 'for exporter in [PdfExporter(), CsvExporter()]: exporter.export()',
    codeExample: `class PDF:
    def render(self): return "B&W PDF"
class HTML:
    def render(self): return "<h1>HTML</h1>"

for doc in [PDF(), HTML()]:
    print(doc.render())`,
    lineByLine: [{ line: 'doc.render()', explain: 'Works seamlessly across unrelated classes implementing `.render()`.' }],
    expectedOutput: 'B&W PDF\n<h1>HTML</h1>',
    realWorld: 'File-like objects (`io.StringIO`, `open()`) both implement `.read()` and `.write()` seamlessly.',
    commonMistakes: ['Overusing `isinstance()` checks when Duck Typing already handles it.'],
    bestPractices: ['Use `typing.Protocol` when combining Duck Typing with static type checking.'],
    practiceQuestions: ['Implement `__len__` on a custom `Playlist` class so `len(playlist)` works.'],
    interviewQA: [{ q: 'What is Duck Typing in Python?', a: 'Determining compatibility by the presence of required methods/attributes at runtime rather than explicit inheritance.' }],
    relatedTopics: ['Encapsulation', 'Abstraction'],
  }),
  t('python', {
    slug: 'encapsulation',
    title: 'Encapsulation (`_protected`, `__private` & `@property`)',
    difficulty: 'Intermediate',
    readTime: '7 min',
    summary: 'Use `@property` getters/setters and name mangling conventions for clean state protection.',
    definition: 'Python encapsulates attributes using single underscore `_internal` (convention), double underscore `__mangled` (name mangling), and `@property` validation.',
    explanation: 'With `@property`, callers read `acc.balance` like a plain attribute while `@balance.setter` enforces validation rules underneath!',
    syntax: '@property\ndef balance(self): return self._balance',
    codeExample: `class Wallet:
    def __init__(self, amount=0):
        self._balance = amount

    @property
    def balance(self):
        return self._balance

    @balance.setter
    def balance(self, val):
        if val < 0: raise ValueError("Balance cannot be negative")
        self._balance = val

w = Wallet(500)
w.balance = 750
print("Balance:", w.balance)`,
    lineByLine: [{ line: '@balance.setter', explain: 'Intercepts `w.balance = ...` assignments with validation.' }],
    expectedOutput: 'Balance: 750',
    realWorld: 'Model properties that later gain validation without breaking callers.',
    commonMistakes: ['Assigning `self.balance = ...` inside `@balance.setter`—causes infinite recursion! Always write `self._balance = ...`.'],
    bestPractices: ['Start with simple attributes and add `@property` only when validation/computed logic is needed.'],
    practiceQuestions: ['Add a read-only `@property` `area` to a `Circle` class.'],
    interviewQA: [{ q: 'How does double underscore `__var` behave in Python classes?', a: 'Python performs name mangling, renaming `__var` to `_ClassName__var` to avoid accidental collision in subclasses.' }],
    relatedTopics: ['Abstraction', 'Exception Handling'],
  }),
  t('python', {
    slug: 'abstraction',
    title: 'Abstraction (`abc.ABC` & `@abstractmethod`)',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'Enforce abstract contracts in Python using the built-in `abc` module.',
    definition: 'Python’s `abc` (Abstract Base Classes) module prevents instantiating base classes and requires subclasses to implement `@abstractmethod` methods.',
    explanation: 'Inheriting from `ABC` guarantees missing implementations fail loudly at instantiation time instead of deep in production.',
    syntax: 'from abc import ABC, abstractmethod',
    codeExample: `from abc import ABC, abstractmethod

class Notifier(ABC):
    @abstractmethod
    def send(self, msg: str) -> None: pass

class WhatsApp(Notifier):
    def send(self, msg: str) -> None:
        print("WhatsApp:", msg)

WhatsApp().send("Welcome to SK Classes!")`,
    lineByLine: [{ line: '@abstractmethod', explain: 'Subclasses cannot be instantiated unless they implement `send`.' }],
    expectedOutput: 'WhatsApp: Welcome to SK Classes!',
    realWorld: 'Plugin architectures, Scikit-Learn `BaseEstimator`, and storage drivers.',
    commonMistakes: ['Forgetting to inherit from `ABC`—without `ABC`, `@abstractmethod` is not enforced!'],
    bestPractices: ['Use `ABC` for shared base contracts or `typing.Protocol` for structural interfaces.'],
    practiceQuestions: ['Try instantiating `Notifier()` directly to verify Python raises `TypeError`.'],
    interviewQA: [{ q: 'What happens if a subclass fails to implement an @abstractmethod?', a: 'Instantiating that subclass raises `TypeError: Can\'t instantiate abstract class ...`.' }],
    relatedTopics: ['Exception Handling', 'File Handling'],
  }),
  t('python', {
    slug: 'exception-handling',
    title: 'Exception Handling (`try`, `except`, `else`, `finally`, `raise`)',
    difficulty: 'Intermediate',
    readTime: '7 min',
    summary: 'Catch specific exceptions cleanly and raise custom errors in Python.',
    definition: 'Python uses `try / except / else / finally` to intercept errors, run success-only code in `else`, and clean up in `finally`.',
    explanation: 'Always catch specific exceptions (`ValueError`, `ZeroDivisionError`)—never write bare `except:` which swallows `KeyboardInterrupt`!',
    syntax: 'try: ... except ValueError as e: ... finally: ...',
    codeExample: `def safe_divide(a, b):
    try:
        res = a / b
    except ZeroDivisionError:
        return "Cannot divide by zero"
    else:
        return res

print(safe_divide(10, 2), "|", safe_divide(10, 0))`,
    lineByLine: [{ line: 'else:', explain: 'Runs only when the `try` block raised zero exceptions.' }],
    expectedOutput: '5.0 | Cannot divide by zero',
    realWorld: 'API input parsing, file retries, and database rollback handlers.',
    commonMistakes: ['Writing bare `except:` or `except Exception: pass` hiding real bugs.'],
    bestPractices: ['Keep `try` blocks tiny and catch the narrowest exception type.'],
    practiceQuestions: ['Define `class InsufficientFundsError(Exception): pass` and raise it when withdrawing more than balance.'],
    interviewQA: [{ q: 'Why should you avoid bare `except:` in Python?', a: 'Bare `except:` catches `SystemExit` and `KeyboardInterrupt` (Ctrl+C), making programs hard to stop and hiding bugs.' }],
    relatedTopics: ['File Handling', 'Modules and Packages'],
  }),
  t('python', {
    slug: 'file-handling',
    title: 'File Handling (`with open`, CSV & JSON)',
    difficulty: 'Beginner',
    readTime: '7 min',
    summary: 'Read and write text/JSON files safely using `with open(...)` context managers.',
    definition: 'Context managers (`with open(...) as f:`) guarantee files flush and close automatically even if an exception occurs.',
    explanation: 'Always specify `encoding="utf-8"` for cross-platform safety across Windows and Linux.',
    syntax: 'with open("data.txt", "r", encoding="utf-8") as f: text = f.read()',
    codeExample: `import json
record = {"institute": "SK Classes", "course": "Python"}
serialized = json.dumps(record, indent=2)
print(serialized)`,
    lineByLine: [{ line: 'json.dumps(record, indent=2)', explain: 'Converts Python dict into pretty-printed JSON string.' }],
    expectedOutput: '{\n  "institute": "SK Classes",\n  "course": "Python"\n}',
    realWorld: 'Config loaders, log analyzers, and ETL data scripts.',
    commonMistakes: ['Calling `open()` without `with`, leaving file descriptors leaking on errors.'],
    bestPractices: ['Always use `with open(..., encoding="utf-8")` and `pathlib.Path` for paths.'],
    practiceQuestions: ['Write a script reading lines from a file with `with open(...)` and counting non-empty lines.'],
    interviewQA: [{ q: 'How does the `with` statement work internally?', a: 'It calls `__enter__()` on entry and guarantees `__exit__()` runs when leaving the block, closing files/locks safely.' }],
    relatedTopics: ['Modules and Packages', 'Libraries and Frameworks'],
  }),
  t('python', {
    slug: 'modules-and-packages',
    title: 'Modules, Packages & `if __name__ == "__main__"`',
    difficulty: 'Intermediate',
    readTime: '7 min',
    summary: 'Organize multi-file Python codebases and guard runnable entry points.',
    definition: 'Any `.py` file is a module; a directory of modules (with `__init__.py`) is a package.',
    explanation: 'Wrapping script execution inside `if __name__ == "__main__":` lets a file be both imported for its functions AND run directly from the CLI.',
    syntax: 'if __name__ == "__main__":\n    main()',
    codeExample: `def add(a, b):
    return a + b

if __name__ == "__main__":
    print("Running directly:", add(3, 4))`,
    lineByLine: [{ line: '__name__ == "__main__"', explain: 'True only when executed directly, False when imported.' }],
    expectedOutput: 'Running directly: 7',
    realWorld: 'Every reusable Python CLI tool and test suite relies on `__name__ == "__main__"`.',
    commonMistakes: ['Using `from math import *`, polluting your namespace and hiding where names come from.'],
    bestPractices: ['Use explicit imports (`from math import sqrt`) and `if __name__ == "__main__":`.'],
    practiceQuestions: ['Split `helpers.py` and `main.py` and import `greet` cleanly.'],
    interviewQA: [{ q: 'What is `if __name__ == "__main__"` for?', a: 'It prevents script/test code from executing automatically when the file is imported as a module by another script.' }],
    relatedTopics: ['Libraries and Frameworks', 'Advanced Concepts'],
  }),
  t('python', {
    slug: 'libraries-and-frameworks',
    title: 'Python Libraries & Frameworks',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'Explore Python’s powerhouse ecosystem: Django, FastAPI, NumPy, Pandas, Scikit-Learn, PyTorch.',
    definition: 'Python’s ecosystem spans web backends (Django, FastAPI, Flask), data/ML (NumPy, Pandas, Scikit-Learn, PyTorch), and automation (Playwright, Pytest).',
    explanation: 'Choose FastAPI for async typed REST APIs, Django for full-featured admin/auth backends, and Pandas/Scikit-Learn for analytics and machine learning.',
    syntax: '# pip install fastapi uvicorn pandas scikit-learn',
    codeExample: `ecosystem = {
    "Web": ["FastAPI", "Django", "Flask"],
    "Data": ["NumPy", "Pandas", "Matplotlib"],
    "ML/AI": ["Scikit-Learn", "PyTorch"]
}
for area, libs in ecosystem.items():
    print(f"{area}: {', '.join(libs)}")`,
    lineByLine: [{ line: '", ".join(libs)', explain: 'Formats each domain’s libraries cleanly.' }],
    expectedOutput: 'Web: FastAPI, Django, Flask\nData: NumPy, Pandas, Matplotlib\nML/AI: Scikit-Learn, PyTorch',
    realWorld: 'AI startups, fintech APIs, and research labs build end-to-end systems with these libraries.',
    commonMistakes: ['Jumping into PyTorch/Django before mastering Python lists, dicts, functions, and OOP.'],
    bestPractices: ['Pin dependency versions in `requirements.txt` (`pip freeze > requirements.txt`).'],
    practiceQuestions: ['Compare when to choose FastAPI vs Django for a new project.'],
    interviewQA: [{ q: 'Why is FastAPI popular for modern Python microservices?', a: 'Native `async/await` speed, Pydantic runtime validation via type hints, and automatic Swagger/OpenAPI docs.' }],
    relatedTopics: ['Advanced Concepts', 'Real-World Applications'],
  }),
  t('python', {
    slug: 'advanced-concepts',
    title: 'Advanced Python (Decorators, Generators & Asyncio)',
    difficulty: 'Advanced',
    readTime: '9 min',
    summary: 'Write memory-efficient `yield` generators, `@wraps` decorators, and async coroutines.',
    definition: 'Decorators wrap functions to extend behavior cleanly; generators produce values lazily on demand via `yield` using O(1) memory.',
    explanation: 'Processing a 10-million-line log with a generator `(line for line in f)` uses negligible RAM compared to loading a 10M-item list!',
    syntax: 'def gen(n):\n    for i in range(n): yield i * i',
    codeExample: `def timer_badge(fn):
    def wrapper(*args, **kwargs):
        print(f"[LOG] Running {fn.__name__}")
        return fn(*args, **kwargs)
    return wrapper

@timer_badge
def squares(n):
    return list(i * i for i in range(1, n + 1))

print(squares(4))`,
    lineByLine: [
      { line: '@timer_badge', explain: 'Syntactic sugar for `squares = timer_badge(squares)`.' },
      { line: '(i * i for i in ...)', explain: 'Generator expression yielding squares lazily.' },
    ],
    expectedOutput: '[LOG] Running squares\n[1, 4, 9, 16]',
    realWorld: 'Flask/FastAPI `@app.get("/...")` routes, `@lru_cache` memoization, and streaming datasets.',
    commonMistakes: ['Re-iterating a consumed generator—generators exhaust after one pass.'],
    bestPractices: ['Use `functools.wraps(fn)` inside decorators to preserve function names and docstrings.'],
    practiceQuestions: ['Write a Fibonacci generator `fib(limit)` using `yield`.'],
    interviewQA: [{ q: 'What is the difference between `return` and `yield`?', a: '`return` terminates a function and returns one value; `yield` suspends function state and produces values lazily one-by-one.' }],
    relatedTopics: ['Real-World Applications', 'Best Practices'],
  }),
  t('python', {
    slug: 'real-world-applications',
    title: 'Real-World Applications of Python',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'AI/LLMs, Data Engineering, Backend APIs, DevOps Automation, and Testing.',
    definition: 'Python dominates machine learning, data science, backend APIs, cybersecurity scripting, and automated QA testing.',
    explanation: 'Teams use Python to train models, scrape/clean datasets, automate cloud deployments, and serve FastAPI inference endpoints.',
    syntax: '# Automated batch data cleaning pipeline',
    codeExample: `emails = ["  RIYA@GMAIL.COM ", "aarav@sk.com", "RIYA@GMAIL.COM"]
cleaned = sorted({e.strip().lower() for e in emails})
print("Unique cleaned emails:", cleaned)`,
    lineByLine: [{ line: '{e.strip().lower() for e in emails}', explain: 'Set comprehension normalizes and deduplicates in one line.' }],
    expectedOutput: "Unique cleaned emails: ['aarav@sk.com', 'riya@gmail.com']",
    realWorld: 'CRM data deduplication and ETL pipelines.',
    commonMistakes: ['Skipping `.strip().lower()` normalization before deduplicating emails.'],
    bestPractices: ['Combine set/dict comprehensions with `pathlib` and `logging` for crisp automation scripts.'],
    practiceQuestions: ['Normalize a messy list of student names into Title Case without duplicates.'],
    interviewQA: [{ q: 'Why is Python dominant in AI/ML despite being slower than C++?', a: 'Heavy tensor math inside NumPy/PyTorch executes in optimized C/CUDA kernels underneath while Python provides fast, readable orchestration.' }],
    relatedTopics: ['Best Practices', 'Interview Questions'],
  }),
  t('python', {
    slug: 'best-practices',
    title: 'Pythonic Best Practices (PEP 8 & Zen of Python)',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'Write idiomatic, clean Python: comprehensions, context managers, f-strings, and `enumerate`.',
    definition: 'Writing "Pythonic" code means leveraging Python’s idioms—readability, simplicity, `with`, comprehensions, and clear exceptions.',
    explanation: 'Run `import this` in Python to read Tim Peters’ "Zen of Python": "Simple is better than complex. Readability counts."',
    syntax: 'if item in valid_set: ...',
    codeExample: `names = ["Aarav", "Riya"]
scores = [92, 97]
for name, score in zip(names, scores):
    print(f"{name}: {score}")`,
    lineByLine: [{ line: 'zip(names, scores)', explain: 'Pairs parallel lists cleanly without `range(len(names))`.' }],
    expectedOutput: 'Aarav: 92\nRiya: 97',
    realWorld: 'Code reviews at Python shops look specifically for `zip`, `enumerate`, `with`, and clean docstrings.',
    commonMistakes: ['Writing C-style `for i in range(len(arr)):` when `for x in arr:` or `enumerate` works directly.'],
    bestPractices: ['Use `ruff` or `black` + `flake8` to enforce clean formatting automatically.'],
    practiceQuestions: ['Refactor a `range(len(items))` loop to use `enumerate()`.'],
    interviewQA: [{ q: 'What is EAFP vs LBYL in Python?', a: 'EAFP ("Easier to Ask for Forgiveness than Permission") tries an operation inside `try/except`; LBYL ("Look Before You Leap") checks preconditions with `if` first. Python idioms often prefer EAFP.' }],
    relatedTopics: ['Interview Questions', 'Practical Projects'],
  }),
  t('python', {
    slug: 'interview-questions',
    title: 'Python Interview Questions & Answers',
    difficulty: 'Intermediate',
    readTime: '9 min',
    summary: 'Master GIL, shallow vs deep copy, memory management, decorators, and generators.',
    definition: 'Python interviews probe CPython internals (GIL, reference counting), mutability, comprehensions, and standard library fluency.',
    explanation: 'Understand why the Global Interpreter Lock (GIL) limits CPU-bound multithreading in CPython and when to use `multiprocessing` vs `asyncio`.',
    syntax: 'import copy; deep = copy.deepcopy(nested)',
    codeExample: `import copy
a = [[1, 2], [3, 4]]
shallow = a.copy()
deep = copy.deepcopy(a)
shallow[0][0] = 99
print("Original affected by shallow:", a[0][0], "| Deep untouched:", deep[0][0])`,
    lineByLine: [{ line: 'copy.deepcopy(a)', explain: 'Recursively copies nested lists so mutations stay isolated.' }],
    expectedOutput: 'Original affected by shallow: 99 | Deep untouched: 1',
    realWorld: 'Avoiding shared-reference bugs in nested configs or DP matrices.',
    commonMistakes: ['Writing `matrix = [[0]*3]*3`—every row references the SAME inner list! Use `[[0]*3 for _ in range(3)]`.'],
    bestPractices: ['Always build 2D lists with `[[0]*cols for _ in range(rows)]`.'],
    practiceQuestions: ['Explain why `[[0]*3]*3` breaks when you set `grid[0][0] = 1`.'],
    interviewQA: [
      { q: 'What is the GIL (Global Interpreter Lock)?', a: 'A mutex in CPython allowing only one thread to execute Python bytecode at a time per process; use `multiprocessing` for CPU-bound parallelism and `asyncio`/threads for I/O-bound concurrency.' },
      { q: 'What is the difference between shallow copy and deep copy?', a: 'Shallow copy duplicates only the outer container (nested objects share references); deep copy recursively clones all nested objects.' },
    ],
    relatedTopics: ['Practical Projects', 'Machine Learning Introduction'],
  }),
  t('python', {
    slug: 'practical-projects',
    title: 'Python Practical Projects',
    difficulty: 'Intermediate',
    readTime: '9 min',
    summary: 'Build a CLI Expense Tracker, Password Strength Checker, and JSON Student Manager.',
    definition: 'Practical Python projects combine file I/O, dictionaries, OOP/dataclasses, and exception handling.',
    explanation: 'Build a clean Student Grade Analyzer computing class average, topper, and pass rate from structured records.',
    syntax: 'topper = max(students, key=lambda s: s["marks"])',
    codeExample: `students = [
    {"name": "Aarav", "marks": 91},
    {"name": "Riya", "marks": 97},
    {"name": "Kabir", "marks": 84},
]
topper = max(students, key=lambda s: s["marks"])
avg = sum(s["marks"] for s in students) / len(students)
print(f"Topper: {topper['name']} ({topper['marks']}) | Avg: {avg:.1f}")`,
    lineByLine: [{ line: 'max(students, key=lambda s: s["marks"])', explain: 'Finds the dictionary with the highest marks cleanly.' }],
    expectedOutput: 'Topper: Riya (97) | Avg: 90.7',
    realWorld: 'Academic analytics scripts and automated grading tools.',
    commonMistakes: ['Calling `max([])` on an empty list without `default=None`.'],
    bestPractices: ['Add `json` save/load persistence and unit tests with `pytest`.'],
    practiceQuestions: ['Extend this script to export a summary report to `report.json`.'],
    interviewQA: [{ q: 'How do you find the top-3 records in a Python list efficiently?', a: 'Use `heapq.nlargest(3, items, key=...)` for O(n log 3) time instead of sorting the entire list in O(n log n).' }],
    relatedTopics: ['Machine Learning Introduction', 'Data Science Introduction'],
  }),
];

const mlTopics = [
  t('python', {
    slug: 'introduction',
    title: 'Introduction to Machine Learning',
    difficulty: 'Beginner',
    readTime: '7 min',
    summary: 'Understand how ML models learn patterns from data instead of hardcoded if/else rules.',
    definition: 'Machine Learning (ML) is a subfield of AI where algorithms learn statistical patterns from historical data to make predictions or decisions on unseen data.',
    explanation: 'Traditional programming takes `Rules + Data -> Output`; Machine Learning takes `Data + Output -> Learned Rules (Model)`. ML splits broadly into Supervised Learning (labeled data), Unsupervised Learning (unlabeled patterns), and Reinforcement Learning (rewards).',
    syntax: 'model.fit(X_train, y_train); preds = model.predict(X_test)',
    codeExample: `# Conceptual Linear Predictor: salary = w * experience + b
w, b = 12000, 30000
for yrs in [1, 3, 5]:
    print(f"{yrs} yrs -> Predicted Salary: INR {w * yrs + b}")`,
    lineByLine: [{ line: 'w * yrs + b', explain: 'Parameters weight (w) and bias (b) learned from training data.' }],
    expectedOutput: '1 yrs -> Predicted Salary: INR 42000\n3 yrs -> Predicted Salary: INR 66000\n5 yrs -> Predicted Salary: INR 90000',
    realWorld: 'Spam filters, Netflix recommendations, fraud detection, and medical imaging.',
    commonMistakes: ['Evaluating model accuracy on the same training data it memorized instead of a held-out test set.'],
    bestPractices: ['Always perform `train_test_split` BEFORE fitting scalers or models to avoid data leakage.'],
    practiceQuestions: ['Classify 3 real-world problems into Regression, Classification, or Clustering.'],
    interviewQA: [{ q: 'What is the difference between AI, Machine Learning, and Deep Learning?', a: 'AI is the broad field of intelligent machines; ML is AI that learns from data; Deep Learning is ML using multi-layer neural networks.' }],
    relatedTopics: ['History and Features', 'Supervised vs Unsupervised'],
  }),
  t('python', {
    slug: 'history-and-features',
    title: 'History & Key Paradigms of Machine Learning',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'From perceptrons and SVMs to ensemble trees (XGBoost) and modern Transformers.',
    definition: 'ML evolved from Arthur Samuel’s 1959 checkers program through decision trees, SVMs, gradient boosting, and deep neural architectures.',
    explanation: 'While Deep Learning excels on images, audio, and text, classical ML (XGBoost, LightGBM, Random Forest) still dominates structured tabular business data.',
    syntax: '# Classical Tabular ML: Scikit-Learn / XGBoost | Deep Learning: PyTorch',
    codeExample: `paradigms = {
    "Supervised": "Labeled inputs (Price prediction, Spam)",
    "Unsupervised": "Unlabeled groups (Customer segments)",
    "Reinforcement": "Trial & reward (Robotics, Game AI)",
}
for k, v in paradigms.items():
    print(f"{k}: {v}")`,
    lineByLine: [{ line: 'paradigms', explain: 'Maps the 3 core ML learning paradigms.' }],
    expectedOutput: 'Supervised: Labeled inputs (Price prediction, Spam)\nUnsupervised: Unlabeled groups (Customer segments)\nReinforcement: Trial & reward (Robotics, Game AI)',
    realWorld: 'Banks use Gradient Boosted Trees for credit scoring and Transformers for document understanding.',
    commonMistakes: ['Jumping straight to a huge neural network when Logistic Regression or Random Forest solves a small tabular dataset faster and more reliably.'],
    bestPractices: ['Always start with a simple baseline model first (Linear/Logistic Regression).'],
    practiceQuestions: ['Explain why interpretable baselines matter in healthcare/finance ML.'],
    interviewQA: [{ q: 'Why do Gradient Boosted Trees often beat Deep Learning on tabular data?', a: 'Tabular datasets have mixed feature scales, irregular decision boundaries, and smaller sample sizes where tree splits excel without massive data.' }],
    relatedTopics: ['Installation and Setup', 'First ML Program'],
  }),
  t('python', {
    slug: 'installation-and-setup',
    title: 'Installation & Setup (Scikit-Learn, NumPy, Jupyter)',
    difficulty: 'Beginner',
    readTime: '5 min',
    summary: 'Set up Python ML environment with scikit-learn, numpy, pandas, and Jupyter.',
    definition: 'A standard Python ML environment installs `numpy`, `pandas`, `scikit-learn`, and `matplotlib` inside an isolated `.venv`.',
    explanation: 'Scikit-Learn provides unified `.fit()`, `.predict()`, and `.score()` APIs across dozens of classical ML algorithms.',
    syntax: 'pip install numpy pandas scikit-learn matplotlib jupyter',
    codeExample: `# Scikit-Learn unified estimator workflow:
# 1. split -> 2. fit(X_train, y_train) -> 3. predict(X_test) -> 4. score
steps = ["Split Data", "Preprocess", "Train Model", "Evaluate Test Set"]
print(" -> ".join(steps))`,
    lineByLine: [{ line: 'steps', explain: 'Standard end-to-end Scikit-Learn pipeline.' }],
    expectedOutput: 'Split Data -> Preprocess -> Train Model -> Evaluate Test Set',
    realWorld: 'Google Colab and JupyterLab are standard notebooks for ML experimentation.',
    commonMistakes: ['Fitting `StandardScaler` on the entire dataset before train/test split (data leakage).'],
    bestPractices: ['Wrap preprocessing + model inside `sklearn.pipeline.Pipeline` to guarantee zero leakage.'],
    practiceQuestions: ['Explain why `Pipeline` prevents preprocessing data leakage during cross-validation.'],
    interviewQA: [{ q: 'What is data leakage in Machine Learning?', a: 'When information from the validation/test set leaks into training (e.g., computing scaling mean/std across all rows before splitting), inflating test scores unrealistically.' }],
    relatedTopics: ['First ML Program (Hello World)', 'Linear Regression'],
  }),
  t('python', {
    slug: 'hello-world',
    title: 'First ML Program (Study Hours -> Exam Score)',
    difficulty: 'Beginner',
    readTime: '7 min',
    summary: 'Build a complete linear regression predictor from scratch in pure Python.',
    definition: 'Training a first ML model finds parameters minimizing prediction error (Mean Squared Error) on training samples.',
    explanation: 'Even without external packages, you can implement Ordinary Least Squares slope & intercept in 10 lines of Python!',
    syntax: 'slope = sum((x-mx)*(y-my)) / sum((x-mx)**2)',
    codeExample: `hours = [1, 2, 3, 4, 5]
scores = [45, 55, 65, 75, 85]
mx, my = sum(hours)/len(hours), sum(scores)/len(scores)
w = sum((x-mx)*(y-my) for x, y in zip(hours, scores)) / sum((x-mx)**2 for x in hours)
b = my - w * mx
print(f"Learned: y = {w:.1f}x + {b:.1f} | Predict 6h: {w*6 + b:.1f}")`,
    lineByLine: [
      { line: 'w = ...', explain: 'Computes optimal slope minimizing squared residuals.' },
      { line: 'b = my - w * mx', explain: 'Computes intercept passing through `(mx, my)`.' },
    ],
    expectedOutput: 'Learned: y = 10.0x + 35.0 | Predict 6h: 95.0',
    realWorld: 'Forecasting sales from ad spend or predicting house prices from square footage.',
    commonMistakes: ['Extrapolating far outside the training domain (e.g., predicting 200% for 20 hours).'],
    bestPractices: ['Always visualize residuals and check R² score on unseen test samples.'],
    practiceQuestions: ['Compute the Mean Squared Error (MSE) of predictions on the dataset above.'],
    interviewQA: [{ q: 'Why do we square errors in MSE instead of taking raw differences?', a: 'Squaring keeps positive and negative errors from canceling out, penalizes large outliers more heavily, and makes the loss smoothly differentiable.' }],
    relatedTopics: ['Linear & Logistic Regression', 'Trees & Clustering'],
  }),
  t('python', {
    slug: 'regression-and-classification',
    title: 'Regression, Classification & Decision Trees',
    difficulty: 'Intermediate',
    readTime: '8 min',
    summary: 'Contrast continuous Regression vs discrete Classification, Sigmoid, and Tree splits.',
    definition: 'Regression predicts continuous numbers (house price), while Classification predicts discrete categories (spam vs ham, pass vs fail).',
    explanation: 'Logistic Regression applies the Sigmoid function `1 / (1 + e^-z)` to map linear scores into probabilities `[0, 1]`. Decision Trees split features using Gini Impurity or Entropy.',
    syntax: 'prob = 1 / (1 + math.exp(-z))',
    codeExample: `import math
def sigmoid(z):
    return 1 / (1 + math.exp(-z))

for z in [-2, 0, 2]:
    p = sigmoid(z)
    print(f"z={z:2d} -> prob={p:.3f} -> class={1 if p >= 0.5 else 0}")`,
    lineByLine: [{ line: '1 / (1 + math.exp(-z))', explain: 'Squashes any real number smoothly into `(0, 1)` probability.' }],
    expectedOutput: 'z=-2 -> prob=0.119 -> class=0\nz= 0 -> prob=0.500 -> class=1\nz= 2 -> prob=0.881 -> class=1',
    realWorld: 'Medical diagnosis risk probabilities, churn prediction, and fraud scoring.',
    commonMistakes: ['Calling "Logistic Regression" a regression model—despite its name, it is a binary/multiclass classification algorithm!'],
    bestPractices: ['Tune the decision threshold (not always 0.5) based on Precision vs Recall business costs.'],
    practiceQuestions: ['Explain when lowering the classification threshold from 0.5 to 0.3 makes sense (e.g. cancer screening).'],
    interviewQA: [{ q: 'What is the difference between Gini Impurity and Entropy in Decision Trees?', a: 'Both measure node impurity; Gini is faster to compute (no log) and default in Scikit-Learn, while Entropy uses information gain.' }],
    relatedTopics: ['Clustering & Unsupervised ML', 'Evaluation Metrics'],
  }),
  t('python', {
    slug: 'clustering-and-evaluation',
    title: 'Clustering (K-Means), Cross-Validation & Metrics',
    difficulty: 'Intermediate',
    readTime: '9 min',
    summary: 'Master K-Means, Overfitting vs Underfitting, Bias-Variance, Precision/Recall/F1.',
    definition: 'K-Means groups unlabeled data into `k` clusters around nearest centroids; evaluation metrics (Precision, Recall, F1, RMSE, R²) measure generalization on unseen data.',
    explanation: 'Accuracy alone misleads on imbalanced datasets (e.g., 99% non-fraud means predicting "not fraud" always gets 99% accuracy with 0% fraud recall!). Use Precision, Recall, F1, and ROC-AUC.',
    syntax: 'f1 = 2 * (precision * recall) / (precision + recall)',
    codeExample: `tp, fp, fn = 45, 5, 10
precision = tp / (tp + fp)
recall = tp / (tp + fn)
f1 = 2 * precision * recall / (precision + recall)
print(f"Precision={precision:.2f}, Recall={recall:.2f}, F1={f1:.2f}")`,
    lineByLine: [
      { line: 'precision = tp / (tp + fp)', explain: 'Out of predicted positives, how many were truly positive.' },
      { line: 'recall = tp / (tp + fn)', explain: 'Out of actual positives, how many did we catch.' },
    ],
    expectedOutput: 'Precision=0.90, Recall=0.82, F1=0.86',
    realWorld: 'Customer segmentation (K-Means) and fraud/spam detection (Precision/Recall/F1).',
    commonMistakes: ['Using Accuracy on highly imbalanced binary datasets.'],
    bestPractices: ['Use Stratified K-Fold Cross-Validation for imbalanced classification datasets.'],
    practiceQuestions: ['Explain how the Elbow Method chooses `k` in K-Means clustering.'],
    interviewQA: [
      { q: 'Explain the Bias-Variance Tradeoff.', a: 'High bias = underfitting (model too simple, misses patterns); high variance = overfitting (memorizes training noise, fails on test data). Regularization and ensembling balance both.' },
    ],
    relatedTopics: ['Real-World Applications', 'Best Practices'],
  }),
  t('python', {
    slug: 'real-world-applications',
    title: 'Real-World Applications of Machine Learning',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'Recommendation systems, fraud detection, NLP chatbots, and predictive maintenance.',
    definition: 'Production ML embeds trained models into APIs and streaming pipelines with continuous monitoring for data drift.',
    explanation: 'Deploying a model (`joblib`/ONNX + FastAPI) is only half the work—production teams monitor feature distributions and retrain when accuracy drifts.',
    syntax: '# Feature store -> Model API -> Drift Monitor',
    codeExample: `def cosine_sim(a, b):
    dot = sum(x*y for x, y in zip(a, b))
    na = sum(x*x for x in a) ** 0.5
    nb = sum(y*y for y in b) ** 0.5
    return dot / (na * nb)

print("User-course match:", round(cosine_sim([1, 1, 0], [1, 0.8, 0.2]), 3))`,
    lineByLine: [{ line: 'cosine_sim', explain: 'Measures vector similarity for recommendations and semantic search.' }],
    expectedOutput: 'User-course match: 0.962',
    realWorld: 'Course recommendations, RAG vector search, and e-commerce "Customers also bought".',
    commonMistakes: ['Deploying a model once and never monitoring feature drift in production.'],
    bestPractices: ['Version both training datasets and model artifacts (MLflow / DVC).'],
    practiceQuestions: ['Describe an end-to-end architecture for a Student Dropout Early-Warning ML model.'],
    interviewQA: [{ q: 'What is concept drift vs data drift?', a: 'Data drift means input feature distributions shift over time; concept drift means the underlying relationship between features and target changes.' }],
    relatedTopics: ['Best Practices', 'Interview Questions'],
  }),
  t('python', {
    slug: 'best-practices',
    title: 'Machine Learning Best Practices',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'Prevent data leakage, seed randomness, use Pipelines, and start with simple baselines.',
    definition: 'Reliable ML engineering enforces reproducibility (`random_state`), leak-free pipelines, and domain-aligned metrics.',
    explanation: 'Fix random seeds, log every experiment’s hyperparameters, and inspect error cases manually.',
    syntax: 'train_test_split(X, y, test_size=0.2, random_state=42, stratify=y)',
    codeExample: `print("ML Checklist: 1) Stratified Split 2) Pipeline 3) Baseline 4) Error Analysis")`,
    lineByLine: [{ line: 'stratify=y', explain: 'Preserves class ratios across train and test splits.' }],
    expectedOutput: 'ML Checklist: 1) Stratified Split 2) Pipeline 3) Baseline 4) Error Analysis',
    realWorld: 'Kaggle winners and production ML teams follow strict validation discipline.',
    commonMistakes: ['Tuning hyperparameters repeatedly on the test set instead of a validation set / cross-validation.'],
    bestPractices: ['Reserve the test set for ONE final unbiased evaluation.'],
    practiceQuestions: ['Explain why a 3-way split (Train / Validation / Test) is used when tuning models.'],
    interviewQA: [{ q: 'How do you handle missing values and categorical columns cleanly in Scikit-Learn?', a: 'Use `ColumnTransformer` combining `SimpleImputer` + `StandardScaler` for numeric columns and `OneHotEncoder(handle_unknown="ignore")` for categorical columns.' }],
    relatedTopics: ['Interview Questions', 'Practical Projects'],
  }),
  t('python', {
    slug: 'interview-questions',
    title: 'Machine Learning Interview Questions & Answers',
    difficulty: 'Intermediate',
    readTime: '8 min',
    summary: 'L1 vs L2 regularization, Bagging vs Boosting, Feature Scaling, and Imbalanced Data.',
    definition: 'ML interviews assess intuition behind algorithms, regularization, scaling sensitivity, and evaluation metrics.',
    explanation: 'Know which models require feature scaling (Linear/Logistic, SVM, KNN, Neural Nets, K-Means) vs which are scale-invariant (Decision Trees, Random Forest, XGBoost).',
    syntax: '# L1 (Lasso) -> sparse weights; L2 (Ridge) -> small smooth weights',
    codeExample: `# Min-Max scaling vs Z-score standardization
vals = [10, 20, 30]
mean = sum(vals) / len(vals)
std = (sum((v - mean)**2 for v in vals) / len(vals)) ** 0.5
print("Z-scores:", [round((v - mean) / std, 2) for v in vals])`,
    lineByLine: [{ line: '(v - mean) / std', explain: 'Centers data at mean 0 and unit variance.' }],
    expectedOutput: 'Z-scores: [-1.22, 0.0, 1.22]',
    realWorld: 'Normalizing salary (INR 50,000) and age (22) onto equal footing for KNN/SVM.',
    commonMistakes: ['Applying KNN or K-Means without scaling features first—large-magnitude features dominate Euclidean distance!'],
    bestPractices: ['Know Bagging (parallel variance reduction: Random Forest) vs Boosting (sequential bias reduction: XGBoost).'],
    practiceQuestions: ['Contrast L1 (Lasso) vs L2 (Ridge) regularization.'],
    interviewQA: [
      { q: 'Which ML algorithms require feature scaling and why?', a: 'Distance-based and gradient-descent models (KNN, K-Means, SVM, Logistic/Linear Regression, Neural Networks) require scaling; tree-based models (Decision Tree, Random Forest, XGBoost) do not.' },
      { q: 'What is the difference between Bagging and Boosting?', a: 'Bagging trains independent models in parallel on bootstrap samples to reduce variance; Boosting trains models sequentially where each corrects errors of the prior one to reduce bias.' },
    ],
    relatedTopics: ['Practical Projects', 'Data Science Introduction'],
  }),
  t('python', {
    slug: 'practical-projects',
    title: 'Machine Learning Practical Projects',
    difficulty: 'Intermediate',
    readTime: '9 min',
    summary: 'Build a Spam Classifier, House Price Predictor, and Student Placement Classifier.',
    definition: 'End-to-end ML projects span data cleaning, feature engineering, baseline modeling, evaluation, and FastAPI deployment.',
    explanation: 'Build a lightweight k-Nearest Neighbors (k=3) classifier in pure Python to cement distance metrics and majority voting.',
    syntax: 'dist = math.hypot(x1 - x2, y1 - y2)',
    codeExample: `import math
train = [([2, 60], "Fail"), ([3, 65], "Fail"), ([7, 85], "Pass"), ([8, 92], "Pass")]
query = [6, 82]
nearest = sorted(train, key=lambda row: math.hypot(row[0][0]-query[0], row[0][1]-query[1]))[:3]
votes = [label for _, label in nearest]
print("Prediction:", max(set(votes), key=votes.count))`,
    lineByLine: [{ line: 'math.hypot(...)', explain: 'Computes Euclidean distance to every training point.' }],
    expectedOutput: 'Prediction: Pass',
    realWorld: 'Prototype classification pipelines before swapping in Scikit-Learn estimators.',
    commonMistakes: ['Choosing even `k` in binary KNN, risking tie votes.'],
    bestPractices: ['Always use odd `k` for binary classification and scale features first.'],
    practiceQuestions: ['Build a Spam vs Ham classifier in Scikit-Learn using `TfidfVectorizer` + `MultinomialNB`.'],
    interviewQA: [{ q: 'Why does KNN become slow on millions of rows at prediction time?', a: 'KNN is a lazy learner with O(n*d) inference cost unless accelerated with KD-Trees, Ball Trees, or approximate nearest neighbor indexes (FAISS).' }],
    relatedTopics: ['Data Science Introduction'],
  }),
];

const dataScienceTopics = [
  t('python', {
    slug: 'introduction',
    title: 'Introduction to Data Science',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'Combine Python, statistics, SQL, and visualization to turn raw data into decisions.',
    definition: 'Data Science extracts actionable insights and predictive value from structured and unstructured data using statistics, programming, and domain expertise.',
    explanation: 'A Data Scientist’s workflow spans: Business Question -> Data Ingestion -> Cleaning -> Exploratory Data Analysis (EDA) -> Modeling -> Storytelling & Dashboards.',
    syntax: '# Ask -> Collect -> Clean -> Explore -> Model -> Communicate',
    codeExample: `pipeline = ["Collect", "Clean", "Explore (EDA)", "Analyze/Model", "Visualize"]
for i, stage in enumerate(pipeline, 1):
    print(f"Stage {i}: {stage}")`,
    lineByLine: [{ line: 'enumerate(pipeline, 1)', explain: 'Prints the 5 sequential Data Science lifecycle stages.' }],
    expectedOutput: 'Stage 1: Collect\nStage 2: Clean\nStage 3: Explore (EDA)\nStage 4: Analyze/Model\nStage 5: Visualize',
    realWorld: 'Product growth analytics, supply-chain forecasting, and A/B testing at Swiggy, Flipkart, and Netflix.',
    commonMistakes: ['Spending 5% time cleaning and jumping straight to charts—garbage in produces garbage out.'],
    bestPractices: ['Spend rigorous effort verifying schema types, duplicates, and missing values first.'],
    practiceQuestions: ['List 3 KPIs a coaching institute like SK Classes should track weekly.'],
    interviewQA: [{ q: 'How does a Data Analyst differ from a Data Scientist and Data Engineer?', a: 'Data Engineers build reliable pipelines/warehouses; Data Analysts answer descriptive/diagnostic questions via SQL & BI; Data Scientists run statistical experiments, predictive models, and deeper inference.' }],
    relatedTopics: ['History and Features', 'NumPy & Vectorization'],
  }),
  t('python', {
    slug: 'history-and-features',
    title: 'History & Core Stack of Data Science',
    difficulty: 'Beginner',
    readTime: '5 min',
    summary: 'How NumPy, Pandas, Jupyter, and SQL transformed analytics from Excel limits to big data.',
    definition: 'Modern Data Science unified Python’s scientific stack (NumPy 2006, Pandas 2008, Jupyter) with SQL warehouses and BI visualization.',
    explanation: 'Excel slows down around 1M rows; Pandas/Polars + SQL + DuckDB process millions of records reproducibly via version-controlled scripts.',
    syntax: 'import numpy as np, pandas as pd',
    codeExample: `tools = {"Arrays": "NumPy", "Tables": "Pandas", "Charts": "Matplotlib/Seaborn", "Queries": "SQL"}
print(tools)`,
    lineByLine: [{ line: 'tools', explain: 'Core 4-pillar Data Science toolkit.' }],
    expectedOutput: "{'Arrays': 'NumPy', 'Tables': 'Pandas', 'Charts': 'Matplotlib/Seaborn', 'Queries': 'SQL'}",
    realWorld: 'Financial modeling, healthcare epidemiology, and SaaS funnel analysis.',
    commonMistakes: ['Ignoring SQL—nearly every Data Science interview and job relies heavily on SQL!'],
    bestPractices: ['Master SQL + Pandas + Statistics together.'],
    practiceQuestions: ['Compare when to aggregate in SQL vs Pandas.'],
    interviewQA: [{ q: 'Why do Data Scientists still rely heavily on SQL?', a: 'Data lives in warehouses (Postgres, BigQuery, Snowflake); filtering and aggregating in SQL avoids pulling gigabytes over the network into Python.' }],
    relatedTopics: ['Installation and Setup', 'NumPy & Vectorization'],
  }),
  t('python', {
    slug: 'installation-and-setup',
    title: 'Installation & Setup (Jupyter, NumPy & Pandas)',
    difficulty: 'Beginner',
    readTime: '5 min',
    summary: 'Install JupyterLab/VS Code Notebooks, NumPy, Pandas, and Seaborn.',
    definition: 'Set up an interactive notebook environment with `jupyterlab`, `numpy`, `pandas`, `matplotlib`, and `seaborn`.',
    explanation: 'Notebooks mix live code cells, tables, charts, and Markdown commentary in one reproducible document.',
    syntax: 'pip install jupyterlab numpy pandas matplotlib seaborn scipy',
    codeExample: `# First data inspection check
dataset = [{"course": "DSA", "fee": 6000}, {"course": "Python", "fee": 5000}]
print("Rows loaded:", len(dataset), "| Avg fee:", sum(r["fee"] for r in dataset) / len(dataset))`,
    lineByLine: [{ line: 'sum(r["fee"] ...) / len(dataset)', explain: 'Quick sanity check on loaded tabular rows.' }],
    expectedOutput: 'Rows loaded: 2 | Avg fee: 5500.0',
    realWorld: 'Interactive EDA reports shared across product and leadership teams.',
    commonMistakes: ['Running notebook cells out of order, leaving hidden stale state.'],
    bestPractices: ['Always click "Restart Kernel & Run All Cells" before sharing a notebook.'],
    practiceQuestions: ['Launch a Jupyter notebook in VS Code and render a markdown + Python cell.'],
    interviewQA: [{ q: 'What is a best practice for keeping Jupyter notebooks reproducible?', a: 'Keep functions in modular `.py` files, pin package versions, and verify Restart & Run All passes top-to-bottom.' }],
    relatedTopics: ['NumPy & Vectorization', 'Pandas & Data Cleaning'],
  }),
  t('python', {
    slug: 'numpy-and-vectorization',
    title: 'NumPy Arrays, Broadcasting & Vectorization',
    difficulty: 'Intermediate',
    readTime: '8 min',
    summary: 'Replace slow Python loops with vectorized C-speed NumPy array math.',
    definition: 'NumPy (`ndarray`) provides fixed-type, contiguous N-dimensional arrays supporting element-wise vectorized arithmetic and broadcasting.',
    explanation: 'Because NumPy runs operations in compiled C loops without Python per-element boxing, vectorized math is often 50x–100x faster than Python `for` loops.',
    syntax: 'arr = np.array([10, 20, 30]); discounted = arr * 0.9',
    codeExample: `# Pure Python simulation of vectorized scaling
prices = [1000, 2000, 3500]
discounted = [round(p * 0.85, 2) for p in prices]
print("Vectorized 15% off:", discounted)`,
    lineByLine: [{ line: 'p * 0.85', explain: 'In NumPy, `prices_np * 0.85` broadcasts 0.85 across all elements in C speed.' }],
    expectedOutput: 'Vectorized 15% off: [850.0, 1700.0, 2975.0]',
    realWorld: 'Image pixel transforms, financial simulations, and neural network matrix multiplications.',
    commonMistakes: ['Looping row-by-row over NumPy arrays in Python instead of using vectorized `np.sum`, `np.where`, and slicing.'],
    bestPractices: ['Use `np.where(cond, a, b)` for vectorized conditional logic.'],
    practiceQuestions: ['Explain NumPy Broadcasting when adding a `(3,)` vector to a `(4, 3)` matrix.'],
    interviewQA: [{ q: 'Why is NumPy dramatically faster than Python lists for numerical math?', a: 'NumPy stores homogeneous unboxed primitives contiguously in memory (CPU cache friendly) and executes operations in compiled C/SIMD loops.' }],
    relatedTopics: ['Pandas & Data Cleaning', 'Statistics & EDA'],
  }),
  t('python', {
    slug: 'pandas-and-cleaning',
    title: 'Pandas DataFrames, Cleaning & Aggregation',
    difficulty: 'Intermediate',
    readTime: '9 min',
    summary: 'Load CSVs, handle NaNs/duplicates, filter with `.loc`, and aggregate with `.groupby()`.',
    definition: 'Pandas `DataFrame` is a 2D labeled tabular structure (like an Excel sheet or SQL table in Python) with powerful indexing, cleaning, and `.groupby()` engines.',
    explanation: 'Clean data systematically: inspect `.info()`, `.isna().sum()`, `.drop_duplicates()`, fix `dtype` dates with `pd.to_datetime`, and summarize metrics via `.groupby("course")["fee"].agg(["count", "mean"])`.',
    syntax: 'df.groupby("course")["score"].mean().sort_values(ascending=False)',
    codeExample: `rows = [
    {"course": "DSA", "score": 90},
    {"course": "DSA", "score": 80},
    {"course": "SQL", "score": 95},
]
grouped = {}
for r in rows:
    grouped.setdefault(r["course"], []).append(r["score"])
print({k: sum(v)/len(v) for k, v in grouped.items()})`,
    lineByLine: [{ line: 'grouped.setdefault(...)', explain: 'Mimics `df.groupby("course")["score"].mean()` logic clearly.' }],
    expectedOutput: "{'DSA': 85.0, 'SQL': 95.0}",
    realWorld: 'Cleaning messy CSV exports, joining customer tables (`pd.merge`), and computing cohort retention.',
    commonMistakes: ['Using chained indexing `df[df.a > 0]["b"] = 1` causing `SettingWithCopyWarning`—always use `df.loc[df.a > 0, "b"] = 1`.'],
    bestPractices: ['Always assign transformations cleanly or use `.loc[rows, cols]` for mutations.'],
    practiceQuestions: ['Compare `pd.merge(..., how="left")` vs `"inner"`.'],
    interviewQA: [{ q: 'What is the difference between `.loc` and `.iloc` in Pandas?', a: '`.loc` selects by explicit row/column labels (inclusive end slice); `.iloc` selects by integer 0-based positions (exclusive end slice).' }],
    relatedTopics: ['Statistics, EDA & Visualization', 'Real-World Applications'],
  }),
  t('python', {
    slug: 'statistics-eda-visualization',
    title: 'Statistics, EDA & Visualization (Matplotlib / Seaborn)',
    difficulty: 'Intermediate',
    readTime: '8 min',
    summary: 'Master Mean vs Median, Variance/IQR, Correlation, Hypothesis Testing, and right-chart selection.',
    definition: 'Exploratory Data Analysis (EDA) combines summary statistics and plots (Histograms, Boxplots, Scatterplots) to discover distributions, outliers, and relationships.',
    explanation: 'Mean is sensitive to extreme outliers (e.g., billionaire salaries), whereas **Median** and **IQR** stay robust on skewed distributions!',
    syntax: '# Histogram -> distribution | Boxplot -> outliers | Scatter -> correlation',
    codeExample: `incomes = [25000, 28000, 30000, 32000, 900000]
sorted_inc = sorted(incomes)
mean = sum(incomes) / len(incomes)
median = sorted_inc[len(sorted_inc) // 2]
print(f"Skewed Mean: {mean:,.0f} | Robust Median: {median:,.0f}")`,
    lineByLine: [{ line: 'sorted_inc[len(sorted_inc) // 2]', explain: 'Median resists the 900,000 outlier.' }],
    expectedOutput: 'Skewed Mean: 203,000 | Robust Median: 30,000',
    realWorld: 'Salary reports, latency monitoring (p50/p95/p99), and A/B test p-value significance.',
    commonMistakes: ['Confusing correlation (`r = 0.85`) with causation.'],
    bestPractices: ['Always plot histograms/boxplots alongside summary numbers (remember Anscombe’s Quartet!).'],
    practiceQuestions: ['Explain why p95 latency is better than average latency for monitoring web APIs.'],
    interviewQA: [{ q: 'What is a p-value in A/B testing?', a: 'The probability of observing results at least as extreme as the sample data assuming the null hypothesis (no difference) is true; typically p < 0.05 rejects the null.' }],
    relatedTopics: ['Real-World Applications', 'Best Practices'],
  }),
  t('python', {
    slug: 'real-world-applications',
    title: 'Real-World Applications of Data Science',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'Churn analytics, A/B experimentation, cohort retention, and executive KPI reporting.',
    definition: 'Data Science drives evidence-based product, marketing, and operational decisions across industries.',
    explanation: 'From analyzing which courses drive highest student completion rates to optimizing ad spend attribution, Data Science turns raw event logs into clear recommendations.',
    syntax: '# Funnel conversion = completed / started * 100',
    codeExample: `started, completed = 500, 365
print(f"Course Completion Rate: {completed / started * 100:.1f}%")`,
    lineByLine: [{ line: 'completed / started * 100', explain: 'Computes key retention KPI.' }],
    expectedOutput: 'Course Completion Rate: 73.0%',
    realWorld: 'Funnel drop-off analysis on `/admission` steps.',
    commonMistakes: ['Reporting percentages without showing sample sizes (`1/1 = 100%`).'],
    bestPractices: ['Always pair percentages with absolute denominators (`N = 500`).'],
    practiceQuestions: ['Design a 3-step conversion funnel table for an online admission flow.'],
    interviewQA: [{ q: 'How would you investigate a sudden 15% drop in daily signups?', a: 'Check tracking instrumentation first, then segment by platform (mobile vs desktop), browser, geography, recent releases, and funnel step drop-off.' }],
    relatedTopics: ['Best Practices', 'Interview Questions'],
  }),
  t('python', {
    slug: 'best-practices',
    title: 'Data Science Best Practices',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'Avoid Simpson’s Paradox, validate data schemas, and tell clear visual stories.',
    definition: 'High-impact Data Science pairs statistical rigor with clear, honest visualizations and automated data quality checks.',
    explanation: 'Always start bar chart y-axes at zero, avoid pie charts with >5 slices, and check subgroup breakdowns to catch Simpson’s Paradox.',
    syntax: '# Check duplicates -> nulls -> outliers -> subgroup trends',
    codeExample: `print("Always check: 1) Missingness mechanism 2) Duplicates 3) Outliers 4) Denominators")`,
    lineByLine: [{ line: 'Missingness', explain: 'Distinguish random missingness vs systematic missingness (e.g. skipped optional field).' }],
    expectedOutput: 'Always check: 1) Missingness mechanism 2) Duplicates 3) Outliers 4) Denominators',
    realWorld: 'Automated Great Expectations / Pandera data validation before dashboards refresh.',
    commonMistakes: ['Dropping all rows with any `NaN` blindly, wiping out 70% of valid observations.'],
    bestPractices: ['Document every data cleaning filter and its row-count impact.'],
    practiceQuestions: ['When is median imputation better than mean imputation?'],
    interviewQA: [{ q: 'What is Simpson’s Paradox?', a: 'A trend appearing in several subgroups that disappears or reverses when the subgroups are combined (often due to confounding variables or unequal sample sizes).' }],
    relatedTopics: ['Interview Questions', 'Practical Projects'],
  }),
  t('python', {
    slug: 'interview-questions',
    title: 'Data Science Interview Questions & Answers',
    difficulty: 'Intermediate',
    readTime: '8 min',
    summary: 'SQL + Pandas joins, outlier handling (IQR), A/B testing pitfalls, and probability.',
    definition: 'Data Science interviews combine SQL queries, Pandas transformations, probability/stats puzzles, and product metric case studies.',
    explanation: 'Be comfortable computing Z-scores, IQR (`Q3 - Q1`), survivorship bias examples, and translating vague business questions into measurable metrics.',
    syntax: 'IQR = Q3 - Q1; lower = Q1 - 1.5*IQR; upper = Q3 + 1.5*IQR',
    codeExample: `data = [10, 12, 13, 14, 15, 18, 95]
s = sorted(data)
q1, q3 = s[1], s[5]
iqr = q3 - q1
outliers = [x for x in s if x > q3 + 1.5 * iqr]
print("IQR:", iqr, "| Outliers:", outliers)`,
    lineByLine: [{ line: 'q3 + 1.5 * iqr', explain: 'Tukey’s fence rule flagging extreme high outliers.' }],
    expectedOutput: 'IQR: 6 | Outliers: [95]',
    realWorld: 'Anomaly detection in e-commerce order values and sensor streams.',
    commonMistakes: ['Automatically deleting outliers without checking if they are valid high-value events (like enterprise purchases).'],
    bestPractices: ['Investigate outliers before capping or removing them.'],
    practiceQuestions: ['Explain Survivorship Bias with one classic real-world example.'],
    interviewQA: [
      { q: 'How do you detect outliers using IQR?', a: 'Compute IQR = Q3 - Q1; values below Q1 - 1.5*IQR or above Q3 + 1.5*IQR are candidate outliers.' },
      { q: 'What is Type I vs Type II error?', a: 'Type I (False Positive) rejects a true null hypothesis (alpha); Type II (False Negative) fails to reject a false null hypothesis (beta).' },
    ],
    relatedTopics: ['Practical Projects', 'C Programming Introduction'],
  }),
  t('python', {
    slug: 'practical-projects',
    title: 'Data Science Practical Projects',
    difficulty: 'Intermediate',
    readTime: '9 min',
    summary: 'Build an IPL/Sports Analytics Notebook, E-Commerce Cohort Analysis, and Student KPI Dashboard.',
    definition: 'Portfolio Data Science projects combine real CSV ingestion, cleaning, statistical insights, and clear charts.',
    explanation: 'Compute cohort conversion and top-performing categories cleanly from raw transaction logs.',
    syntax: '# Cohort retention & top-category summary',
    codeExample: `orders = [("Jan", "DSA", 6000), ("Jan", "Python", 5000), ("Feb", "DSA", 6000)]
rev = {}
for m, c, amt in orders:
    rev[c] = rev.get(c, 0) + amt
print("Revenue by course:", rev)`,
    lineByLine: [{ line: 'rev.get(c, 0) + amt', explain: 'Aggregates revenue per course cleanly.' }],
    expectedOutput: "Revenue by course: {'DSA': 12000, 'Python': 5000}",
    realWorld: 'Executive revenue dashboards and course demand forecasting.',
    commonMistakes: ['Presenting raw code dumps without summarizing the key business takeaway.'],
    bestPractices: ['Lead every Data Science README with 3 crisp bullet takeaways + clean visuals.'],
    practiceQuestions: ['Analyze a CSV of admissions to compute top city, top course, and monthly growth %.'],
    interviewQA: [{ q: 'What makes a Data Science portfolio project stand out?', a: 'Solving a specific question on messy real-world data, explaining cleaning choices, validating insights statistically, and communicating clear takeaways.' }],
    relatedTopics: ['C Programming Introduction'],
  }),
];

module.exports = { pythonTopics, mlTopics, dataScienceTopics };
