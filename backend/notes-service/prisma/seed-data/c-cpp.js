const { makeTopic } = require('./builder');

function t(lang, cfg) {
  return makeTopic({ lang, ...cfg });
}

const cTopics = [
  t('c', {
    slug: 'introduction',
    title: 'Introduction to C Programming',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'Learn the foundational systems language behind OS kernels, databases, and compilers.',
    definition: 'C is a general-purpose, procedural, statically typed, compiled systems programming language offering direct low-level memory access.',
    explanation: 'Learning C reveals how computers actually work—stack frames, heap allocations, pointers, and contiguous arrays—making every higher-level language easier to master.',
    syntax: '#include <stdio.h>\nint main(void) { return 0; }',
    codeExample: `#include <stdio.h>
int main(void) {
    printf("Welcome to SK Classes C Track!\\n");
    return 0;
}`,
    lineByLine: [
      { line: '#include <stdio.h>', explain: 'Includes standard I/O declarations such as printf().' },
      { line: 'int main(void)', explain: 'Program entry point returning exit status 0 on success.' },
    ],
    expectedOutput: 'Welcome to SK Classes C Track!',
    realWorld: 'Linux kernel, Git, Python CPython interpreter, SQLite, and embedded microcontrollers.',
    commonMistakes: ['Forgetting `return 0;` or semicolon `;` at statement ends.'],
    bestPractices: ['Compile with warnings enabled: `gcc -Wall -Wextra -std=c11 main.c`.'],
    practiceQuestions: ['Print your name and college using two `printf` statements.'],
    interviewQA: [{ q: 'Why is C called a middle-level language?', a: 'It combines high-level structured constructs (functions, loops) with low-level memory/pointer and bitwise control.' }],
    relatedTopics: ['History and Features', 'Variables'],
  }),
  t('c', {
    slug: 'history-and-features',
    title: 'History and Features of C',
    difficulty: 'Beginner',
    readTime: '5 min',
    summary: 'Created by Dennis Ritchie at Bell Labs (1972) to write UNIX.',
    definition: 'Developed by Dennis Ritchie in 1972 at Bell Labs, C standardized portability, deterministic memory layout, and minimal runtime overhead.',
    explanation: 'C has only 32 core keywords (in C89), no garbage collector overhead, and compiles straight to native machine instructions.',
    syntax: '// C Standards: ANSI C89 -> C99 -> C11 -> C17 -> C23',
    codeExample: `#include <stdio.h>
int main(void) {
    printf("Size of int: %zu bytes\\n", sizeof(int));
    return 0;
}`,
    lineByLine: [{ line: 'sizeof(int)', explain: 'Compile-time operator returning byte size of a type.' }],
    expectedOutput: 'Size of int: 4 bytes',
    realWorld: 'Operating systems, database engines (PostgreSQL/SQLite), and robotics firmware.',
    commonMistakes: ['Assuming `int` is always 4 bytes on every microcontroller (check `<stdint.h>`).'],
    bestPractices: ['Use fixed-width types (`int32_t`, `uint8_t`) from `<stdint.h>` for portable hardware code.'],
    practiceQuestions: ['Print `sizeof(char)`, `sizeof(int)`, `sizeof(double)`, and `sizeof(void*)`.'],
    interviewQA: [{ q: 'What header provides exact-width integer types in C99+?', a: '`<stdint.h>` (`int8_t`, `int32_t`, `uint64_t`).' }],
    relatedTopics: ['Installation and Setup', 'First Program (Hello World)'],
  }),
  t('c', {
    slug: 'installation-and-setup',
    title: 'Installation and Setup (GCC / Clang)',
    difficulty: 'Beginner',
    readTime: '5 min',
    summary: 'Install GCC/MinGW or Clang and compile `.c` programs from source to binary.',
    definition: 'C programs must be compiled by a C compiler (`gcc` or `clang`) into a native executable before running.',
    explanation: 'The C build pipeline runs four stages: Preprocessing (`#include`/`#define`) -> Compilation (to assembly) -> Assembly (to `.o` object) -> Linking (combining libraries).',
    syntax: 'gcc -Wall -Wextra main.c -o main && ./main',
    codeExample: `#include <stdio.h>
int main(void) {
    printf("GCC Compiler Pipeline Ready!\\n");
    return 0;
}`,
    lineByLine: [{ line: '-Wall -Wextra', explain: 'Enables helpful compiler warnings catching bugs early.' }],
    expectedOutput: 'GCC Compiler Pipeline Ready!',
    realWorld: 'CMake, Make, and embedded ARM toolchains.',
    commonMistakes: ['Ignoring compiler warnings until runtime segfaults occur.'],
    bestPractices: ['Always compile with `-Wall -Wextra` and fix every warning.'],
    practiceQuestions: ['Inspect preprocessor output using `gcc -E main.c`.'],
    interviewQA: [{ q: 'What are the 4 stages of C compilation?', a: 'Preprocessing, Compilation, Assembly, and Linking.' }],
    relatedTopics: ['First Program (Hello World)', 'Syntax and Basic Structure'],
  }),
  t('c', {
    slug: 'hello-world',
    title: 'First Program (Hello World)',
    difficulty: 'Beginner',
    readTime: '4 min',
    summary: 'Write, compile, and run Hello World in C using printf().',
    definition: 'Hello World in C prints text via `printf()` from `<stdio.h>` inside `main()`.',
    explanation: 'Use `\\n` inside `printf` to flush a clean newline to the terminal.',
    syntax: 'printf("Hello, World!\\n");',
    codeExample: `#include <stdio.h>
int main(void) {
    printf("Hello, World!\\n");
    return 0;
}`,
    lineByLine: [{ line: 'printf("Hello, World!\\n");', explain: 'Writes formatted characters to stdout.' }],
    expectedOutput: 'Hello, World!',
    realWorld: 'Bootloader diagnostics and CLI utilities.',
    commonMistakes: ['Using single quotes `\'Hello\'` for strings—single quotes are for single `char` only in C!'],
    bestPractices: ['Use double quotes `"..."` for strings and single quotes `\'A\'` for characters.'],
    practiceQuestions: ['Print a 3-line formatted bio using one `printf` call.'],
    interviewQA: [{ q: 'What does `return 0;` from `main` signal to the OS?', a: 'Exit status `0` indicates successful execution; non-zero indicates an error.' }],
    relatedTopics: ['Syntax and Basic Structure', 'Variables'],
  }),
  t('c', {
    slug: 'syntax-and-basic-structure',
    title: 'Syntax and Basic Structure',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'Tokens, semicolons, `{}` blocks, comments, and preprocessor directives.',
    definition: 'C programs organize statements terminated by `;` inside `{ }` blocks, preceded by `#include` / `#define` preprocessor directives.',
    explanation: 'Preprocessor lines starting with `#` run BEFORE the compiler and do NOT end with semicolons.',
    syntax: '#define PI 3.14159',
    codeExample: `#include <stdio.h>
#define MAX_SEATS 40
int main(void) {
    /* Print seat limit */
    printf("Batch limit: %d\\n", MAX_SEATS);
    return 0;
}`,
    lineByLine: [{ line: '#define MAX_SEATS 40', explain: 'Preprocessor macro substituting 40 before compilation.' }],
    expectedOutput: 'Batch limit: 40',
    realWorld: 'Hardware register definitions and compile-time feature flags.',
    commonMistakes: ['Writing `#define MAX 40;` with a trailing semicolon—expands semicolon into expressions!'],
    bestPractices: ['Prefer `const` variables or `enum` constants over `#define` when type safety matters.'],
    practiceQuestions: ['Define a `const int` and `#define` constant and print both.'],
    interviewQA: [{ q: 'What is the difference between `#define` and `const` in C?', a: '`#define` is untyped textual substitution by the preprocessor; `const` is a typed, scoped variable checked by the compiler.' }],
    relatedTopics: ['Variables', 'Data Types'],
  }),
  t('c', {
    slug: 'variables',
    title: 'Variables & Storage Classes (auto, static, extern)',
    difficulty: 'Beginner',
    readTime: '7 min',
    summary: 'Declare typed variables and understand local, global, and `static` lifetimes.',
    definition: 'A C variable reserves typed bytes at a memory address (`&var`) with a scope and storage duration (`auto`, `static`, `extern`).',
    explanation: 'A `static` local variable retains its value across function calls instead of resetting each time!',
    syntax: 'static int count = 0;',
    codeExample: `#include <stdio.h>
void hit(void) {
    static int calls = 0;
    calls++;
    printf("Call #%d\\n", calls);
}
int main(void) { hit(); hit(); return 0; }`,
    lineByLine: [{ line: 'static int calls = 0;', explain: 'Initialized once and persists across calls.' }],
    expectedOutput: 'Call #1\nCall #2',
    realWorld: 'Maintaining internal module state privately inside a `.c` file (`static` file-scope globals).',
    commonMistakes: ['Reading an uninitialized local `int x;`—contains unpredictable garbage stack bytes!'],
    bestPractices: ['Always initialize every C variable on declaration.'],
    practiceQuestions: ['Test `static` vs normal local variable inside a loop calling a helper function 3 times.'],
    interviewQA: [{ q: 'What does `static` do on a global variable vs a local variable?', a: 'On a local variable, `static` preserves its value across calls; on a global variable/function, `static` restricts linkage visibility to that single `.c` file.' }],
    relatedTopics: ['Data Types', 'Operators'],
  }),
  t('c', {
    slug: 'data-types',
    title: 'Data Types & Format Specifiers',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'Master `int`, `float`, `double`, `char`, `unsigned`, and `printf`/`scanf` specifiers.',
    definition: 'C provides primitive scalar types (`char`, `int`, `float`, `double`) with modifiers (`short`, `long`, `unsigned`) matching exact `printf` specifiers.',
    explanation: 'Always match `%d` (int), `%ld` (long), `%f` (float/double), `%c` (char), `%s` (string), and `%zu` (`size_t`).',
    syntax: 'int age = 20; double gpa = 9.15; char grade = \'A\';',
    codeExample: `#include <stdio.h>
int main(void) {
    int age = 20;
    double gpa = 9.15;
    char grade = 'A';
    printf("Age=%d GPA=%.2f Grade=%c\\n", age, gpa, grade);
    return 0;
}`,
    lineByLine: [{ line: '%.2f', explain: 'Formats floating-point number to 2 decimal places.' }],
    expectedOutput: 'Age=20 GPA=9.15 Grade=A',
    realWorld: 'Binary protocol parsing and compact embedded telemetry structs.',
    commonMistakes: ['Forgetting `&` in `scanf("%d", &x)`—causes undefined behavior / crash!'],
    bestPractices: ['Use `double` over `float` by default for numeric accuracy unless memory is tight.'],
    practiceQuestions: ['Read two integers with `scanf` and print their integer and floating-point average.'],
    interviewQA: [{ q: 'What happens on integer division `5 / 2` in C?', a: 'Both operands are `int`, so C truncates toward zero yielding `2`; cast `(double)5 / 2` for `2.5`.' }],
    relatedTopics: ['Operators', 'Conditional Statements'],
  }),
  t('c', {
    slug: 'operators',
    title: 'Operators (Arithmetic, Relational, Logical & Bitwise)',
    difficulty: 'Beginner',
    readTime: '7 min',
    summary: 'Master precedence, `++i` vs `i++`, ternary `?:`, and bitwise `& | ^ << >>`.',
    definition: 'C operators manipulate scalars and raw bits, including arithmetic, logical short-circuiting (`&&`, `||`), and bitwise shifts.',
    explanation: 'Use bitwise `& 1` to test parity (`(n & 1) == 0` is even) and `<< 1` / `>> 1` for fast power-of-2 shifts.',
    syntax: 'int isEven = (n & 1) == 0;',
    codeExample: `#include <stdio.h>
int main(void) {
    int a = 5, b = 2;
    printf("Div=%.1f BitwiseAND=%d Shift=%d\\n", (double)a / b, a & 3, 1 << 4);
    return 0;
}`,
    lineByLine: [{ line: '1 << 4', explain: 'Left shift computes 2^4 = 16 cleanly.' }],
    expectedOutput: 'Div=2.5 BitwiseAND=1 Shift=16',
    realWorld: 'Hardware register bitmasks (`FLAG_READ | FLAG_WRITE`) and embedded GPIO pins.',
    commonMistakes: ['Confusing `&` (bitwise AND) with `&&` (logical AND).'],
    bestPractices: ['Parenthesize bitwise expressions clearly (`(flags & MASK) != 0`).'],
    practiceQuestions: ['Swap two integers using XOR (`a ^= b; b ^= a; a ^= b;`).'],
    interviewQA: [{ q: 'What is the difference between `++i` and `i++`?', a: '`++i` (pre-increment) increments first and evaluates to the new value; `i++` (post-increment) evaluates to the old value then increments.' }],
    relatedTopics: ['Conditional Statements', 'If, Else and Nested If'],
  }),
  t('c', {
    slug: 'conditional-statements',
    title: 'Conditional Statements (`switch` & Ternary `?:`)',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'Branch on integral/char constants cleanly with `switch` and `?:`.',
    definition: '`switch` jumps to a matching integral/char `case` label; `?:` selects between two expressions inline.',
    explanation: 'C `switch` works only with integer/char/`enum` expressions (not strings!). Always end each `case` with `break;`.',
    syntax: 'switch (op) { case \'+\': ... break; default: ... }',
    codeExample: `#include <stdio.h>
int main(void) {
    char grade = 'A';
    switch (grade) {
        case 'A': printf("Excellent!\\n"); break;
        case 'B': printf("Good!\\n"); break;
        default: printf("Keep practicing!\\n");
    }
    return 0;
}`,
    lineByLine: [{ line: "case 'A':", explain: 'Matches char ASCII constant 65.' }],
    expectedOutput: 'Excellent!',
    realWorld: 'State machines, menu CLIs, and opcode decoders.',
    commonMistakes: ['Attempting `switch (str)` on a `char[]` string in C—use `strcmp()` with `if/else if` instead!'],
    bestPractices: ['Always include a `default:` branch in every `switch`.'],
    practiceQuestions: ['Build a mini calculator using `switch` on `+`, `-`, `*`, `/`.'],
    interviewQA: [{ q: 'Can you pass a `float` or `char*` string to `switch()` in C?', a: 'No, C `switch` supports only integer types (`int`, `char`, `long`, `enum`).' }],
    relatedTopics: ['If, Else and Nested If', 'Loops'],
  }),
  t('c', {
    slug: 'if-else-nested-if',
    title: 'If, Else, Else-If & Nested If',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'Write branching logic in C where 0 is false and any non-zero value is true.',
    definition: 'C has no built-in `bool` keyword prior to C99 (`<stdbool.h>`); `0` evaluates to false and any non-zero value evaluates to true.',
    explanation: 'Include `<stdbool.h>` to write readable `bool` flags alongside clean `if / else if / else` chains.',
    syntax: 'if (score >= 40) { ... } else { ... }',
    codeExample: `#include <stdio.h>
int main(void) {
    int year = 2024;
    if ((year % 4 == 0 && year % 100 != 0) || year % 400 == 0)
        printf("%d is Leap Year\\n", year);
    else
        printf("%d is Not Leap Year\\n", year);
    return 0;
}`,
    lineByLine: [{ line: '(year % 4 == 0 ...)', explain: 'Standard Gregorian leap year condition.' }],
    expectedOutput: '2024 is Leap Year',
    realWorld: 'Input guards (`if (ptr == NULL) return -1;`).',
    commonMistakes: ['Writing `if (x = 0)` instead of `if (x == 0)`—C allows assignments inside `if`, silently evaluating to 0 (false)!'],
    bestPractices: ['Always wrap multi-line `if`/`else` bodies in `{ }` braces to avoid dangling-else bugs.'],
    practiceQuestions: ['Find the largest of 3 integers using nested `if/else`.'],
    interviewQA: [{ q: 'What is the "dangling else" problem in C?', a: 'Without braces `{ }`, an `else` binds to the nearest preceding unmatched `if`; always use braces to make intent unambiguous.' }],
    relatedTopics: ['Loops', 'Break and Continue'],
  }),
  t('c', {
    slug: 'loops',
    title: 'Loops (`for`, `while`, `do-while`)',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'Repeat tasks cleanly with entry-controlled `for`/`while` and exit-controlled `do-while`.',
    definition: '`for` and `while` check conditions before executing (entry-controlled); `do-while` checks after executing once (exit-controlled).',
    explanation: 'In C89, loop variables had to be declared above `for`; in C99+, write `for (int i = 0; i < n; i++)` directly.',
    syntax: 'for (int i = 0; i < n; i++) { ... }',
    codeExample: `#include <stdio.h>
int main(void) {
    int sum = 0;
    for (int i = 1; i <= 5; i++) sum += i;
    int k = 1;
    do { printf("Menu shown once (k=%d)\\n", k); } while (k < 0);
    printf("Sum 1..5 = %d\\n", sum);
    return 0;
}`,
    lineByLine: [{ line: 'do { ... } while (k < 0);', explain: 'Runs once even though `k < 0` is false.' }],
    expectedOutput: 'Menu shown once (k=1)\nSum 1..5 = 15',
    realWorld: 'CLI menu loops (`do ... while (choice != 0)`) and matrix traversals.',
    commonMistakes: ['Putting an accidental semicolon right after `for (...);` causing an empty loop body!'],
    bestPractices: ['Keep loop bounds clear (`i < n` rather than `i <= n - 1`).'],
    practiceQuestions: ['Print a right-angled star triangle of height 5 using nested `for` loops.'],
    interviewQA: [{ q: 'Difference between `while` and `do-while`?', a: '`while` checks condition before first run (0 or more times); `do-while` runs body first then checks condition (1 or more times).' }],
    relatedTopics: ['Break and Continue', 'Functions'],
  }),
  t('c', {
    slug: 'break-and-continue',
    title: 'Break and Continue',
    difficulty: 'Beginner',
    readTime: '5 min',
    summary: 'Control C loop execution with `break` and `continue`.',
    definition: '`break` exits the innermost enclosing loop/`switch`; `continue` jumps straight to the next loop iteration (running `for` update step first).',
    explanation: 'Avoid `goto` for normal loop control; `break` and `continue` keep control flow structured and readable.',
    syntax: 'if (arr[i] < 0) continue; if (arr[i] == key) break;',
    codeExample: `#include <stdio.h>
int main(void) {
    for (int i = 1; i <= 6; i++) {
        if (i == 3) continue;
        if (i == 5) break;
        printf("%d ", i);
    }
    return 0;
}`,
    lineByLine: [{ line: 'if (i == 3) continue;', explain: 'Skips printing 3 and increments `i` to 4.' }],
    expectedOutput: '1 2 4 ',
    realWorld: 'Early exit when searching buffers or skipping invalid packets.',
    commonMistakes: ['Expecting `break` inside a nested inner loop to exit the outer loop too—it exits only the innermost loop.'],
    bestPractices: ['Extract nested loops into a helper function when needing multi-level early `return`.'],
    practiceQuestions: ['Check if a number `n` is prime using a loop with `break`.'],
    interviewQA: [{ q: 'In a `for` loop, does `continue` skip the increment expression `i++`?', a: 'No! `continue` jumps to the increment step `i++` and then re-evaluates the condition.' }],
    relatedTopics: ['Functions', 'Parameters and Return Values'],
  }),
  t('c', {
    slug: 'functions',
    title: 'Functions, Prototypes & Recursion',
    difficulty: 'Beginner',
    readTime: '7 min',
    summary: 'Declare function prototypes, organize stack frames, and write recursive functions.',
    definition: 'C functions encapsulate reusable procedures with an explicit return type, parameter list, and optional forward prototype declaration.',
    explanation: 'Every recursive function needs a clear **base case** so the call stack unwinds instead of overflowing (`Segmentation fault`).',
    syntax: 'long factorial(int n); // prototype',
    codeExample: `#include <stdio.h>
long factorial(int n) {
    if (n <= 1) return 1;
    return n * factorial(n - 1);
}
int main(void) {
    printf("5! = %ld\\n", factorial(5));
    return 0;
}`,
    lineByLine: [{ line: 'if (n <= 1) return 1;', explain: 'Base case stopping recursion.' }],
    expectedOutput: '5! = 120',
    realWorld: 'Modular C libraries put prototypes in `.h` headers and implementations in `.c` files.',
    commonMistakes: ['Calling a function defined below `main()` without declaring its prototype above `main()`.'],
    bestPractices: ['Write `int foo(void)` (explicit `void`) when a C function takes zero parameters.'],
    practiceQuestions: ['Write a recursive `gcd(int a, int b)` using Euclid’s algorithm.'],
    interviewQA: [{ q: 'What is the difference between `void f()` and `void f(void)` in C?', a: 'In pre-C23 C, `f()` means unspecified parameters (accepts anything); `f(void)` strictly enforces zero parameters.' }],
    relatedTopics: ['Parameters and Return Values', 'Arrays'],
  }),
  t('c', {
    slug: 'parameters-and-return-values',
    title: 'Parameters (Call by Value vs Call by Address/Pointer)',
    difficulty: 'Intermediate',
    readTime: '7 min',
    summary: 'Pass arguments by value or pass memory addresses (`&x`) to mutate caller variables.',
    definition: 'C passes all arguments strictly by value—to modify a caller’s variable inside a function, pass its pointer (`int *p`) by value.',
    explanation: 'Passing large `struct`s by pointer (`const struct Student *s`) avoids copying hundreds of bytes onto the stack.',
    syntax: 'void swap(int *a, int *b) { int t = *a; *a = *b; *b = t; }',
    codeExample: `#include <stdio.h>
void swap(int *a, int *b) {
    int tmp = *a; *a = *b; *b = tmp;
}
int main(void) {
    int x = 10, y = 25;
    swap(&x, &y);
    printf("x=%d, y=%d\\n", x, y);
    return 0;
}`,
    lineByLine: [{ line: 'swap(&x, &y);', explain: 'Passes memory addresses of x and y so swap modifies originals.' }],
    expectedOutput: 'x=25, y=10',
    realWorld: 'Returning multiple outputs via out-pointers (common in POSIX and Windows C APIs).',
    commonMistakes: ['Passing `swap(x, y)` forgetting `&` or swapping local copies by value.'],
    bestPractices: ['Mark read-only pointer parameters `const` (`const char *msg`) so callers know data will not change.'],
    practiceQuestions: ['Write `void minMax(const int *arr, int n, int *minOut, int *maxOut)`.'],
    interviewQA: [{ q: 'Does C support pass-by-reference like C++ `&ref`?', a: 'No; C passes everything by value, simulating reference semantics by passing a pointer address by value.' }],
    relatedTopics: ['Arrays', 'Strings'],
  }),
  t('c', {
    slug: 'arrays',
    title: 'Arrays (1D, 2D & Pointer Decay)',
    difficulty: 'Intermediate',
    readTime: '7 min',
    summary: 'Store contiguous fixed-size elements and pass arrays safely with explicit length.',
    definition: 'A C array allocates contiguous memory of fixed size `N`, decaying to a pointer to its first element (`&arr[0]`) when passed to functions.',
    explanation: 'Because arrays decay to pointers inside functions, `sizeof(arr)` inside a function returns pointer size (8 bytes), NOT array byte length—ALWAYS pass `int n` separately!',
    syntax: 'int marks[5] = {80, 85, 90, 95, 100};',
    codeExample: `#include <stdio.h>
int sumArr(const int arr[], int n) {
    int s = 0;
    for (int i = 0; i < n; i++) s += arr[i];
    return s;
}
int main(void) {
    int a[] = {10, 20, 30, 40};
    int n = sizeof(a) / sizeof(a[0]);
    printf("Sum=%d\\n", sumArr(a, n));
    return 0;
}`,
    lineByLine: [{ line: 'sizeof(a) / sizeof(a[0])', explain: 'Computes element count safely in the declaring scope.' }],
    expectedOutput: 'Sum=100',
    realWorld: 'Image buffers, audio frames, and lookup tables.',
    commonMistakes: ['Accessing `arr[n]` out of bounds—C does NO bounds checking, corrupting stack memory!'],
    bestPractices: ['Always pass `(arr, length)` together and guard indices `0 <= i && i < n`.'],
    practiceQuestions: ['Reverse an integer array in-place using two indices `l` and `r`.'],
    interviewQA: [{ q: 'Why must you pass array length separately to C functions?', a: 'An array argument decays to a pointer (`int *`), losing compile-time `sizeof` length information.' }],
    relatedTopics: ['Strings', 'Pointers & Memory Management'],
  }),
  t('c', {
    slug: 'strings',
    title: 'Strings (`char[]`, Null Terminator `\\0` & `<string.h>`)',
    difficulty: 'Intermediate',
    readTime: '7 min',
    summary: 'Understand C null-terminated char arrays and safe functions like `fgets` and `snprintf`.',
    definition: 'In C, a string is a `char` array terminated by the null byte `\'\\0\'` (`0`), manipulated with `<string.h>`.',
    explanation: 'Never use banned `gets()` or unbounded `strcpy()`—buffer overflows cause security vulnerabilities! Prefer `fgets` and `snprintf`.',
    syntax: 'char name[32] = "SK Classes";',
    codeExample: `#include <stdio.h>
#include <string.h>
int main(void) {
    char s1[32] = "SK ";
    strcat(s1, "Classes");
    printf("%s (len=%zu)\\n", s1, strlen(s1));
    return 0;
}`,
    lineByLine: [{ line: 'strlen(s1)', explain: 'Counts characters up to (excluding) the `\\0` terminator.' }],
    expectedOutput: 'SK Classes (len=10)',
    realWorld: 'Parsing HTTP headers and OS command arguments (`argv`).',
    commonMistakes: ['Comparing C strings with `s1 == s2` (compares memory addresses!) instead of `strcmp(s1, s2) == 0`.'],
    bestPractices: ['Always compare C strings with `strcmp()` and allocate `+1` byte for `\\0`.'],
    practiceQuestions: ['Write your own `my_strlen(const char *s)` using a pointer loop.'],
    interviewQA: [{ q: 'What happens if a char array lacks the `\\0` null terminator and you pass it to `printf("%s", ...)`?', a: 'Undefined behavior: `printf` reads past the array into arbitrary memory until it hits a random `0` byte or crashes.' }],
    relatedTopics: ['Pointers & Pointer Arithmetic', 'Dynamic Memory Allocation'],
  }),
  t('c', {
    slug: 'pointers',
    title: 'Pointers & Pointer Arithmetic',
    difficulty: 'Intermediate',
    readTime: '9 min',
    summary: 'Master `&` address-of, `*` dereference, `NULL` guards, and pointer scaling.',
    definition: 'A pointer is a variable storing the memory address of another variable or heap block.',
    explanation: 'Adding `1` to an `int *p` advances by `sizeof(int)` bytes (typically 4 bytes), not 1 byte! Always initialize pointers to `NULL` and check `if (p != NULL)` before dereferencing.',
    syntax: 'int x = 42; int *p = &x; *p = 99;',
    codeExample: `#include <stdio.h>
int main(void) {
    int arr[] = {10, 20, 30};
    int *p = arr;
    printf("First=%d Second=%d\\n", *p, *(p + 1));
    return 0;
}`,
    lineByLine: [{ line: '*(p + 1)', explain: 'Advances by 1 `int` element (`4 bytes`) and dereferences `20`.' }],
    expectedOutput: 'First=10 Second=20',
    realWorld: 'Linked lists, OS page tables, and zero-copy buffer parsing.',
    commonMistakes: ['Dereferencing an uninitialized (wild) or freed (dangling) pointer—causes Segmentation Fault!'],
    bestPractices: ['Set pointers to `NULL` initially and right after `free(ptr)`.'],
    practiceQuestions: ['Sum an array using only pointer arithmetic (`while (p < end)`).'],
    interviewQA: [{ q: 'What is a dangling pointer vs a memory leak?', a: 'A dangling pointer points to already-freed memory; a memory leak occurs when heap memory allocated with `malloc` loses all pointers to it without calling `free()`.' }],
    relatedTopics: ['Dynamic Memory Allocation', 'Structures & Unions'],
  }),
  t('c', {
    slug: 'dynamic-memory',
    title: 'Dynamic Memory (`malloc`, `calloc`, `realloc`, `free`)',
    difficulty: 'Intermediate',
    readTime: '8 min',
    summary: 'Allocate, resize, and cleanly free heap memory using `<stdlib.h>`.',
    definition: '`malloc` allocates uninitialized heap bytes, `calloc` zero-initializes them, `realloc` resizes blocks, and `free` returns memory to the OS.',
    explanation: 'Stack variables vanish when a function returns; heap memory lives until `free()`. Always check `if (ptr == NULL)` after allocation.',
    syntax: 'int *arr = malloc(n * sizeof *arr); ... free(arr); arr = NULL;',
    codeExample: `#include <stdio.h>
#include <stdlib.h>
int main(void) {
    int *arr = (int *)calloc(3, sizeof(int));
    if (!arr) return 1;
    arr[0] = 10; arr[2] = 30;
    printf("%d %d %d\\n", arr[0], arr[1], arr[2]);
    free(arr);
    arr = NULL;
    return 0;
}`,
    lineByLine: [
      { line: 'calloc(3, sizeof(int))', explain: 'Allocates 3 zeroed integers on the heap.' },
      { line: 'free(arr); arr = NULL;', explain: 'Prevents memory leaks and dangling-pointer reuse.' },
    ],
    expectedOutput: '10 0 30',
    realWorld: 'Dynamic vector/hash table implementations inside C libraries.',
    commonMistakes: ['Double `free(p)` or forgetting `free(p)` in error return paths.'],
    bestPractices: ['Test C programs with Valgrind or AddressSanitizer (`-fsanitize=address`) to catch leaks immediately.'],
    practiceQuestions: ['Grow a dynamic array from capacity 2 to 4 using `realloc`.'],
    interviewQA: [{ q: 'What is the difference between `malloc` and `calloc`?', a: '`malloc(bytes)` takes total bytes and leaves memory uninitialized (faster); `calloc(count, size)` zero-initializes all allocated bytes.' }],
    relatedTopics: ['Structures & Unions', 'File Handling'],
  }),
  t('c', {
    slug: 'structures-and-unions',
    title: 'Structures (`struct`), Unions & `typedef`',
    difficulty: 'Intermediate',
    readTime: '8 min',
    summary: 'Group heterogeneous student/record fields with `struct` and save memory with `union`.',
    definition: 'A `struct` allocates separate memory for every member; a `union` shares the same memory space across members (size = largest member).',
    explanation: 'Use `.` to access fields on struct values (`s.roll`) and `->` on struct pointers (`ptr->roll`).',
    syntax: 'typedef struct { int roll; char name[30]; } Student;',
    codeExample: `#include <stdio.h>
typedef struct {
    int roll;
    char name[30];
} Student;
int main(void) {
    Student s = {101, "Aarav"};
    Student *p = &s;
    printf("Roll %d: %s\\n", p->roll, p->name);
    return 0;
}`,
    lineByLine: [{ line: 'p->roll', explain: 'Arrow operator shorthand for `(*p).roll`.' }],
    expectedOutput: 'Roll 101: Aarav',
    realWorld: 'Network packet headers, Linked List nodes, and binary file records.',
    commonMistakes: ['Expecting `sizeof(struct)` to equal the exact sum of fields—compilers insert alignment padding bytes!'],
    bestPractices: ['Order larger struct fields first (`double`, pointers, `int`, `char`) to minimize padding waste.'],
    practiceQuestions: ['Create a `struct Node` for a singly linked list in C.'],
    interviewQA: [{ q: 'What is the difference between `struct` and `union`?', a: 'In a `struct`, every field has its own memory offset; in a `union`, all fields share the exact same memory address so only one member is active at a time.' }],
    relatedTopics: ['File Handling', 'Headers, Libraries & Advanced C'],
  }),
  t('c', {
    slug: 'file-handling',
    title: 'File Handling (`FILE*`, `fopen`, `fprintf`, `fclose`)',
    difficulty: 'Intermediate',
    readTime: '7 min',
    summary: 'Persist text and binary structs safely to disk with `<stdio.h>` streams.',
    definition: 'C reads and writes files through buffered `FILE *` pointers opened with `fopen(path, mode)` and closed with `fclose()`.',
    explanation: 'Modes include `"r"` (read), `"w"` (create/truncate write), `"a"` (append), and `"rb"`/`"wb"` for binary structs (`fread`/`fwrite`).',
    syntax: 'FILE *f = fopen("log.txt", "a"); if (f) { fprintf(f, "OK\\n"); fclose(f); }',
    codeExample: `#include <stdio.h>
int main(void) {
    printf("File modes: r (read), w (write), a (append), rb/wb (binary)\\n");
    return 0;
}`,
    lineByLine: [{ line: 'if (f)', explain: 'Always verify `fopen` did not return `NULL` before reading/writing.' }],
    expectedOutput: 'File modes: r (read), w (write), a (append), rb/wb (binary)',
    realWorld: 'Database storage engines and system daemon log writers.',
    commonMistakes: ['Using `"w"` when intending `"a"`, accidentally wiping existing file contents!'],
    bestPractices: ['Always check `fopen(...) != NULL` and pair every `fopen` with `fclose`.'],
    practiceQuestions: ['Write a C program counting lines in a text file using `fgets`.'],
    interviewQA: [{ q: 'What is the difference between `fprintf` and `fwrite`?', a: '`fprintf` writes human-readable formatted ASCII text; `fwrite` writes raw binary memory blocks directly (faster and compact).' }],
    relatedTopics: ['Modules, Headers & Standard Libraries', 'Real-World Applications'],
  }),
  t('c', {
    slug: 'modules-libraries-advanced',
    title: 'Header Files, C Standard Libraries & Function Pointers',
    difficulty: 'Advanced',
    readTime: '8 min',
    summary: 'Split `.h`/`.c` modules with `#ifndef` include guards, use stdlib/string/math, and function pointers.',
    definition: 'Header files (`.h`) expose function declarations guarded by `#ifndef` include guards; function pointers pass callbacks like `qsort` comparators.',
    explanation: 'Standard C libraries (`<stdio.h>`, `<stdlib.h>`, `<string.h>`, `<math.h>`, `<stdint.h>`) give you `qsort()`, `bsearch()`, math, and memory utilities.',
    syntax: 'int cmp(const void *a, const void *b) { return (*(int*)a - *(int*)b); }',
    codeExample: `#include <stdio.h>
#include <stdlib.h>
int cmp(const void *a, const void *b) { return (*(int*)a - *(int*)b); }
int main(void) {
    int a[] = {40, 10, 30, 20};
    qsort(a, 4, sizeof(int), cmp);
    printf("Sorted first: %d, last: %d\\n", a[0], a[3]);
    return 0;
}`,
    lineByLine: [{ line: 'qsort(a, 4, sizeof(int), cmp)', explain: 'Passes function pointer `cmp` as sorting comparator callback.' }],
    expectedOutput: 'Sorted first: 10, last: 40',
    realWorld: 'Linux kernel driver vtables and `qsort` generic callbacks.',
    commonMistakes: ['Including a `.c` file with `#include "foo.c"` instead of `#include "foo.h"` and linking `foo.o`.'],
    bestPractices: ['Always wrap `.h` headers in `#ifndef MY_H / #define MY_H / #endif` include guards.'],
    practiceQuestions: ['Create `math_utils.h` and `math_utils.c` and compile together with `main.c`.'],
    interviewQA: [{ q: 'Why do C headers use `#ifndef` include guards?', a: 'To prevent duplicate declaration compiler errors if the same header is included multiple times across translation units.' }],
    relatedTopics: ['Real-World Applications', 'Best Practices'],
  }),
  t('c', {
    slug: 'real-world-applications',
    title: 'Real-World Applications of C Programming',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'OS kernels, embedded IoT, database engines (SQLite/Redis), and compilers.',
    definition: 'C powers foundational infrastructure where predictable memory, minimal footprint, and direct hardware access are critical.',
    explanation: 'Git, Linux, Redis, Nginx, SQLite, and Python’s CPython runtime are all written in C.',
    syntax: '// Embedded microcontroller LED toggle via bitmask',
    codeExample: `#include <stdio.h>
int main(void) {
    unsigned char reg = 0b00000001;
    reg ^= (1 << 0); // toggle bit 0
    printf("Register state: %u\\n", reg);
    return 0;
}`,
    lineByLine: [{ line: 'reg ^= (1 << 0)', explain: 'XOR toggles hardware bit 0 cleanly without altering other pins.' }],
    expectedOutput: 'Register state: 0',
    realWorld: 'Automotive ECUs, routers, and embedded medical devices.',
    commonMistakes: ['Forgetting `volatile` on memory-mapped hardware registers, letting compiler optimization cache stale reads!'],
    bestPractices: ['Use `volatile` for hardware registers and `const` for read-only lookup tables in ROM.'],
    practiceQuestions: ['Set bit 3, clear bit 1, and toggle bit 0 on an 8-bit `uint8_t` flag byte.'],
    interviewQA: [{ q: 'What does the `volatile` keyword do in C?', a: 'It tells the compiler not to optimize away or cache reads/writes to a variable because it may change asynchronously (hardware register, ISR, or another thread).' }],
    relatedTopics: ['Best Practices', 'Interview Questions'],
  }),
  t('c', {
    slug: 'best-practices',
    title: 'C Programming Best Practices',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'Prevent buffer overflows, initialize pointers, check return codes, and compile cleanly.',
    definition: 'Defensive C programming eliminates undefined behavior through bounds checking, pointer nulling, and compiler sanitizers.',
    explanation: 'Always check `malloc` and `fopen` return values, avoid `gets`/`strcpy`, and run AddressSanitizer (`-fsanitize=address,undefined`) during testing.',
    syntax: 'snprintf(buf, sizeof(buf), "%s", input);',
    codeExample: `#include <stdio.h>
int main(void) {
    char buf[16];
    snprintf(buf, sizeof(buf), "SKC-%05d", 7);
    printf("%s\\n", buf);
    return 0;
}`,
    lineByLine: [{ line: 'snprintf(buf, sizeof(buf), ...)', explain: 'Truncates safely instead of overflowing `buf`.' }],
    expectedOutput: 'SKC-00007',
    realWorld: 'Security-critical systems (OpenSSL, curl, Linux).',
    commonMistakes: ['Using `sprintf` or `gets` instead of bounded `snprintf` and `fgets`.'],
    bestPractices: ['Compile with `-Wall -Wextra -Werror` in CI.'],
    practiceQuestions: ['Replace an unsafe `strcpy(dest, src)` with `snprintf`.'],
    interviewQA: [{ q: 'Why was `gets()` removed from the C11 standard?', a: 'It has no buffer-size parameter, making stack buffer overflows trivial for attackers; use `fgets(buf, sizeof(buf), stdin)` instead.' }],
    relatedTopics: ['Interview Questions', 'Practical Projects'],
  }),
  t('c', {
    slug: 'interview-questions',
    title: 'C Programming Interview Questions & Answers',
    difficulty: 'Intermediate',
    readTime: '8 min',
    summary: 'Memory layout (Stack/Heap/Data/Text), static, const pointers, and null vs void pointers.',
    definition: 'C interviews probe pointer semantics, memory segments, undefined behavior, and bitwise manipulation.',
    explanation: 'Distinguish `const int *p` (pointer to constant int: cannot change `*p`) from `int *const p` (constant pointer: cannot change `p`).',
    syntax: 'void *genericPtr = &x; // must cast before dereferencing',
    codeExample: `#include <stdio.h>
int main(void) {
    int x = 10;
    void *vp = &x;
    printf("Value via void*: %d\\n", *(int *)vp);
    return 0;
}`,
    lineByLine: [{ line: '*(int *)vp', explain: 'Casts generic `void *` back to `int *` before dereferencing.' }],
    expectedOutput: 'Value via void*: 10',
    realWorld: 'Generic `qsort`, `memcpy`, and `malloc` signatures use `void *`.',
    commonMistakes: ['Trying to dereference a `void *` directly without casting first.'],
    bestPractices: ['Know the 4 C memory segments: Text (code), Data/BSS (globals/statics), Heap (`malloc`), and Stack (locals).'],
    practiceQuestions: ['Explain `const int *p` vs `int *const p` vs `const int *const p`.'],
    interviewQA: [
      { q: 'What is a `NULL` pointer vs a `void *` pointer?', a: '`NULL` is a pointer value pointing to nothing (address 0); `void *` is a generic pointer type that can hold the address of any data type.' },
      { q: 'Where are local variables, globals, and `malloc` blocks stored?', a: 'Locals on the Stack, initialized/uninitialized globals & `static` in Data/BSS, and `malloc` allocations on the Heap.' },
    ],
    relatedTopics: ['Practical Projects', 'C++ Introduction'],
  }),
  t('c', {
    slug: 'practical-projects',
    title: 'C Programming Practical Projects',
    difficulty: 'Intermediate',
    readTime: '8 min',
    summary: 'Build a Dynamic Array (Vector) in C, Student Record File Manager, and Expression Evaluator.',
    definition: 'Hands-on C projects combine structs, dynamic memory (`malloc`/`realloc`/`free`), pointers, and file streams.',
    explanation: 'Build a compact `IntVector` struct tracking `data`, `size`, and `capacity` that doubles capacity via `realloc` cleanly.',
    syntax: 'typedef struct { int *data; size_t size, cap; } IntVec;',
    codeExample: `#include <stdio.h>
#include <stdlib.h>
typedef struct { int *data; size_t size, cap; } IntVec;
int main(void) {
    IntVec v = {malloc(2 * sizeof(int)), 0, 2};
    v.data[v.size++] = 10; v.data[v.size++] = 20;
    printf("IntVec size=%zu first=%d\\n", v.size, v.data[0]);
    free(v.data);
    return 0;
}`,
    lineByLine: [{ line: 'IntVec v = ...', explain: 'Implements the core idea behind C++ `std::vector` in pure C!' }],
    expectedOutput: 'IntVec size=2 first=10',
    realWorld: 'Every dynamic container in Python, Redis, and C++ started with this exact struct pattern.',
    commonMistakes: ['Forgetting `free(v.data)` on cleanup.'],
    bestPractices: ['Always write an `intvec_free(&v)` destructor helper in C.'],
    practiceQuestions: ['Add `intvec_push(&v, val)` that doubles `cap` with `realloc` when full.'],
    interviewQA: [{ q: 'Why do dynamic arrays double capacity (`cap *= 2`) instead of growing by `+1`?', a: 'Doubling yields O(1) amortized append time; growing by `+1` copies all elements on every push -> O(n²).' }],
    relatedTopics: ['C++ Introduction'],
  }),
];

const cppTopics = [
  t('cpp', {
    slug: 'introduction',
    title: 'Introduction to C++',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'Combine C’s zero-overhead speed with OOP, generic templates, and the STL.',
    definition: 'C++ is a statically typed, compiled, multi-paradigm language supporting procedural, object-oriented, and generic programming with zero-cost abstractions.',
    explanation: 'Used in game engines (Unreal), competitive programming, high-frequency trading, browsers (Chromium/V8), and AI backends (PyTorch C++ core), C++ gives total control over performance and clean high-level abstractions.',
    syntax: '#include <iostream>\nint main() { std::cout << "Hello C++\\n"; }',
    codeExample: `#include <iostream>
int main() {
    std::cout << "Welcome to SK Classes C++!" << std::endl;
    return 0;
}`,
    lineByLine: [{ line: 'std::cout << ...', explain: 'Type-safe C++ output stream object.' }],
    expectedOutput: 'Welcome to SK Classes C++!',
    realWorld: 'Unreal Engine 5, Chrome V8, MySQL Server, and competitive programming.',
    commonMistakes: ['Using `using namespace std;` inside `.h` header files (pollutes every file including that header).'],
    bestPractices: ['Keep `std::` explicit in headers and target C++17 or C++20.'],
    practiceQuestions: ['Print your name and goal using `std::cout`.'],
    interviewQA: [{ q: 'What does "zero-overhead abstraction" mean in C++?', a: 'Higher-level abstractions like templates, inline functions, and `unique_ptr` compile down to machine code just as fast as hand-written C.' }],
    relatedTopics: ['History and Features', 'Variables'],
  }),
  t('cpp', {
    slug: 'history-and-features',
    title: 'History and Features of Modern C++ (C++11 to C++20)',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'From Bjarne Stroustrup (1979) to Modern C++ auto, lambdas, smart pointers, and ranges.',
    definition: 'Created by Bjarne Stroustrup in 1979 as "C with Classes", C++ modernized dramatically in C++11/14/17/20.',
    explanation: 'Modern C++ replaces raw `new`/`delete` with smart pointers, `auto` type deduction, range-based `for` loops, move semantics, and lambdas.',
    syntax: 'for (const auto& x : items) { ... }',
    codeExample: `#include <iostream>
#include <vector>
int main() {
    std::vector<int> v = {10, 20, 30};
    for (const auto& x : v) std::cout << x << " ";
    return 0;
}`,
    lineByLine: [{ line: 'const auto& x : v', explain: 'Range-based for loop avoiding copies while deducing element type.' }],
    expectedOutput: '10 20 30 ',
    realWorld: 'Modern game and trading systems ban raw `new`/`delete` in favor of C++17 RAII.',
    commonMistakes: ['Learning outdated 1998-era C++ (raw `new`/`delete` everywhere) instead of Modern C++17.'],
    bestPractices: ['Use `auto`, `std::vector`, `std::string`, and smart pointers.'],
    practiceQuestions: ['Iterate a `std::vector<std::string>` using `const auto&`.'],
    interviewQA: [{ q: 'What major features arrived in C++11?', a: '`auto`, range-based `for`, lambdas, move semantics (`&&`), smart pointers (`unique_ptr`/`shared_ptr`), and `nullptr`.' }],
    relatedTopics: ['Installation and Setup', 'First Program (Hello World)'],
  }),
  t('cpp', {
    slug: 'installation-and-setup',
    title: 'Installation & Setup (g++ / clang++ / CMake)',
    difficulty: 'Beginner',
    readTime: '5 min',
    summary: 'Compile C++17/20 programs using g++ or Clang.',
    definition: 'Compile `.cpp` files with `g++ -std=c++17 -O2 -Wall main.cpp -o main`.',
    explanation: 'Add `-std=c++17` (or `-std=c++20`) and `-Wall` so modern features like structured bindings work cleanly.',
    syntax: 'g++ -std=c++17 -Wall main.cpp -o main',
    codeExample: `#include <iostream>
int main() {
    std::cout << "C++ Standard: " << __cplusplus << "\\n";
    return 0;
}`,
    lineByLine: [{ line: '__cplusplus', explain: 'Standard macro showing active C++ version (e.g., 201703L).' }],
    expectedOutput: 'C++ Standard: 201703 (or active version)',
    realWorld: 'CMake + Ninja + g++/MSVC build pipelines.',
    commonMistakes: ['Compiling C++17 structured bindings with an old default `-std=c++98`.'],
    bestPractices: ['Always pass `-std=c++17` (or newer) and `-Wall -Wextra`.'],
    practiceQuestions: ['Compile a C++17 program locally and check `__cplusplus`.'],
    interviewQA: [{ q: 'Why use `-O2` when benchmarking C++ code?', a: 'Without optimization (`-O0`), templates and STL iterators are not inlined, making C++ appear artificially slow.' }],
    relatedTopics: ['First Program (Hello World)', 'Syntax and Basic Structure'],
  }),
  t('cpp', {
    slug: 'hello-world',
    title: 'First Program (Hello World)',
    difficulty: 'Beginner',
    readTime: '4 min',
    summary: 'Write your first C++ program with `<iostream>`.',
    definition: 'C++ Hello World streams output to `std::cout` via the insertion operator `<<`.',
    explanation: 'Prefer `\'\\n\'` over `std::endl` in loops—`std::endl` flushes the buffer every line, slowing down I/O!',
    syntax: 'std::cout << "Hello, World!\\n";',
    codeExample: `#include <iostream>
int main() {
    std::cout << "Hello, World!\\n";
    return 0;
}`,
    lineByLine: [{ line: "'\\n'", explain: 'Newline without forcing expensive stream flush.' }],
    expectedOutput: 'Hello, World!',
    realWorld: 'Competitive programmers add `ios::sync_with_stdio(false); cin.tie(nullptr);` for ultra-fast I/O.',
    commonMistakes: ['Using `std::endl` inside 100k-iteration output loops (causes TLE!).'],
    bestPractices: ['Use `\\n` instead of `std::endl` for normal newlines.'],
    practiceQuestions: ['Print two lines using `\\n` and `std::cout`.'],
    interviewQA: [{ q: 'What is the difference between `\\n` and `std::endl`?', a: 'Both output a newline, but `std::endl` also flushes the output buffer immediately (much slower in loops).' }],
    relatedTopics: ['Syntax and Basic Structure', 'Variables'],
  }),
  t('cpp', {
    slug: 'syntax-and-basic-structure',
    title: 'Syntax, Namespaces & References (`&`)',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'Understand namespaces, `cin`/`cout`, and C++ references (`int&`).',
    definition: 'A C++ reference (`int& r = x`) is an alias for an existing variable that cannot be null or reseated.',
    explanation: 'References let functions modify caller variables or avoid copying large objects without pointer `*` syntax.',
    syntax: 'void inc(int& x) { x++; }',
    codeExample: `#include <iostream>
void addBonus(int& score) { score += 5; }
int main() {
    int marks = 90;
    addBonus(marks);
    std::cout << "Marks: " << marks << "\\n";
    return 0;
}`,
    lineByLine: [{ line: 'int& score', explain: 'Receives alias directly to `marks`.' }],
    expectedOutput: 'Marks: 95',
    realWorld: 'Passing large vectors as `const std::vector<int>&` avoids copying millions of elements.',
    commonMistakes: ['Returning a reference to a local stack variable (dangling reference!).'],
    bestPractices: ['Pass large read-only objects by `const T&`.'],
    practiceQuestions: ['Write `swap(int& a, int& b)` using C++ references.'],
    interviewQA: [{ q: 'What is the difference between a pointer and a reference in C++?', a: 'A pointer can be NULL, reassigned, and has pointer arithmetic; a reference must bind at initialization, cannot be NULL, and cannot be rebound.' }],
    relatedTopics: ['Variables', 'Data Types'],
  }),
  t('cpp', {
    slug: 'variables',
    title: 'Variables (`auto`, `const` & `constexpr`)',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'Use `auto`, runtime `const`, and compile-time `constexpr`.',
    definition: '`auto` deduces types at compile time; `const` prevents mutation; `constexpr` evaluates constants at compile time.',
    explanation: 'Prefer brace initialization `int x{10};` to catch narrowing conversions like `int x{3.5};`.',
    syntax: 'constexpr int MAX_N = 1000;',
    codeExample: `#include <iostream>
int main() {
    constexpr int MAX_N = 100;
    auto rate = 9.5;
    std::cout << MAX_N << " | " << rate << "\\n";
    return 0;
}`,
    lineByLine: [{ line: 'constexpr int MAX_N = 100;', explain: 'Guaranteed compile-time constant.' }],
    expectedOutput: '100 | 9.5',
    realWorld: 'Compile-time lookup tables and template sizing.',
    commonMistakes: ['Leaving primitive variables uninitialized in C++ (`int x;`)—contains garbage!'],
    bestPractices: ['Always initialize C++ variables upon declaration.'],
    practiceQuestions: ['Compute a `constexpr int square(int x)` at compile time.'],
    interviewQA: [{ q: 'What is the difference between `const` and `constexpr`?', a: '`const` means read-only after runtime initialization; `constexpr` guarantees compile-time constant evaluation.' }],
    relatedTopics: ['Data Types', 'Operators'],
  }),
  t('cpp', {
    slug: 'data-types',
    title: 'Data Types (`int`, `long long`, `double`, `bool`, `string`)',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'Master C++ scalar types, `long long` for large numbers, and `std::string`.',
    definition: 'C++ provides `bool`, `char`, `int` (32-bit), `long long` (64-bit), `float`, `double`, plus `std::string`.',
    explanation: 'Use `long long` (`1LL * a * b`) whenever multiplying two 32-bit integers that may exceed `2 * 10^9`!',
    syntax: 'long long prod = 1LL * 100000 * 100000;',
    codeExample: `#include <iostream>
int main() {
    long long big = 1LL * 100000 * 100000;
    bool ok = true;
    std::cout << std::boolalpha << ok << " " << big << "\\n";
    return 0;
}`,
    lineByLine: [{ line: '1LL * ...', explain: 'Promotes multiplication to 64-bit `long long`, preventing overflow.' }],
    expectedOutput: 'true 10000000000',
    realWorld: 'DSA & competitive programming prevent silent 32-bit overflow with `long long`.',
    commonMistakes: ['Multiplying two `int`s and assigning to `long long` without casting first (`long long x = a * b` still overflows!).'],
    bestPractices: ['Cast `1LL * a * b` before multiplying large ints.'],
    practiceQuestions: ['Compare `INT_MAX` and `LLONG_MAX` from `<climits>`.'],
    interviewQA: [{ q: 'Why does `long long x = 100000 * 100000;` overflow?', a: 'The right-hand multiplication occurs in 32-bit `int` BEFORE converting to `long long`; write `100000LL * 100000`.' }],
    relatedTopics: ['Operators', 'Conditional Statements'],
  }),
  t('cpp', {
    slug: 'operators',
    title: 'Operators & Scope Resolution (`::`)',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'Arithmetic, bitwise, ternary, `sizeof`, and `::` scope resolution in C++.',
    definition: 'C++ inherits C operators and adds `::` (scope resolution), `new`/`delete`, and operator overloading.',
    explanation: 'Remember `::` accesses namespaces (`std::cout`), static class members, or global variables (`::x`) shadowed by locals.',
    syntax: 'std::cout << (a > b ? a : b);',
    codeExample: `#include <iostream>
int val = 100;
int main() {
    int val = 10;
    std::cout << "Local=" << val << " Global=" << ::val << "\\n";
    return 0;
}`,
    lineByLine: [{ line: '::val', explain: 'Unary scope resolution accesses global `val`.' }],
    expectedOutput: 'Local=10 Global=100',
    realWorld: 'Separating class method definitions (`Course::display()`) in `.cpp` files.',
    commonMistakes: ['Assuming `^` means exponentiation in C++—`^` is bitwise XOR! Use `std::pow` or multiplication.'],
    bestPractices: ['Never rely on ambiguous operator side effects like `a[i] = i++`.'],
    practiceQuestions: ['Evaluate `(5 ^ 3)` vs `pow(5, 3)` in C++.'],
    interviewQA: [{ q: 'What operators CANNOT be overloaded in C++?', a: '`::` (scope resolution), `.` (member access), `.*`, `?:` (ternary), and `sizeof`.' }],
    relatedTopics: ['Conditional Statements', 'If, Else and Nested If'],
  }),
  t('cpp', {
    slug: 'conditional-statements',
    title: 'Conditional Statements (`switch`, C++17 init-if)',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'Branch with `switch`, ternary `?:`, and C++17 `if (auto it = ...; it != end)`.',
    definition: 'C++ supports `switch` on integral/enum types plus C++17 scoped init-statements inside `if` and `switch`.',
    explanation: 'C++17 lets you write `if (auto pos = s.find("SK"); pos != std::string::npos)` keeping `pos` cleanly scoped to the `if/else`!',
    syntax: 'if (auto x = compute(); x > 0) { ... }',
    codeExample: `#include <iostream>
#include <string>
int main() {
    std::string s = "SK KeyCode";
    if (auto idx = s.find("Key"); idx != std::string::npos) {
        std::cout << "Found at: " << idx << "\\n";
    }
    return 0;
}`,
    lineByLine: [{ line: 'if (auto idx = ...; idx != ...)', explain: 'C++17 init-statement limits `idx` scope strictly to the branch.' }],
    expectedOutput: 'Found at: 3',
    realWorld: 'Clean map lookups (`if (auto it = mp.find(k); it != mp.end())`).',
    commonMistakes: ['Writing `mp[k]` to check existence—`operator[]` inserts a default `0` entry if missing! Use `.find()` or `.count()`.'],
    bestPractices: ['Always use `.find(k)` or `.contains(k)` (C++20) instead of `mp[k]` when checking key existence.'],
    practiceQuestions: ['Check if a key exists in `std::unordered_map` using C++17 `if (auto it = ...)`.'],
    interviewQA: [{ q: 'Why does `if (mp[k])` silently bloat an `unordered_map`?', a: 'Reading `mp[k]` inserts a default-constructed value if `k` is absent; use `mp.find(k)` instead.' }],
    relatedTopics: ['If, Else and Nested If', 'Loops'],
  }),
  t('cpp', {
    slug: 'if-else-nested-if',
    title: 'If, Else, Else-If & Nested If',
    difficulty: 'Beginner',
    readTime: '5 min',
    summary: 'Write clear conditional branches with `bool` expressions in C++.',
    definition: 'C++ `if / else if / else` evaluates boolean conditions cleanly with native `bool` (`true`/`false`).',
    explanation: 'Guard edge cases early (`if (n <= 0) return;`) to keep business logic flat.',
    syntax: 'if (cond) { ... } else if (cond2) { ... } else { ... }',
    codeExample: `#include <iostream>
int main() {
    int marks = 92;
    if (marks >= 90) std::cout << "Grade A+\\n";
    else if (marks >= 75) std::cout << "Grade A\\n";
    else std::cout << "Grade B\\n";
    return 0;
}`,
    lineByLine: [{ line: 'else if (marks >= 75)', explain: 'Checked only when marks < 90.' }],
    expectedOutput: 'Grade A+',
    realWorld: 'Validation and bounds guards.',
    commonMistakes: ['Comparing `float` values with `==` instead of `std::abs(a - b) < 1e-9`.'],
    bestPractices: ['Compare floating-point numbers using an epsilon tolerance `1e-9`.'],
    practiceQuestions: ['Classify a triangle as Equilateral, Isosceles, or Scalene using `if/else`.'],
    interviewQA: [{ q: 'How should two `double` values be compared for equality in C++?', a: 'Check `std::abs(a - b) < 1e-9` rather than `==` because of binary floating-point rounding.' }],
    relatedTopics: ['Loops', 'Break and Continue'],
  }),
  t('cpp', {
    slug: 'loops',
    title: 'Loops (`for`, `while`, `do-while`, Range-For)',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'Iterate cleanly with range-based `for`, index `for`, `while`, and `do-while`.',
    definition: 'C++ supports index `for`, `while`, `do-while`, and C++11 range-based `for (auto& x : container)`.',
    explanation: 'Always use `const auto&` inside range-based `for` when reading objects/strings so you don’t copy every element!',
    syntax: 'for (const auto& item : vec) { ... }',
    codeExample: `#include <iostream>
#include <vector>
int main() {
    std::vector<int> nums = {2, 4, 6};
    int sum = 0;
    for (int x : nums) sum += x;
    std::cout << "Sum: " << sum << "\\n";
    return 0;
}`,
    lineByLine: [{ line: 'for (int x : nums)', explain: 'Cleanly visits every vector element without index bugs.' }],
    expectedOutput: 'Sum: 12',
    realWorld: 'Traversing STL containers cleanly.',
    commonMistakes: ['Erasing or `push_back` inside a range-based `for` loop on the same `vector`—invalidates iterators!'],
    bestPractices: ['Never mutate container size while iterating with range-based `for`.'],
    practiceQuestions: ['Modify every element in a `vector<int>` by doubling it using `for (int& x : v)`.'],
    interviewQA: [{ q: 'Why can `v.push_back()` invalidate iterators on `std::vector`?', a: 'If capacity is exceeded, `vector` allocates a larger buffer and moves all elements, making old pointers/iterators dangle.' }],
    relatedTopics: ['Break and Continue', 'Functions'],
  }),
  t('cpp', {
    slug: 'break-and-continue',
    title: 'Break and Continue',
    difficulty: 'Beginner',
    readTime: '5 min',
    summary: 'Terminate or skip iterations cleanly inside C++ loops.',
    definition: '`break` exits the innermost loop/`switch`; `continue` advances to the next iteration.',
    explanation: 'Prefer `break`/`continue` with early returns over deeply nested `if` blocks inside loops.',
    syntax: 'if (skip) continue; if (found) break;',
    codeExample: `#include <iostream>
int main() {
    for (int i = 1; i <= 5; i++) {
        if (i == 2) continue;
        if (i == 5) break;
        std::cout << i << " ";
    }
    return 0;
}`,
    lineByLine: [{ line: 'if (i == 2) continue;', explain: 'Skips 2 cleanly.' }],
    expectedOutput: '1 3 4 ',
    realWorld: 'Linear search and input validation loops.',
    commonMistakes: ['Forgetting `break` in `switch` inside a `while` loop—remember `break` exits only the `switch`, not the outer `while`!'],
    bestPractices: ['Avoid `goto`; use helper functions with `return` for breaking out of nested loops.'],
    practiceQuestions: ['Find the first negative number in a vector and print its index using `break`.'],
    interviewQA: [{ q: 'How do you exit two nested loops cleanly in C++?', a: 'Extract the nested loops into a function and use `return` when the condition is met.' }],
    relatedTopics: ['Functions', 'Parameters and Return Values'],
  }),
  t('cpp', {
    slug: 'functions',
    title: 'Functions, Overloading & Inline/Lambdas',
    difficulty: 'Intermediate',
    readTime: '7 min',
    summary: 'Write overloaded functions and inline C++11 lambda expressions.',
    definition: 'C++ supports compile-time function overloading (same name, different parameter types/counts) and anonymous lambda closures `[capture](params){}`. ',
    explanation: 'Lambdas shine when passing custom sort comparators like `std::sort(v.begin(), v.end(), [](int a, int b) { return a > b; })`.',
    syntax: 'auto cmp = [](int a, int b) { return a > b; };',
    codeExample: `#include <iostream>
int area(int s) { return s * s; }
int area(int w, int h) { return w * h; }
int main() {
    auto cube = [](int x) { return x * x * x; };
    std::cout << area(4) << " " << area(3, 5) << " " << cube(3) << "\\n";
    return 0;
}`,
    lineByLine: [{ line: 'area(4) vs area(3, 5)', explain: 'Compiler resolves overloaded function at compile time.' }],
    expectedOutput: '16 15 27',
    realWorld: 'Custom STL sort comparators and async callbacks.',
    commonMistakes: ['Trying to overload functions differing ONLY in return type—compiler error!'],
    bestPractices: ['Use lambdas for short local callbacks and `const auto&` parameters.'],
    practiceQuestions: ['Sort a vector of pairs by second element descending using a lambda.'],
    interviewQA: [{ q: 'Can two functions differ ONLY in return type in C++?', a: 'No; function overloading requires different parameter counts, types, or `const`-qualification.' }],
    relatedTopics: ['Parameters and Return Values', 'Arrays'],
  }),
  t('cpp', {
    slug: 'parameters-and-return-values',
    title: 'Parameters (Value, Reference, Defaults & Move)',
    difficulty: 'Intermediate',
    readTime: '7 min',
    summary: 'Choose pass-by-value, `const T&`, `T&`, and default arguments.',
    definition: 'Pass primitives by value, large read-only objects by `const T&`, and mutated outputs by `T&`.',
    explanation: 'Thanks to Return Value Optimization (RVO) in C++17+, returning a local `std::vector` by value is fast with zero copy!',
    syntax: 'std::vector<int> build(int n = 5);',
    codeExample: `#include <iostream>
#include <string>
void greet(const std::string& name, const std::string& batch = "Evening") {
    std::cout << name << " -> " << batch << "\\n";
}
int main() { greet("Riya"); return 0; }`,
    lineByLine: [{ line: 'const std::string& name', explain: 'Zero-copy read-only string parameter.' }],
    expectedOutput: 'Riya -> Evening',
    realWorld: 'High-performance C++ library APIs.',
    commonMistakes: ['Passing `std::vector<int> v` by value into recursive DFS—copies the entire vector on every recursive call (instant TLE)! Always pass `vector<int>& v`!'],
    bestPractices: ['Always pass vectors, strings, and maps by `const &` (or `&` when mutating).'],
    practiceQuestions: ['Explain why omitting `&` on a `vector<int>` parameter in DFS slows code from O(n) to O(n²).'],
    interviewQA: [{ q: 'What is Return Value Optimization (RVO) / Copy Elision?', a: 'The compiler constructs the returned object directly in the caller’s memory slot, avoiding copy/move constructors entirely (guaranteed in C++17).' }],
    relatedTopics: ['Arrays', 'Strings'],
  }),
  t('cpp', {
    slug: 'arrays',
    title: 'Arrays (`C-array` vs `std::array`)',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'Compare raw fixed arrays with modern bounds-safe `std::array<T, N>`.',
    definition: '`std::array<T, N>` wraps fixed-size arrays with `.size()`, iterators, and bounds-checked `.at()` with zero runtime overhead.',
    explanation: 'Unlike raw `int a[5]`, `std::array` never decays implicitly to a pointer and knows its own `.size()`.',
    syntax: '#include <array>\nstd::array<int, 3> a = {1, 2, 3};',
    codeExample: `#include <iostream>
#include <array>
int main() {
    std::array<int, 3> scores = {90, 95, 88};
    std::cout << "Count=" << scores.size() << " First=" << scores[0] << "\\n";
    return 0;
}`,
    lineByLine: [{ line: 'scores.size()', explain: 'Always knows its size cleanly.' }],
    expectedOutput: 'Count=3 First=90',
    realWorld: 'Fixed-size 3D math vectors (`array<float, 3>`) and audio buffers.',
    commonMistakes: ['Using raw C arrays instead of `std::array` or `std::vector` in Modern C++.'],
    bestPractices: ['Use `std::array` for fixed compile-time sizes and `std::vector` for dynamic sizes.'],
    practiceQuestions: ['Sort a `std::array<int, 5>` with `std::sort(a.begin(), a.end())`.'],
    interviewQA: [{ q: 'What is the difference between `arr[i]` and `arr.at(i)`?', a: '`arr[i]` performs no bounds check (faster, UB if out of range); `arr.at(i)` checks bounds and throws `std::out_of_range`.' }],
    relatedTopics: ['Strings', 'Lists and Tuples (vector & tuple)'],
  }),
  t('cpp', {
    slug: 'strings',
    title: 'Strings (`std::string` & `std::string_view`)',
    difficulty: 'Beginner',
    readTime: '7 min',
    summary: 'Manipulate dynamic `std::string` with `substr`, `find`, `push_back`, and `getline`.',
    definition: '`std::string` manages dynamically sized mutable character sequences with value semantics and SSO (Small String Optimization).',
    explanation: 'Compare strings directly with `==`, append in O(1) amortized with `+=` or `.push_back()`, and read full lines with `std::getline(std::cin, s)`.',
    syntax: 'std::string s = "SK"; s += " Classes";',
    codeExample: `#include <iostream>
#include <string>
int main() {
    std::string s = "SK KeyCode";
    std::cout << s.substr(3, 7) << " len=" << s.size() << "\\n";
    return 0;
}`,
    lineByLine: [{ line: 's.substr(3, 7)', explain: 'Extracts 7 chars starting at index 3 ("KeyCode").' }],
    expectedOutput: 'KeyCode len=10',
    realWorld: 'Text parsers and competitive programming string manipulation.',
    commonMistakes: ['Writing `s = s + "a"` inside a loop (creates copies) instead of `s += "a"` or `s.push_back(\'a\')`!'],
    bestPractices: ['Use `+=` / `push_back()` for building strings in loops and `std::string_view` (C++17) for zero-copy read parameters.'],
    practiceQuestions: ['Check if a `std::string` is a palindrome using two pointers `l` and `r`.'],
    interviewQA: [{ q: 'What is Small String Optimization (SSO)?', a: 'Short strings (typically <= 15–22 bytes) are stored directly inside the `std::string` object on the stack without any heap allocation.' }],
    relatedTopics: ['Lists and Tuples (vector & tuple)', 'Dictionaries and Sets'],
  }),
  t('cpp', {
    slug: 'lists-and-tuples',
    title: 'Lists (`std::vector`, `std::list`) & Tuples (`std::tuple`, `std::pair`)',
    difficulty: 'Intermediate',
    readTime: '8 min',
    summary: 'Master `std::vector` dynamic arrays, `std::pair`, and C++17 `std::tuple` structured bindings.',
    definition: '`std::vector<T>` is C++’s dynamic contiguous list; `std::pair` and `std::tuple` hold fixed heterogeneous elements unpackable via `auto [a, b] = ...`.',
    explanation: 'Even when you think you want a doubly-linked `std::list`, `std::vector` is usually much faster in practice due to CPU cache locality!',
    syntax: 'auto [id, name, score] = std::make_tuple(1, "Riya", 98);',
    codeExample: `#include <iostream>
#include <vector>
#include <tuple>
int main() {
    std::vector<std::tuple<std::string, int>> v = {{"C++", 95}, {"DSA", 98}};
    for (const auto& [sub, pts] : v) {
        std::cout << sub << ": " << pts << "\\n";
    }
    return 0;
}`,
    lineByLine: [{ line: 'const auto& [sub, pts]', explain: 'C++17 structured binding unpacking tuple cleanly.' }],
    expectedOutput: 'C++: 95\nDSA: 98',
    realWorld: 'Graph adjacency lists (`vector<vector<pair<int,int>>>`) for Dijkstra.',
    commonMistakes: ['Calling `v.reserve(n)` is often forgotten before pushing `n` items—`reserve()` eliminates repeated reallocations.'],
    bestPractices: ['Prefer `std::vector` over `std::list` by default and call `.reserve(n)` when final size is known.'],
    practiceQuestions: ['Sort a `vector<pair<int, string>>` and unpack elements with structured bindings.'],
    interviewQA: [{ q: 'What is the difference between `v.resize(n)` and `v.reserve(n)`?', a: '`resize(n)` changes `size()` and constructs `n` elements; `reserve(n)` only allocates capacity without creating elements (`size()` stays unchanged).' }],
    relatedTopics: ['Dictionaries and Sets', 'Object-Oriented Programming'],
  }),
  t('cpp', {
    slug: 'dictionaries-and-sets',
    title: 'Dictionaries (`map` / `unordered_map`) & Sets (`set` / `unordered_set`)',
    difficulty: 'Intermediate',
    readTime: '8 min',
    summary: 'Choose between O(log n) sorted `std::map`/`set` and O(1) hash-based `unordered_map`/`set`.',
    definition: '`map`/`set` store keys sorted in a Red-Black Tree (`O(log n)`); `unordered_map`/`unordered_set` use hash buckets (`O(1)` average).',
    explanation: 'Need sorted keys or `lower_bound()` range queries? Pick `map`/`set`. Need fastest exact frequency lookups? Pick `unordered_map`/`unordered_set`.',
    syntax: 'std::unordered_map<std::string, int> freq;',
    codeExample: `#include <iostream>
#include <unordered_map>
#include <set>
int main() {
    std::unordered_map<std::string, int> marks = {{"C++", 96}, {"DSA", 98}};
    std::set<int> uniq = {5, 1, 5, 3};
    std::cout << "DSA=" << marks["DSA"] << " | Min=" << *uniq.begin() << "\\n";
    return 0;
}`,
    lineByLine: [{ line: '*uniq.begin()', explain: 'Returns smallest element `1` since `std::set` keeps items sorted.' }],
    expectedOutput: 'DSA=98 | Min=1',
    realWorld: 'Two-Sum hash maps, ordered leaderboards, and event timelines.',
    commonMistakes: ['Using `unordered_map` without `.reserve()` or custom hash in adversarial CP tests where hash collisions degrade to O(n).'],
    bestPractices: ['Use `std::set` when you need sorted order + `lower_bound()`.'],
    practiceQuestions: ['Count frequency of each integer in `{4, 2, 4, 1, 2}` using `unordered_map<int, int>`.'],
    interviewQA: [{ q: 'Compare `std::map` vs `std::unordered_map`.', a: '`std::map` uses a balanced Red-Black Tree (O(log n), sorted order, range queries); `unordered_map` uses a hash table (O(1) avg, O(n) worst case, unordered).' }],
    relatedTopics: ['Object-Oriented Programming', 'Classes and Objects'],
  }),
  t('cpp', {
    slug: 'object-oriented-programming',
    title: 'Object-Oriented Programming & RAII in C++',
    difficulty: 'Intermediate',
    readTime: '7 min',
    summary: 'Design classes around RAII (Resource Acquisition Is Initialization) and deterministic destructors.',
    definition: 'C++ OOP combines classes, inheritance, virtual polymorphism, and RAII—tying resource lifetimes directly to object scope.',
    explanation: 'When a C++ object leaves scope, its destructor `~ClassName()` runs deterministically—releasing memory, file handles, and mutex locks automatically!',
    syntax: 'class LockGuard { public: LockGuard(...); ~LockGuard(); };',
    codeExample: `#include <iostream>
struct ScopeLogger {
    ScopeLogger() { std::cout << "Enter scope\\n"; }
    ~ScopeLogger() { std::cout << "Exit scope (RAII cleanup)\\n"; }
};
int main() {
    ScopeLogger log;
    std::cout << "Inside main\\n";
    return 0;
}`,
    lineByLine: [{ line: '~ScopeLogger()', explain: 'Runs automatically right before `main()` returns.' }],
    expectedOutput: 'Enter scope\nInside main\nExit scope (RAII cleanup)',
    realWorld: '`std::lock_guard`, `std::unique_ptr`, and `std::ifstream` all use RAII.',
    commonMistakes: ['Putting `delete` manually after functions that might `throw`—use RAII wrappers so cleanup always runs!'],
    bestPractices: ['Follow the Rule of Zero: rely on `std::string`, `std::vector`, and smart pointers so you rarely write manual destructors.'],
    practiceQuestions: ['Explain how `std::unique_ptr` uses RAII to guarantee zero memory leaks.'],
    interviewQA: [{ q: 'What is RAII in C++?', a: 'Resource Acquisition Is Initialization: acquiring a resource in a constructor and releasing it deterministically in the destructor when the object goes out of scope.' }],
    relatedTopics: ['Classes and Objects', 'Constructors'],
  }),
  t('cpp', {
    slug: 'classes-and-objects',
    title: 'Classes, Objects & `struct` vs `class`',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'Understand member visibility, `this` pointer, and `const` member functions.',
    definition: 'In C++, `class` defaults members to `private`, whereas `struct` defaults members to `public`—otherwise both support constructors, methods, and inheritance.',
    explanation: 'Mark read-only getter methods `const` (`int getAge() const`) so they can be called on `const Student&` references!',
    syntax: 'int area() const { return w * h; }',
    codeExample: `#include <iostream>
class Course {
    std::string title;
public:
    Course(std::string t) : title(std::move(t)) {}
    const std::string& name() const { return title; }
};
int main() {
    const Course c("DSA");
    std::cout << c.name() << "\\n";
    return 0;
}`,
    lineByLine: [{ line: 'name() const', explain: 'Allows calling `c.name()` on a `const Course` object.' }],
    expectedOutput: 'DSA',
    realWorld: 'Every C++ domain model and STL container marks read methods `const`.',
    commonMistakes: ['Forgetting `const` on getter methods, breaking calls from `const T&` parameters!'],
    bestPractices: ['Mark every non-mutating member function `const`.'],
    practiceQuestions: ['Explain the sole technical difference between `struct` and `class` in C++.'],
    interviewQA: [{ q: 'What is the ONLY difference between `struct` and `class` in C++?', a: 'Default access & inheritance visibility: `public` for `struct` and `private` for `class`.' }],
    relatedTopics: ['Constructors', 'Inheritance'],
  }),
  t('cpp', {
    slug: 'constructors',
    title: 'Constructors, Initializer Lists & Destructors',
    difficulty: 'Intermediate',
    readTime: '7 min',
    summary: 'Initialize members directly via member initializer lists and understand copy/move constructors.',
    definition: 'A C++ constructor initializes object members via `: field(val)` initializer lists before the constructor body executes.',
    explanation: 'Always initialize `const` members, references, and base classes in the member initializer list `: x(val)` rather than assigning inside `{ ... }`.',
    syntax: 'Student(std::string n, int r) : name(std::move(n)), roll(r) {}',
    codeExample: `#include <iostream>
class Box {
    int size;
public:
    explicit Box(int s = 10) : size(s) {}
    int get() const { return size; }
};
int main() {
    Box b(25);
    std::cout << "Size=" << b.get() << "\\n";
    return 0;
}`,
    lineByLine: [{ line: 'explicit Box(int s = 10)', explain: 'Prevents accidental implicit conversion like `Box b = 25;`.' }],
    expectedOutput: 'Size=25',
    realWorld: 'Preventing sneaky implicit conversions in numeric and string wrapper classes.',
    commonMistakes: ['Assigning members inside `{ this->name = n; }` instead of `: name(n)` (constructs default string first, then overwrites it).'],
    bestPractices: ['Mark single-argument constructors `explicit` and use member initializer lists.'],
    practiceQuestions: ['Write a class with default constructor, parameterized constructor, and `~Destructor()`.'],
    interviewQA: [{ q: 'Why use `explicit` on single-argument constructors?', a: 'It prevents the compiler from silently performing unintended implicit conversions from the argument type into your class.' }],
    relatedTopics: ['Inheritance', 'Polymorphism'],
  }),
  t('cpp', {
    slug: 'inheritance',
    title: 'Inheritance & Virtual Destructors',
    difficulty: 'Intermediate',
    readTime: '7 min',
    summary: 'Derive classes with `public` inheritance and prevent leaks with `virtual` base destructors.',
    definition: 'C++ inheritance (`class Derived : public Base`) reuses base fields/methods; polymorphic base classes MUST declare `virtual ~Base() = default;`.',
    explanation: 'Without a `virtual` destructor on `Base`, deleting a `Derived` instance via `Base* ptr` skips `~Derived()`, leaking derived resources!',
    syntax: 'class Base { public: virtual ~Base() = default; };',
    codeExample: `#include <iostream>
class User {
public:
    virtual ~User() = default;
    virtual std::string role() const { return "Student"; }
};
class Mentor : public User {
public:
    std::string role() const override { return "Mentor"; }
};
int main() {
    Mentor m;
    User& ref = m;
    std::cout << ref.role() << "\\n";
    return 0;
}`,
    lineByLine: [{ line: 'override', explain: 'Verifies at compile time that `User::role() const` matches.' }],
    expectedOutput: 'Mentor',
    realWorld: 'Game engine entity hierarchies (`Entity -> Player / Enemy`).',
    commonMistakes: ['Forgetting `virtual` on a polymorphic base class destructor.'],
    bestPractices: ['Always add `virtual ~Base() = default;` on any class with virtual functions.'],
    practiceQuestions: ['Explain the Diamond Problem in C++ multiple inheritance and how `virtual` inheritance solves it.'],
    interviewQA: [{ q: 'Why must a base class with virtual methods have a virtual destructor?', a: 'So `delete basePtr;` dispatches dynamically to the derived class destructor first before running the base destructor.' }],
    relatedTopics: ['Polymorphism', 'Encapsulation'],
  }),
  t('cpp', {
    slug: 'polymorphism',
    title: 'Polymorphism (`virtual`, vtable & Operator Overloading)',
    difficulty: 'Intermediate',
    readTime: '7 min',
    summary: 'Contrast compile-time overloading/templates with runtime `virtual` vtable dispatch.',
    definition: 'C++ supports both compile-time polymorphism (overloading, templates) and runtime polymorphism (`virtual` functions dispatched via vtable pointers).',
    explanation: 'When you call `shapePtr->area()`, the object’s hidden `vptr` looks up the concrete `Circle::area` or `Square::area` in its class vtable.',
    syntax: 'virtual double area() const = 0;',
    codeExample: `#include <iostream>
struct Shape { virtual int sides() const = 0; virtual ~Shape() = default; };
struct Triangle : Shape { int sides() const override { return 3; } };
int main() {
    Triangle t;
    Shape& s = t;
    std::cout << "Sides: " << s.sides() << "\\n";
    return 0;
}`,
    lineByLine: [{ line: '= 0;', explain: 'Pure virtual method making `Shape` an abstract base class.' }],
    expectedOutput: 'Sides: 3',
    realWorld: 'Plugin interfaces, UI renderers, and audio/physics engines.',
    commonMistakes: ['Passing derived objects by value `void f(Shape s)`—causes **Object Slicing**! Always pass by `Shape&` or `Shape*`.'],
    bestPractices: ['Pass polymorphic types by reference or smart pointer (`std::unique_ptr<Shape>`), never by value.'],
    practiceQuestions: ['Explain what Object Slicing is in C++ and how to avoid it.'],
    interviewQA: [{ q: 'How does C++ implement runtime polymorphism internally?', a: 'Each polymorphic class has a static vtable (virtual function pointer table) and each object stores a hidden `vptr` pointing to its class vtable.' }],
    relatedTopics: ['Encapsulation', 'Abstraction'],
  }),
  t('cpp', {
    slug: 'encapsulation',
    title: 'Encapsulation (`private`, `protected`, `friend`)',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'Guard class invariants using access specifiers and controlled getters/setters.',
    definition: 'C++ enforces `private`, `protected`, and `public` access boundaries strictly at compile time.',
    explanation: 'Declare internal fields `private` by default and expose safe mutators validating invariants (e.g., positive balance).',
    syntax: 'class Wallet { private: int bal = 0; public: void add(int x); };',
    codeExample: `#include <iostream>
class Wallet {
    int bal = 0;
public:
    void deposit(int x) { if (x > 0) bal += x; }
    int balance() const { return bal; }
};
int main() {
    Wallet w; w.deposit(200);
    std::cout << w.balance() << "\\n";
    return 0;
}`,
    lineByLine: [{ line: 'int bal = 0;', explain: 'Private by default inside `class Wallet`.' }],
    expectedOutput: '200',
    realWorld: 'Thread-safe queues wrapping `std::mutex` and `std::queue` privately.',
    commonMistakes: ['Exposing raw non-const references to private vectors (`vector<int>& get()`) allowing external corruption.'],
    bestPractices: ['Return `const T&` from getters rather than mutable references.'],
    practiceQuestions: ['Write a `BankAccount` class encapsulating `balance` with `deposit` and `withdraw`.'],
    interviewQA: [{ q: 'What is a `friend` function in C++?', a: 'A non-member function or class granted access to private/protected members (commonly used for `operator<<` stream printing).' }],
    relatedTopics: ['Abstraction', 'Exception Handling'],
  }),
  t('cpp', {
    slug: 'abstraction',
    title: 'Abstraction (Pure Virtual Interfaces)',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'Define pure abstract interfaces (`= 0`) and hide complex implementation via Pimpl/headers.',
    definition: 'C++ models interfaces using abstract classes containing only pure virtual functions (`= 0`) and a virtual destructor.',
    explanation: 'Separating `.h` public headers from `.cpp` private implementations also provides physical compilation abstraction.',
    syntax: 'class Logger { public: virtual void log(const std::string& m) = 0; virtual ~Logger() = default; };',
    codeExample: `#include <iostream>
struct Storage { virtual void save(const char* s) = 0; virtual ~Storage() = default; };
struct MemoryStorage : Storage { void save(const char* s) override { std::cout << "Saved: " << s << "\\n"; } };
int main() { MemoryStorage ms; ms.save("SKC-01"); return 0; }`,
    lineByLine: [{ line: 'virtual void save(...) = 0;', explain: 'Forces concrete subclasses to implement `save`.' }],
    expectedOutput: 'Saved: SKC-01',
    realWorld: 'Graphics backends (DirectX / Vulkan / OpenGL) behind one abstract `Renderer` interface.',
    commonMistakes: ['Trying to instantiate `Storage s;` directly—compiler rejects abstract classes.'],
    bestPractices: ['Keep interfaces small and focused (Interface Segregation).'],
    practiceQuestions: ['Implement a `ConsoleLogger` and `FileLogger` inheriting an abstract `Logger` interface.'],
    interviewQA: [{ q: 'What makes a C++ class "abstract"?', a: 'Containing at least one pure virtual function (`= 0`).' }],
    relatedTopics: ['Exception Handling', 'File Handling'],
  }),
  t('cpp', {
    slug: 'exception-handling',
    title: 'Exception Handling (`try`, `catch`, `std::exception`)',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'Throw standard exceptions and catch them by `const&` cleanly.',
    definition: 'C++ throws exceptions (`throw std::invalid_argument(...)`) and unwinds the stack running RAII destructors until a matching `catch` handles them.',
    explanation: 'Always throw by value and catch by `const std::exception&` to avoid object slicing and unnecessary copies!',
    syntax: 'try { ... } catch (const std::exception& e) { std::cerr << e.what(); }',
    codeExample: `#include <iostream>
#include <stdexcept>
int divide(int a, int b) {
    if (b == 0) throw std::invalid_argument("Division by zero");
    return a / b;
}
int main() {
    try { std::cout << divide(10, 0); }
    catch (const std::exception& e) { std::cout << "Caught: " << e.what() << "\\n"; }
    return 0;
}`,
    lineByLine: [{ line: 'catch (const std::exception& e)', explain: 'Catches polymorphic exception without slicing `e.what()`.' }],
    expectedOutput: 'Caught: Division by zero',
    realWorld: 'File parsers, `std::stoi`, and `vec.at(i)` bounds exceptions.',
    commonMistakes: ['Catching exceptions by value `catch (std::exception e)`—slices derived messages!'],
    bestPractices: ['Always catch by `const&` and mark non-throwing destructors/moves `noexcept`.'],
    practiceQuestions: ['Catch `std::out_of_range` when calling `vec.at(99)`.'],
    interviewQA: [{ q: 'Why catch C++ exceptions by `const&`?', a: 'It avoids copying the exception object and prevents Object Slicing so virtual `what()` returns the derived error message.' }],
    relatedTopics: ['File Handling', 'Modules and Packages'],
  }),
  t('cpp', {
    slug: 'file-handling',
    title: 'File Handling (`<fstream>`: `ifstream`, `ofstream`)',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'Read and write text/binary files cleanly with RAII `<fstream>` streams.',
    definition: '`std::ifstream` reads files, `std::ofstream` writes files, and `std::fstream` supports both, closing automatically on scope exit.',
    explanation: 'Always check `if (!file)` after opening and read line-by-line via `std::getline(in, line)`.',
    syntax: 'std::ofstream out("notes.txt"); out << "SK Classes\\n";',
    codeExample: `#include <iostream>
#include <fstream>
int main() {
    std::cout << "Use std::ifstream for reading and std::ofstream for writing (auto-closed via RAII).\\n";
    return 0;
}`,
    lineByLine: [{ line: 'RAII auto-close', explain: '`~ofstream()` flushes and closes automatically when leaving scope.' }],
    expectedOutput: 'Use std::ifstream for reading and std::ofstream for writing (auto-closed via RAII).',
    realWorld: 'Config parsers, game save files, and competitive programming file I/O.',
    commonMistakes: ['Reading `while (!in.eof())`—causes an extra duplicate read at EOF! Always use `while (std::getline(in, line))`.'],
    bestPractices: ['Loop with `while (std::getline(in, line))` or `while (in >> token)` rather than `while (!in.eof())`.'],
    practiceQuestions: ['Write a C++ program counting words in an input file via `ifstream`.'],
    interviewQA: [{ q: 'Why is `while (!file.eof())` a bug in C++?', a: '`eof()` becomes true only AFTER a failed read past the end, causing the last line/token to be processed twice.' }],
    relatedTopics: ['Modules and Packages', 'Libraries and Frameworks'],
  }),
  t('cpp', {
    slug: 'modules-and-packages',
    title: 'Headers, Namespaces & C++20 Modules',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'Organize C++ projects across `.hpp`/`.cpp` files, namespaces, and C++20 `import`.',
    definition: 'C++ traditionally separates declarations in `.hpp` headers from definitions in `.cpp` files, while C++20 introduces true `export module` compilation units.',
    explanation: 'Wrap library code in a namespace (`namespace sk { ... }`) to prevent name clashes across dependencies.',
    syntax: '#pragma once\nnamespace sk { int add(int a, int b); }',
    codeExample: `#include <iostream>
namespace sk { int xp() { return 25; } }
int main() { std::cout << "XP: " << sk::xp() << "\\n"; return 0; }`,
    lineByLine: [{ line: 'namespace sk', explain: 'Scopes symbols cleanly under `sk::`.' }],
    expectedOutput: 'XP: 25',
    realWorld: 'Multi-library engines using CMake + vcpkg/Conan package managers.',
    commonMistakes: ['Defining non-inline functions directly inside `.h` headers included in multiple `.cpp` files—causes linker multiple-definition errors!'],
    bestPractices: ['Use `#pragma once` or include guards in every header and mark header-defined helpers `inline`.'],
    practiceQuestions: ['Create a `namespace math` inside `math.hpp`/`math.cpp` and link with `main.cpp`.'],
    interviewQA: [{ q: 'What causes a C++ linker "multiple definition" error?', a: 'Defining a non-inline function or global variable inside a header included by two or more `.cpp` translation units.' }],
    relatedTopics: ['Libraries and Frameworks', 'Advanced Concepts'],
  }),
  t('cpp', {
    slug: 'libraries-and-frameworks',
    title: 'C++ Standard Template Library (STL) & Frameworks',
    difficulty: 'Intermediate',
    readTime: '7 min',
    summary: 'Master `<algorithm>`, `<numeric>`, containers, and major frameworks (Qt, Unreal, Boost).',
    definition: 'The STL provides generic containers (`vector`, `map`, `set`, `priority_queue`), iterators, and `<algorithm>` utilities (`sort`, `lower_bound`, `accumulate`).',
    explanation: 'Competitive programmers and systems engineers rely on `<algorithm>` (`std::sort`, `std::binary_search`, `std::reverse`, `std::next_permutation`) daily.',
    syntax: 'std::sort(v.begin(), v.end());',
    codeExample: `#include <iostream>
#include <vector>
#include <algorithm>
#include <numeric>
int main() {
    std::vector<int> v = {4, 1, 7, 2};
    std::sort(v.begin(), v.end());
    int total = std::accumulate(v.begin(), v.end(), 0);
    std::cout << "Min=" << v.front() << " Max=" << v.back() << " Sum=" << total << "\\n";
    return 0;
}`,
    lineByLine: [{ line: 'std::accumulate(...)', explain: 'Sums container elements cleanly in `<numeric>`.' }],
    expectedOutput: 'Min=1 Max=7 Sum=14',
    realWorld: 'High-speed algorithms in Unreal, Boost.Asio, and gRPC C++.',
    commonMistakes: ['Writing manual bubble sort or linear search when `std::sort` and `std::lower_bound` exist in `<algorithm>`.'],
    bestPractices: ['Know `<algorithm>` utilities (`sort`, `lower_bound`, `upper_bound`, `min_element`, `max_element`).'],
    practiceQuestions: ['Use `std::lower_bound` on a sorted vector to count elements `>= target`.'],
    interviewQA: [{ q: 'What is the time complexity of `std::sort` and what algorithm does it use?', a: 'O(n log n) worst-case via Introsort (a hybrid of QuickSort, HeapSort when recursion deepens, and InsertionSort for small partitions).' }],
    relatedTopics: ['Advanced Concepts', 'Real-World Applications'],
  }),
  t('cpp', {
    slug: 'advanced-concepts',
    title: 'Advanced C++ (Templates, Smart Pointers & Move Semantics)',
    difficulty: 'Advanced',
    readTime: '9 min',
    summary: 'Write generic `template<typename T>`, manage ownership with `unique_ptr`/`shared_ptr`, and move with `std::move`.',
    definition: 'Templates generate type-safe generic code at compile time; Smart Pointers (`unique_ptr`, `shared_ptr`) automate heap ownership; Move Semantics transfer resources without copying.',
    explanation: 'Default to `std::make_unique<T>(...)` for single ownership; use `std::shared_ptr` only when ownership is truly shared across lifetimes.',
    syntax: 'auto ptr = std::make_unique<Student>("Aarav");',
    codeExample: `#include <iostream>
#include <memory>
template <typename T>
T maxVal(T a, T b) { return (a > b) ? a : b; }
int main() {
    auto p = std::make_unique<int>(42);
    std::cout << maxVal(12, 25) << " | ptr=" << *p << "\\n";
    return 0;
}`,
    lineByLine: [{ line: 'std::make_unique<int>(42)', explain: 'Exception-safe heap allocation freed automatically when `p` leaves scope.' }],
    expectedOutput: '25 | ptr=42',
    realWorld: 'Zero-leak systems code in modern C++ engines.',
    commonMistakes: ['Creating cyclic `shared_ptr` references (A -> B -> A)—causes memory leaks unless one side uses `std::weak_ptr`!'],
    bestPractices: ['Never use raw `new`/`delete` in application code; use `std::make_unique` or `std::make_shared`.'],
    practiceQuestions: ['Explain how `std::weak_ptr` breaks `shared_ptr` reference cycles.'],
    interviewQA: [{ q: 'What is the difference between `unique_ptr`, `shared_ptr`, and `weak_ptr`?', a: '`unique_ptr` enforces exclusive ownership (move-only, zero overhead); `shared_ptr` uses atomic reference counting for shared ownership; `weak_ptr` observes a `shared_ptr` without increasing its strong refcount.' }],
    relatedTopics: ['Real-World Applications', 'Best Practices'],
  }),
  t('cpp', {
    slug: 'real-world-applications',
    title: 'Real-World Applications of C++',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'Game engines, browsers, database engines, ML inference runtimes, and HFT systems.',
    definition: 'C++ dominates latency-sensitive, resource-constrained, and high-throughput production infrastructure.',
    explanation: 'Chrome V8, Unreal Engine, TensorRT/llama.cpp, RocksDB, and MySQL Server rely on C++ performance.',
    syntax: '// Priority scheduler using std::priority_queue',
    codeExample: `#include <iostream>
#include <queue>
int main() {
    std::priority_queue<int> pq;
    pq.push(10); pq.push(50); pq.push(30);
    std::cout << "Highest priority: " << pq.top() << "\\n";
    return 0;
}`,
    lineByLine: [{ line: 'std::priority_queue<int>', explain: 'Max-heap returning top element in O(1) and popping in O(log n).' }],
    expectedOutput: 'Highest priority: 50',
    realWorld: 'OS task schedulers, Dijkstra’s algorithm, and real-time matching engines.',
    commonMistakes: ['Forgetting `priority_queue` is a max-heap by default (use `priority_queue<int, vector<int>, greater<int>>` for min-heap).'],
    bestPractices: ['Know both max-heap and `greater<int>` min-heap declarations.'],
    practiceQuestions: ['Implement a min-heap priority queue in C++ and print elements in ascending order.'],
    interviewQA: [{ q: 'How do you declare a min-heap using `std::priority_queue`?', a: '`std::priority_queue<int, std::vector<int>, std::greater<int>> minHeap;`' }],
    relatedTopics: ['Best Practices', 'Interview Questions'],
  }),
  t('cpp', {
    slug: 'best-practices',
    title: 'C++ Best Practices (C++ Core Guidelines)',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'Use RAII, `const` correctness, `nullptr`, range-for, and STL algorithms.',
    definition: 'Modern C++ Core Guidelines prioritize type safety, resource safety (RAII), and zero-cost clarity.',
    explanation: 'Replace `NULL`/`0` with `nullptr`, C-casts `(int)x` with `static_cast<int>(x)`, and manual loops with `<algorithm>`.',
    syntax: 'int n = static_cast<int>(ratio);',
    codeExample: `#include <iostream>
int main() {
    double ratio = 9.75;
    int rounded = static_cast<int>(ratio);
    int *p = nullptr;
    std::cout << rounded << " null=" << (p == nullptr) << "\\n";
    return 0;
}`,
    lineByLine: [{ line: 'static_cast<int>(ratio)', explain: 'Explicit, greppable, type-checked C++ cast.' }],
    expectedOutput: '9 null=1',
    realWorld: 'Google C++ Style Guide and LLVM coding standards.',
    commonMistakes: ['Using C-style `(Type)val` casts instead of `static_cast` / `dynamic_cast`.'],
    bestPractices: ['Run Clang-Tidy and AddressSanitizer during development.'],
    practiceQuestions: ['List the 4 named C++ casts (`static_cast`, `dynamic_cast`, `const_cast`, `reinterpret_cast`).'],
    interviewQA: [{ q: 'Why prefer `nullptr` over `NULL` in C++?', a: '`NULL` is integer `0` which causes overload ambiguity between `f(int)` and `f(int*)`; `nullptr` has type `std::nullptr_t` matching only pointers.' }],
    relatedTopics: ['Interview Questions', 'Practical Projects'],
  }),
  t('cpp', {
    slug: 'interview-questions',
    title: 'C++ Interview Questions & Answers',
    difficulty: 'Intermediate',
    readTime: '8 min',
    summary: 'Virtual functions/vtable, Rule of 3/5/0, lvalue vs rvalue, and smart pointers.',
    definition: 'C++ interviews evaluate object lifetime, memory safety, polymorphism, and STL complexity.',
    explanation: 'Be ready to explain lvalues vs rvalues (`int&&`), Rule of Zero/Five, virtual destructors, and `vector` vs `list` cache locality.',
    syntax: '// Rule of 0: use RAII types so compiler generates copy/move/destructor safely',
    codeExample: `#include <iostream>
#include <utility>
#include <string>
int main() {
    std::string a = "SK KeyCode";
    std::string b = std::move(a);
    std::cout << "Moved b=" << b << "\\n";
    return 0;
}`,
    lineByLine: [{ line: 'std::move(a)', explain: 'Casts `a` to an rvalue reference, transferring its internal buffer to `b` without copying!' }],
    expectedOutput: 'Moved b=SK KeyCode',
    realWorld: 'Moving huge vectors/strings cleanly across threads and containers.',
    commonMistakes: ['Reading the value of `a` after `std::move(a)` (moved-from objects are valid but in an unspecified state).'],
    bestPractices: ['Only `std::move` objects you are finished using or are about to reassign.'],
    practiceQuestions: ['Explain the Rule of Three vs Rule of Five vs Rule of Zero.'],
    interviewQA: [
      { q: 'What is the Rule of Five in C++?', a: 'If a class manually manages a resource and defines any of: Destructor, Copy Constructor, Copy Assignment, Move Constructor, or Move Assignment, it should explicitly define (or `= default`/`= delete`) all five.' },
      { q: 'What is an lvalue vs an rvalue?', a: 'An lvalue has an identifiable memory address and persists beyond a single expression (`x`); an rvalue is a temporary value (`5`, `a + b`) that can be moved from.' },
    ],
    relatedTopics: ['Practical Projects', 'Java Introduction'],
  }),
  t('cpp', {
    slug: 'practical-projects',
    title: 'C++ Practical Projects',
    difficulty: 'Intermediate',
    readTime: '8 min',
    summary: 'Build an In-Memory Student DB, Custom Smart Pointer, and Graph Shortest-Path CLI.',
    definition: 'Hands-on C++ projects unite classes, STL containers, algorithms, and RAII memory management.',
    explanation: 'Build a Leaderboard Manager using `std::unordered_map` + `std::sort` with lambda comparators.',
    syntax: 'std::sort(rows.begin(), rows.end(), [](const auto& a, const auto& b){ return a.second > b.second; });',
    codeExample: `#include <iostream>
#include <vector>
#include <algorithm>
int main() {
    std::vector<std::pair<std::string, int>> lb = {{"Aarav", 120}, {"Riya", 210}, {"Kabir", 175}};
    std::sort(lb.begin(), lb.end(), [](const auto& a, const auto& b) { return a.second > b.second; });
    std::cout << "Topper: " << lb[0].first << " (" << lb[0].second << " XP)\\n";
    return 0;
}`,
    lineByLine: [{ line: 'lb[0].first', explain: 'Prints top-ranked student after sorting descending by XP.' }],
    expectedOutput: 'Topper: Riya (210 XP)',
    realWorld: 'Game leaderboards, ranking engines, and analytics sorters.',
    commonMistakes: ['Returning `a.second >= b.second` in a sort comparator—violates strict weak ordering and can crash `std::sort`! Always use `>` or `<`.'],
    bestPractices: ['Comparators in `std::sort` must NEVER return `true` for equal elements (use `<` or `>`, never `<=` or `>=`).'],
    practiceQuestions: ['Build a Bank Management CLI in C++ supporting deposit, withdraw, and sorted balance report.'],
    interviewQA: [{ q: 'Why must a `std::sort` comparator satisfy Strict Weak Ordering (`<` not `<=`)?', a: 'If `cmp(x, x)` returns true, QuickSort/Introsort pointer scans can run past array bounds causing segmentation faults.' }],
    relatedTopics: ['Java Introduction'],
  }),
];

module.exports = { cTopics, cppTopics };
