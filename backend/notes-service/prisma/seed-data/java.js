const { makeTopic } = require('./builder');

function t(cfg) {
  return makeTopic({ lang: 'java', ...cfg });
}

const javaTopics = [
  t({
    slug: 'introduction',
    title: 'Introduction to Java',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'Learn Java’s "Write Once, Run Anywhere" JVM philosophy and enterprise strength.',
    definition: 'Java is a high-level, object-oriented, statically typed, class-based programming language running on the Java Virtual Machine (JVM).',
    explanation: 'Java source code (`.java`) compiles to platform-independent bytecode (`.class`), which the JVM executes on Windows, Linux, macOS, and Android servers cleanly with automatic garbage collection.',
    syntax: 'public class Main { public static void main(String[] args) { ... } }',
    codeExample: `public class Main {
    public static void main(String[] args) {
        System.out.println("Welcome to SK Classes Java Track!");
    }
}`,
    lineByLine: [
      { line: 'public class Main', explain: 'Class name must match file name `Main.java`.' },
      { line: 'public static void main(String[] args)', explain: 'JVM entry-point method signature.' },
    ],
    expectedOutput: 'Welcome to SK Classes Java Track!',
    realWorld: 'Spring Boot microservices, Android apps, Kafka, Elasticsearch, and banking backends.',
    commonMistakes: ['Saving `public class Main` in a file named `Test.java`—filename must match the public class name!'],
    bestPractices: ['Use Java 17 or Java 21 LTS for modern `var`, `record`, and switch expressions.'],
    practiceQuestions: ['Print your name and course using `System.out.println`.'],
    interviewQA: [{ q: 'Why is Java called platform-independent?', a: 'Java compiles to bytecode (`.class`), which any OS-specific JVM can execute without recompiling source code.' }],
    relatedTopics: ['History and Features', 'Installation and Setup'],
  }),
  t({
    slug: 'history-and-features',
    title: 'History & Features of Java (JDK, JRE, JVM)',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'From James Gosling (1995) to Java 21 Records, Sealed Classes, and Virtual Threads.',
    definition: 'Created by James Gosling at Sun Microsystems in 1995, Java separates JDK (developer compiler + tools), JRE (runtime libraries), and JVM (bytecode execution engine).',
    explanation: 'Java 8 introduced Lambdas & Streams; Java 11 added `var` and HTTP Client; Java 17/21 brought `record` data classes, pattern matching, and lightweight Virtual Threads.',
    syntax: 'record Student(String id, String name) {}',
    codeExample: `public class Main {
    record Course(String name, int weeks) {}
    public static void main(String[] args) {
        var c = new Course("Java + DSA", 16);
        System.out.println(c);
    }
}`,
    lineByLine: [{ line: 'record Course(...)', explain: 'Java 16+ concise immutable data carrier auto-generating equals/hashCode/toString.' }],
    expectedOutput: 'Course[name=Java + DSA, weeks=16]',
    realWorld: 'Immutable API DTOs in Spring Boot 3.',
    commonMistakes: ['Confusing JDK (includes `javac` compiler) with JVM (only runs compiled bytecode).'],
    bestPractices: ['Prefer `record` for immutable DTOs instead of verbose boilerplate POJOs.'],
    practiceQuestions: ['Explain the relationship between JVM, JRE, and JDK.'],
    interviewQA: [{ q: 'Compare JDK, JRE, and JVM.', a: 'JVM executes bytecode; JRE = JVM + standard core libraries; JDK = JRE + compiler (`javac`), debugger, and developer tools.' }],
    relatedTopics: ['Installation and Setup', 'First Program (Hello World)'],
  }),
  t({
    slug: 'installation-and-setup',
    title: 'Installation & Setup (JDK, javac & Maven/Gradle)',
    difficulty: 'Beginner',
    readTime: '5 min',
    summary: 'Install OpenJDK LTS, configure JAVA_HOME, and compile/run `.java` files.',
    definition: 'Install Eclipse Temurin / OpenJDK 21, verify `java -version` and `javac -version`, and manage multi-file projects with Maven or Gradle.',
    explanation: 'Since Java 11, you can run single-file scripts directly with `java Main.java` without running `javac` manually first!',
    syntax: 'javac Main.java && java Main',
    codeExample: `public class Main {
    public static void main(String[] args) {
        System.out.println("Java Version: " + System.getProperty("java.version"));
    }
}`,
    lineByLine: [{ line: 'System.getProperty("java.version")', explain: 'Reads active JVM version at runtime.' }],
    expectedOutput: 'Java Version: 21.0.x',
    realWorld: 'Maven (`pom.xml`) and Gradle (`build.gradle`) orchestrate Spring Boot builds in CI/CD.',
    commonMistakes: ['Adding `bin` folder inside `JAVA_HOME` (JAVA_HOME should point to JDK root; `%JAVA_HOME%\\bin` goes in PATH).'],
    bestPractices: ['Install JDK 21 LTS via SDKMAN or Adoptium Temurin.'],
    practiceQuestions: ['Run `javac -version` and `java -version` in your terminal.'],
    interviewQA: [{ q: 'What is bytecode in Java?', a: 'Intermediate instruction set stored in `.class` files generated by `javac` and executed/JIT-compiled by the JVM.' }],
    relatedTopics: ['First Program (Hello World)', 'Syntax and Basic Structure'],
  }),
  t({
    slug: 'hello-world',
    title: 'First Program (Hello World)',
    difficulty: 'Beginner',
    readTime: '4 min',
    summary: 'Write and execute your first Java class with System.out.println.',
    definition: 'Every Java application starts execution inside `public static void main(String[] args)`.',
    explanation: '`main` is `public` so the JVM can invoke it from outside, `static` so the JVM calls it without instantiating the class, and `void` because it returns nothing.',
    syntax: 'System.out.println("Hello, World!");',
    codeExample: `public class Main {
    public static void main(String[] args) {
        System.out.println("Hello, World!");
        System.out.printf("SK %s %d%n", "KeyCode", 2026);
    }
}`,
    lineByLine: [{ line: 'System.out.printf(...)', explain: 'Formatted output with `%n` platform-safe newline.' }],
    expectedOutput: 'Hello, World!\nSK KeyCode 2026',
    realWorld: 'CLI utilities and server bootstrap entry points.',
    commonMistakes: ['Omitting `static` on `main`—JVM throws `Main method is not static`.'],
    bestPractices: ['Use `System.out.println` for demos and SLF4J/Logback for production apps.'],
    practiceQuestions: ['Print 2 lines using `System.out.print` and `System.out.println`.'],
    interviewQA: [{ q: 'Why is `main` declared `static` in Java?', a: 'So the JVM can invoke `Main.main()` at startup without first having to construct an instance of `Main`.' }],
    relatedTopics: ['Syntax and Basic Structure', 'Variables'],
  }),
  t({
    slug: 'syntax-and-basic-structure',
    title: 'Syntax and Basic Structure',
    difficulty: 'Beginner',
    readTime: '5 min',
    summary: 'Packages, imports, class naming conventions, statements, and Javadoc comments.',
    definition: 'Java organizes source files into reverse-domain `package` namespaces, `import` statements, PascalCase classes, and camelCase methods/variables.',
    explanation: 'Statements end with `;`, blocks use `{ }`, and `/** ... */` Javadoc comments generate HTML documentation.',
    syntax: 'package com.skclasses.app;\nimport java.util.List;',
    codeExample: `/** Calculates student percentage. */
public class Main {
    public static void main(String[] args) {
        final int TOTAL = 500;
        int scored = 450;
        System.out.println("Percentage: " + (scored * 100.0 / TOTAL) + "%");
    }
}`,
    lineByLine: [{ line: 'final int TOTAL = 500;', explain: '`final` marks constants unmodifiable after assignment.' }],
    expectedOutput: 'Percentage: 90.0%',
    realWorld: 'Enterprise Java package layout (`controller`, `service`, `repository`, `model`).',
    commonMistakes: ['Putting `package` declaration after `import` statements—`package` must always be line 1!'],
    bestPractices: ['Follow Java naming: `PascalCase` classes, `camelCase` methods/fields, `UPPER_SNAKE_CASE` constants.'],
    practiceQuestions: ['Add a Javadoc comment above a helper method.'],
    interviewQA: [{ q: 'What is `java.lang`?', a: 'The core Java package (`String`, `Math`, `System`, `Object`, `Integer`) imported automatically into every Java file.' }],
    relatedTopics: ['Variables', 'Data Types'],
  }),
  t({
    slug: 'variables',
    title: 'Variables (`final`, Local, Instance & Static)',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'Distinguish local stack variables, per-object instance fields, and shared `static` fields.',
    definition: 'Java variables require an explicit type (or Java 10+ local `var`) and belong to local, instance, or class (`static`) scope.',
    explanation: 'Local variables inside methods MUST be explicitly assigned before reading; instance/static fields receive default values (`0`, `false`, `null`).',
    syntax: 'var count = 10; final String BRAND = "SK Classes";',
    codeExample: `public class Main {
    static int totalStudents = 0;
    public static void main(String[] args) {
        var batch = "Evening";
        totalStudents++;
        System.out.println(batch + " | Count: " + totalStudents);
    }
}`,
    lineByLine: [{ line: 'static int totalStudents = 0;', explain: 'Shared across the entire class rather than per object.' }],
    expectedOutput: 'Evening | Count: 1',
    realWorld: 'Application counters, logger instances (`private static final Logger`), and local `var` readability.',
    commonMistakes: ['Using `var` for class fields or method parameters—`var` is ONLY allowed for initialized local variables!'],
    bestPractices: ['Mark variables `final` whenever reassignment is not intended.'],
    practiceQuestions: ['Declare a `static final double PI = 3.14159` and compute circle area.'],
    interviewQA: [{ q: 'Can `var` be used for class fields or method return types in Java?', a: 'No; `var` is strictly for local variables with an initializer (and lambda parameters since Java 11).' }],
    relatedTopics: ['Data Types', 'Operators'],
  }),
  t({
    slug: 'data-types',
    title: 'Data Types (8 Primitives vs Reference & Wrappers)',
    difficulty: 'Beginner',
    readTime: '7 min',
    summary: 'Master byte, short, int, long, float, double, char, boolean, and Wrapper classes.',
    definition: 'Java has 8 primitive types (`byte`, `short`, `int`, `long`, `float`, `double`, `char`, `boolean`) and Object reference types (`String`, Arrays, `Integer`).',
    explanation: 'Java Collections (`ArrayList<Integer>`) cannot store primitives directly, so Java provides Wrapper classes (`Integer`, `Double`, `Boolean`) with autoboxing/unboxing.',
    syntax: 'long pop = 1_400_000_000L; double gpa = 9.25;',
    codeExample: `public class Main {
    public static void main(String[] args) {
        int a = 42;
        long big = 9_000_000_000L;
        double rate = 98.5;
        boolean ok = true;
        System.out.println(a + " " + big + " " + rate + " " + ok);
    }
}`,
    lineByLine: [{ line: '9_000_000_000L', explain: 'Underscores improve readability and `L` suffix marks a `long` literal.' }],
    expectedOutput: '42 9000000000 98.5 true',
    realWorld: 'Database IDs (`Long`), financial amounts (`BigDecimal`), and JSON models.',
    commonMistakes: ['Comparing `Integer` wrappers `1000 == 1000` with `==` (Integer cache only covers `-128..127`)—always use `.equals()`!'],
    bestPractices: ['Always compare objects and Wrapper classes (`Integer`, `String`) with `.equals()`, never `==`.'],
    practiceQuestions: ['Test `Integer a = 200, b = 200; System.out.println((a == b) + " " + a.equals(b));`.'],
    interviewQA: [{ q: 'Why does `Integer.valueOf(100) == Integer.valueOf(100)` return true while `200 == 200` returns false?', a: 'JVM caches `Integer` instances from -128 to 127; outside that range, distinct `Integer` objects are allocated so `==` compares references instead of values.' }],
    relatedTopics: ['Operators', 'Conditional Statements'],
  }),
  t({
    slug: 'operators',
    title: 'Operators & Precedence in Java',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'Arithmetic, relational, logical short-circuiting, ternary, `instanceof`, and bitwise shifts.',
    definition: 'Java operators perform math, boolean comparisons, bit shifts (`<<`, `>>`, `>>>` unsigned right shift), and type checks (`instanceof`).',
    explanation: 'Use `>>>` (unsigned right shift) for computing safe midpoints `(l + r) >>> 1` without signed integer overflow!',
    syntax: 'int mid = (low + high) >>> 1;',
    codeExample: `public class Main {
    public static void main(String[] args) {
        int a = 15, b = 4;
        String res = (a % b == 3) ? "Remainder 3" : "Other";
        System.out.println("Div=" + (a / b) + " | " + res);
    }
}`,
    lineByLine: [{ line: '(a % b == 3) ? ...', explain: 'Ternary expression evaluating condition cleanly.' }],
    expectedOutput: 'Div=3 | Remainder 3',
    realWorld: 'Binary search midpoint `(low + high) >>> 1` (famously fixed in `Arrays.binarySearch`!).',
    commonMistakes: ['Using `==` instead of `.equals()` on `String` objects.'],
    bestPractices: ['Use `Objects.equals(a, b)` to compare nullable objects safely without NullPointerException.'],
    practiceQuestions: ['Check if an object `Object x = "SK";` is a String using Java 16 pattern `if (x instanceof String s)`.'],
    interviewQA: [{ q: 'What is the difference between `>>` and `>>>` in Java?', a: '`>>` is arithmetic signed right shift (preserves sign bit); `>>>` is logical unsigned right shift (fills left bits with 0).' }],
    relatedTopics: ['Conditional Statements', 'If, Else and Nested If'],
  }),
  t({
    slug: 'conditional-statements',
    title: 'Conditional Statements (`switch` & Java 14+ Switch Expressions)',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'Use classic `switch` and modern arrow `switch` expressions returning values.',
    definition: 'Modern Java arrow `switch` (`case "A" -> ...`) eliminates fall-through bugs and can return values directly as an expression.',
    explanation: 'Java `switch` works on `int`, `char`, `enum`, and `String` (since Java 7).',
    syntax: 'String time = switch (batch) { case "Morning" -> "8 AM"; default -> "6 PM"; };',
    codeExample: `public class Main {
    public static void main(String[] args) {
        String batch = "Evening";
        String msg = switch (batch) {
            case "Morning" -> "8:00 AM";
            case "Evening" -> "6:00 PM";
            default -> "Flexible";
        };
        System.out.println("Batch time: " + msg);
    }
}`,
    lineByLine: [{ line: 'case "Evening" -> "6:00 PM";', explain: 'Modern switch expression with zero fall-through.' }],
    expectedOutput: 'Batch time: 6:00 PM',
    realWorld: 'Enum command dispatchers and HTTP status mapping.',
    commonMistakes: ['Passing `null` directly into a classic `switch (str)`—throws NullPointerException (check null first or use Java 21 `case null`).'],
    bestPractices: ['Prefer modern arrow `switch` expressions (`->`) over verbose `break`-filled blocks.'],
    practiceQuestions: ['Write a switch expression returning days in a month for month numbers 1–12.'],
    interviewQA: [{ q: 'What types can be switched on in Java?', a: 'Primitives (`byte`, `short`, `char`, `int`), their Wrappers, `enum`, `String`, and in Java 21+ any type via Pattern Matching.' }],
    relatedTopics: ['If, Else and Nested If', 'Loops'],
  }),
  t({
    slug: 'if-else-nested-if',
    title: 'If, Else, Else-If & Nested If',
    difficulty: 'Beginner',
    readTime: '5 min',
    summary: 'Write strict boolean branching logic in Java.',
    definition: 'Java `if` conditions MUST evaluate strictly to `boolean` (`true`/`false`)—integers like `if (1)` do not compile in Java!',
    explanation: 'Because Java enforces strict boolean conditions, classic C mistakes like `if (x = 5)` are caught immediately at compile time.',
    syntax: 'if (score >= 40) { ... } else { ... }',
    codeExample: `public class Main {
    public static void main(String[] args) {
        int marks = 84;
        if (marks >= 90) System.out.println("A+");
        else if (marks >= 75) System.out.println("A");
        else System.out.println("B");
    }
}`,
    lineByLine: [{ line: 'else if (marks >= 75)', explain: 'Evaluates strictly boolean condition.' }],
    expectedOutput: 'A',
    realWorld: 'Spring Security permission checks and form validation.',
    commonMistakes: ['Comparing Strings with `if (role == "ADMIN")` instead of `if ("ADMIN".equals(role))`!'],
    bestPractices: ['Write `"ADMIN".equals(role)` (Yoda check) so even if `role` is `null`, it returns `false` without throwing `NullPointerException`.'],
    practiceQuestions: ['Check if a nullable String equals `"Java"` safely without NPE.'],
    interviewQA: [{ q: 'Why write `"SK".equals(input)` instead of `input.equals("SK")`?', a: 'If `input` is `null`, `input.equals("SK")` throws `NullPointerException`, whereas `"SK".equals(input)` safely returns `false`.' }],
    relatedTopics: ['Loops', 'Break and Continue'],
  }),
  t({
    slug: 'loops',
    title: 'Loops (`for`, `while`, `do-while`, Enhanced `for-each`)',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'Iterate arrays and collections using classic, while, do-while, and enhanced for-each loops.',
    definition: 'Java provides index `for`, `while`, `do-while`, and enhanced `for (Type item : collection)` loops.',
    explanation: 'Use enhanced for-each (`for (String c : courses)`) whenever you do not need the index.',
    syntax: 'for (String item : list) { System.out.println(item); }',
    codeExample: `public class Main {
    public static void main(String[] args) {
        int[] nums = {10, 20, 30};
        int sum = 0;
        for (int n : nums) sum += n;
        System.out.println("Sum = " + sum);
    }
}`,
    lineByLine: [{ line: 'for (int n : nums)', explain: 'Enhanced for-each loop reading every element cleanly.' }],
    expectedOutput: 'Sum = 60',
    realWorld: 'Iterating `List<Application>` rows and summing orders.',
    commonMistakes: ['Removing elements from an `ArrayList` inside an enhanced `for-each` loop—throws `ConcurrentModificationException`! Use `Iterator.remove()` or `list.removeIf(...)`.'],
    bestPractices: ['Use `list.removeIf(cond)` (Java 8+) for filtering lists cleanly in place.'],
    practiceQuestions: ['Print elements of an `int[]` in reverse order using an index `for` loop.'],
    interviewQA: [{ q: 'What causes `ConcurrentModificationException` during a loop in Java?', a: 'Modifying a collection’s structure (`add`/`remove`) directly while iterating with a fail-fast Iterator/for-each loop; use `Iterator.remove()` or `removeIf()`.' }],
    relatedTopics: ['Break and Continue', 'Methods (Functions)'],
  }),
  t({
    slug: 'break-and-continue',
    title: 'Break, Continue & Labeled Loops',
    difficulty: 'Beginner',
    readTime: '5 min',
    summary: 'Control single and nested loop execution with `break`, `continue`, and optional labels.',
    definition: '`break` exits the innermost loop/`switch`; `continue` skips to the next iteration; Java also supports labeled `break outer;` for breaking nested loops.',
    explanation: 'Prefer returning from a helper method for nested loops, or use labeled `break outer;` sparingly when scanning 2D matrices.',
    syntax: 'outer: for (...) { for (...) { if (hit) break outer; } }',
    codeExample: `public class Main {
    public static void main(String[] args) {
        for (int i = 1; i <= 5; i++) {
            if (i == 3) continue;
            if (i == 5) break;
            System.out.print(i + " ");
        }
    }
}`,
    lineByLine: [{ line: 'if (i == 3) continue;', explain: 'Skips 3 and proceeds to 4.' }],
    expectedOutput: '1 2 4 ',
    realWorld: 'Searching 2D grids and early exit validations.',
    commonMistakes: ['Writing `break` inside a nested loop expecting both loops to stop.'],
    bestPractices: ['Keep loop exit logic clean with early helper `return`s.'],
    practiceQuestions: ['Search a 2D `int[][]` matrix and stop immediately using labeled `break outer;`.'],
    interviewQA: [{ q: 'Does Java have a `goto` statement?', a: '`goto` is a reserved keyword in Java (unused/illegal); labeled `break` and `continue` handle structured multi-loop exits safely.' }],
    relatedTopics: ['Functions (Methods)', 'Parameters and Return Values'],
  }),
  t({
    slug: 'functions',
    title: 'Methods (Functions) & Method Overloading',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'Write `static` and instance methods plus compile-time method overloading.',
    definition: 'In Java, functions inside classes are called **methods**, supporting compile-time overloading by parameter signature.',
    explanation: 'Keep methods focused on single responsibilities and document public APIs clearly.',
    syntax: 'static int add(int a, int b) { return a + b; }',
    codeExample: `public class Main {
    static int add(int a, int b) { return a + b; }
    static double add(double a, double b) { return a + b; }
    public static void main(String[] args) {
        System.out.println(add(2, 3) + " | " + add(2.5, 3.5));
    }
}`,
    lineByLine: [{ line: 'add(int, int) vs add(double, double)', explain: 'Method overloading resolved at compile time.' }],
    expectedOutput: '5 | 6.0',
    realWorld: '`String.valueOf(...)` and `Arrays.sort(...)` are heavily overloaded in the JDK.',
    commonMistakes: ['Trying to define nested functions inside `main()`—Java methods must live at class level (use lambdas for local functions).'],
    bestPractices: ['Name methods as clear verbs (`calculateFee`, `findById`).'],
    practiceQuestions: ['Write overloaded `area(double r)` and `area(double w, double h)` methods.'],
    interviewQA: [{ q: 'What is the difference between Method Overloading and Method Overriding?', a: 'Overloading happens in the same class with different parameter lists (compile-time polymorphism); Overriding redefines a superclass method with the same signature in a subclass (runtime polymorphism).' }],
    relatedTopics: ['Parameters and Return Values', 'Arrays'],
  }),
  t({
    slug: 'parameters-and-return-values',
    title: 'Parameters (Pass-by-Value & Varargs `...`)',
    difficulty: 'Intermediate',
    readTime: '7 min',
    summary: 'Understand why Java is ALWAYS pass-by-value (even for object references) and use varargs.',
    definition: 'Java passes all arguments strictly by value—for objects, a copy of the object reference is passed by value; varargs (`int... nums`) accept variable arguments.',
    explanation: 'Inside a method, mutating `student.setName("X")` affects the caller’s object, but reassigning `student = new Student()` does NOT affect the caller’s reference!',
    syntax: 'static int sum(int... nums) { ... }',
    codeExample: `public class Main {
    static int sum(int... nums) {
        int s = 0;
        for (int n : nums) s += n;
        return s;
    }
    public static void main(String[] args) {
        System.out.println(sum(10, 20, 30));
    }
}`,
    lineByLine: [{ line: 'int... nums', explain: 'Varargs compiles into an `int[]` array inside the method.' }],
    expectedOutput: '60',
    realWorld: '`String.format(fmt, Object... args)` and `List.of(...)` use varargs.',
    commonMistakes: ['Putting varargs before other parameters—varargs MUST be the last parameter.'],
    bestPractices: ['Keep varargs last and avoid returning `null` from collection-returning methods (return `List.of()` instead).'],
    practiceQuestions: ['Prove in code why `swap(Integer a, Integer b)` does not swap caller variables in Java.'],
    interviewQA: [{ q: 'Is Java pass-by-value or pass-by-reference?', a: 'Strictly pass-by-value: primitive values are copied, and object references (memory addresses) are ALSO copied by value.' }],
    relatedTopics: ['Arrays', 'Strings'],
  }),
  t({
    slug: 'arrays',
    title: 'Arrays (`int[]`, 2D & `java.util.Arrays`)',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'Create fixed-length arrays and sort/search/fill cleanly with `java.util.Arrays`.',
    definition: 'A Java array is a fixed-length object storing uniform elements with a `.length` property and bounds checking (`ArrayIndexOutOfBoundsException`).',
    explanation: 'Use `Arrays.sort(arr)`, `Arrays.binarySearch(arr, key)`, and `Arrays.toString(arr)` instead of printing raw array hashes like `[I@15db9742`!',
    syntax: 'Arrays.sort(nums); System.out.println(Arrays.toString(nums));',
    codeExample: `import java.util.Arrays;
public class Main {
    public static void main(String[] args) {
        int[] a = {30, 10, 20};
        Arrays.sort(a);
        System.out.println(Arrays.toString(a));
    }
}`,
    lineByLine: [{ line: 'Arrays.toString(a)', explain: 'Formats array contents cleanly instead of object hashcode.' }],
    expectedOutput: '[10, 20, 30]',
    realWorld: 'DP tables (`int[][] dp`) and fixed-size buffers.',
    commonMistakes: ['Writing `System.out.println(arr)` directly—prints `[I@...` instead of elements!'],
    bestPractices: ['Use `Arrays.toString()` for 1D and `Arrays.deepToString()` for 2D arrays.'],
    practiceQuestions: ['Sort a 5-element array and find `20` via `Arrays.binarySearch`.'],
    interviewQA: [{ q: 'Why does `arr.length` have no parentheses while `str.length()` does?', a: '`length` is a final field on array objects; `length()` is a method on the `String` class.' }],
    relatedTopics: ['Strings', 'Lists and Tuples (ArrayList & Records)'],
  }),
  t({
    slug: 'strings',
    title: 'Strings, String Pool & `StringBuilder`',
    difficulty: 'Intermediate',
    readTime: '7 min',
    summary: 'Understand String immutability, the JVM String Pool, and O(n) `StringBuilder`.',
    definition: 'Java `String` is immutable and interned in the String Constant Pool; `StringBuilder` provides mutable, fast string building.',
    explanation: 'Concatenating Strings with `+=` inside a loop creates `O(n)` temporary objects -> `O(n²)` time! Always use `StringBuilder` inside loops.',
    syntax: 'StringBuilder sb = new StringBuilder(); sb.append("SK");',
    codeExample: `public class Main {
    public static void main(String[] args) {
        StringBuilder sb = new StringBuilder("SK");
        sb.append(" KeyCode");
        System.out.println(sb.toString() + " | equal: " + "SK KeyCode".equals(sb.toString()));
    }
}`,
    lineByLine: [{ line: 'StringBuilder', explain: 'Mutates internal char/byte buffer without allocating a new String every append.' }],
    expectedOutput: 'SK KeyCode | equal: true',
    realWorld: 'Building CSV exports, SQL builders, and HTML/JSON strings.',
    commonMistakes: ['Comparing Strings with `==` instead of `.equals()`.'],
    bestPractices: ['Use `StringBuilder` in loops; use `String` literals and `.equals()` everywhere.'],
    practiceQuestions: ['Reverse a String using `new StringBuilder(s).reverse().toString()`.'],
    interviewQA: [{ q: 'Compare `String`, `StringBuilder`, and `StringBuffer`.', a: '`String` is immutable; `StringBuilder` is mutable and fast (not thread-safe—use inside methods); `StringBuffer` is mutable and `synchronized` (thread-safe, slower).' }],
    relatedTopics: ['Lists and Tuples', 'Dictionaries and Sets'],
  }),
  t({
    slug: 'lists-and-tuples',
    title: 'Lists (`ArrayList`, `LinkedList`) & Tuples (`record` / `List.of`)',
    difficulty: 'Intermediate',
    readTime: '7 min',
    summary: 'Master dynamic `ArrayList<T>`, immutable `List.of()`, and Java `record` tuples.',
    definition: '`ArrayList<T>` is Java’s resizable array list (`O(1)` random access); Java `record` models fixed typed tuple records concisely.',
    explanation: 'Program to the `List<String>` interface (`List<String> list = new ArrayList<>()`) rather than locking variables to `ArrayList`.',
    syntax: 'List<String> courses = new ArrayList<>(List.of("Java", "DSA"));',
    codeExample: `import java.util.*;
public class Main {
    record Pair(String course, int score) {}
    public static void main(String[] args) {
        List<Pair> rows = new ArrayList<>();
        rows.add(new Pair("Java", 95));
        rows.add(new Pair("DSA", 98));
        System.out.println(rows);
    }
}`,
    lineByLine: [{ line: 'record Pair(String course, int score)', explain: 'Compact immutable tuple-like record in modern Java.' }],
    expectedOutput: '[Pair[course=Java, score=95], Pair[course=DSA, score=98]]',
    realWorld: 'Spring Data JPA repository lists (`List<Application>`) and DTO records.',
    commonMistakes: ['Calling `.add()` on `List.of(...)` or `Arrays.asList(...)`—`List.of` is immutable and throws `UnsupportedOperationException`!'],
    bestPractices: ['Wrap `new ArrayList<>(List.of(...))` when a mutable list is needed.'],
    practiceQuestions: ['Sort a `List<Pair>` by `score` descending using `Comparator.comparingInt(Pair::score).reversed()`.'],
    interviewQA: [{ q: 'Compare `ArrayList` vs `LinkedList` in Java.', a: '`ArrayList` is backed by a dynamic array (O(1) `get(i)`, cache-friendly—preferred 95% of the time); `LinkedList` is a doubly linked list (O(n) `get(i)`, extra node memory, implements `Deque`).' }],
    relatedTopics: ['Dictionaries and Sets', 'Object-Oriented Programming'],
  }),
  t({
    slug: 'dictionaries-and-sets',
    title: 'Maps (`HashMap`, `TreeMap`) & Sets (`HashSet`, `TreeSet`)',
    difficulty: 'Intermediate',
    readTime: '8 min',
    summary: 'Use `HashMap` with `getOrDefault`/`merge` and `HashSet` for fast O(1) lookups.',
    definition: '`HashMap<K, V>` stores key-value pairs in hash buckets (`O(1)` avg); `HashSet<T>` stores unique items; `TreeMap`/`TreeSet` keep keys sorted (`O(log n)`).',
    explanation: 'Use `map.getOrDefault(key, 0) + 1` or `map.merge(key, 1, Integer::sum)` for clean frequency counting!',
    syntax: 'map.merge(word, 1, Integer::sum);',
    codeExample: `import java.util.*;
public class Main {
    public static void main(String[] args) {
        Map<String, Integer> freq = new HashMap<>();
        for (String w : List.of("java", "dsa", "java")) freq.merge(w, 1, Integer::sum);
        Set<String> unique = new TreeSet<>(freq.keySet());
        System.out.println(freq + " | Sorted keys: " + unique);
    }
}`,
    lineByLine: [{ line: 'freq.merge(w, 1, Integer::sum)', explain: 'Inserts 1 if absent or sums existing count cleanly.' }],
    expectedOutput: '{java=2, dsa=1} | Sorted keys: [dsa, java]',
    realWorld: 'In-memory caches, indexing, and LeetCode HashMap solutions.',
    commonMistakes: ['Using custom objects as `HashMap` keys without overriding BOTH `equals()` and `hashCode()`!'],
    bestPractices: ['Always override `equals()` and `hashCode()` together (or use a `record`, which generates both!).'],
    practiceQuestions: ['Explain the `equals()` and `hashCode()` contract in Java.'],
    interviewQA: [{ q: 'How does `HashMap` handle hash collisions in Java 8+?', a: 'Buckets store entries in a linked list initially, and convert to a balanced Red-Black Tree once a bucket exceeds 8 entries (`TREEIFY_THRESHOLD`), improving worst-case lookup from O(n) to O(log n).' }],
    relatedTopics: ['Object-Oriented Programming', 'Classes and Objects'],
  }),
  t({
    slug: 'object-oriented-programming',
    title: 'Object-Oriented Programming in Java',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'Apply the 4 OOP pillars—Encapsulation, Inheritance, Polymorphism, and Abstraction—in Java.',
    definition: 'Java is a purely class-based OOP language where every function and state lives inside classes and interfaces.',
    explanation: 'Model real-world entities cleanly, favor composition ("has-a") over deep inheritance ("is-a"), and code to interfaces.',
    syntax: 'interface Payment { void pay(double amt); }',
    codeExample: `public class Main {
    interface Greetable { String greet(); }
    static class Student implements Greetable {
        public String greet() { return "Hello from Java OOP!"; }
    }
    public static void main(String[] args) {
        Greetable g = new Student();
        System.out.println(g.greet());
    }
}`,
    lineByLine: [{ line: 'Greetable g = new Student();', explain: 'Interface reference holding a concrete implementation.' }],
    expectedOutput: 'Hello from Java OOP!',
    realWorld: 'Spring Boot dependency injection injects interfaces (`UserRepository`, `PaymentService`).',
    commonMistakes: ['Overusing inheritance when composition (`class Car { private Engine engine; }`) is cleaner.'],
    bestPractices: ['Favor composition over inheritance and program to interfaces (`List`, `Map`, `Service`).'],
    practiceQuestions: ['Give an example of "is-a" (Inheritance) vs "has-a" (Composition).'],
    interviewQA: [{ q: 'Why does Java disallow multiple inheritance of classes?', a: 'To avoid the Diamond Problem (ambiguity when two parent classes implement the same method differently); Java supports multiple inheritance of interfaces instead.' }],
    relatedTopics: ['Classes and Objects', 'Constructors'],
  }),
  t({
    slug: 'classes-and-objects',
    title: 'Classes, Objects, `this` & Object Lifecycle',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'Create classes on the JVM heap and understand `this` and garbage collection.',
    definition: 'A Java `class` defines fields and methods; `new ClassName()` allocates an object on the JVM heap managed by Garbage Collection.',
    explanation: 'Use `this.field = field;` inside constructors/setters to disambiguate instance fields from parameters.',
    syntax: 'Student s = new Student("Aarav");',
    codeExample: `public class Main {
    static class Course {
        String title;
        Course(String title) { this.title = title; }
        void show() { System.out.println("Course: " + this.title); }
    }
    public static void main(String[] args) {
        new Course("Core Java").show();
    }
}`,
    lineByLine: [{ line: 'this.title = title;', explain: 'Assigns parameter to instance field.' }],
    expectedOutput: 'Course: Core Java',
    realWorld: 'Domain entities and service beans.',
    commonMistakes: ['Accessing instance fields from a `static` method without an object instance.'],
    bestPractices: ['Override `toString()` on model classes for readable logs.'],
    practiceQuestions: ['Create a `Book` class with `title`, `author`, and custom `toString()`.'],
    interviewQA: [{ q: 'What is the root superclass of EVERY class in Java?', a: '`java.lang.Object` (providing `equals`, `hashCode`, `toString`, `getClass`).' }],
    relatedTopics: ['Constructors', 'Inheritance'],
  }),
  t({
    slug: 'constructors',
    title: 'Constructors, Overloading & `this()` Chaining',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'Initialize objects with overloaded constructors and `this(...)` chaining.',
    definition: 'A constructor shares the exact class name with no return type and runs automatically when `new` creates an object.',
    explanation: 'If you write NO constructors, Java adds a default no-arg constructor; once you define ANY constructor, the compiler stops adding the default one automatically.',
    syntax: 'Student(String name) { this(name, "Morning"); }',
    codeExample: `public class Main {
    static class Batch {
        String name, slot;
        Batch(String name) { this(name, "Evening"); }
        Batch(String name, String slot) { this.name = name; this.slot = slot; }
    }
    public static void main(String[] args) {
        Batch b = new Batch("Java");
        System.out.println(b.name + " - " + b.slot);
    }
}`,
    lineByLine: [{ line: 'this(name, "Evening");', explain: 'Chains to the 2-arg constructor avoiding duplicate logic.' }],
    expectedOutput: 'Java - Evening',
    realWorld: 'Spring / Jackson JSON deserialization often expects a no-arg constructor or `@JsonCreator`.',
    commonMistakes: ['Adding a parameterized constructor and breaking frameworks expecting a no-arg constructor.'],
    bestPractices: ['Chain simpler overloaded constructors into one canonical constructor via `this(...)`.'],
    practiceQuestions: ['Create a `Ticket` class with 1-arg and 3-arg constructors chained via `this(...)`.'],
    interviewQA: [{ q: 'Can a constructor be `private` in Java?', a: 'Yes—used in Singleton patterns, factory classes (`Math` / `Collections`), and Builder patterns.' }],
    relatedTopics: ['Inheritance', 'Polymorphism'],
  }),
  t({
    slug: 'inheritance',
    title: 'Inheritance (`extends`, `super` & `@Override`)',
    difficulty: 'Intermediate',
    readTime: '7 min',
    summary: 'Extend parent classes safely with `@Override` and `super(...)`.',
    definition: 'Java classes inherit from one superclass via `extends`, calling `super(...)` as the first statement of subclass constructors.',
    explanation: 'Always annotate overridden methods with `@Override` so the compiler catches signature typos!',
    syntax: 'class Child extends Parent { @Override void work() { super.work(); } }',
    codeExample: `public class Main {
    static class User { String role() { return "Student"; } }
    static class Admin extends User { @Override String role() { return "Admin"; } }
    public static void main(String[] args) {
        User u = new Admin();
        System.out.println(u.role());
    }
}`,
    lineByLine: [{ line: '@Override', explain: 'Compile-time verification that `role()` overrides `User.role()`.' }],
    expectedOutput: 'Admin',
    realWorld: 'Exception hierarchies (`RuntimeException`) and custom servlets.',
    commonMistakes: ['Making a class `final` or method `final` and wondering why it cannot be extended/overridden.'],
    bestPractices: ['Always write `@Override` on overridden methods and limit inheritance depth.'],
    practiceQuestions: ['Create `Employee` and `Manager extends Employee` adding a `bonus` field.'],
    interviewQA: [{ q: 'What does the `final` keyword do on a variable, method, and class?', a: '`final` variable cannot be reassigned; `final` method cannot be overridden; `final` class (like `String`) cannot be subclassed.' }],
    relatedTopics: ['Polymorphism', 'Encapsulation'],
  }),
  t({
    slug: 'polymorphism',
    title: 'Polymorphism (Runtime Dynamic Dispatch)',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'Invoke subclass-specific behavior dynamically through parent or interface references.',
    definition: 'Runtime polymorphism (dynamic method dispatch) resolves overridden method calls based on the actual runtime object type rather than the reference type.',
    explanation: 'If `Shape s = new Circle(3);`, calling `s.area()` executes `Circle.area()` at runtime!',
    syntax: 'for (Shape s : shapes) System.out.println(s.area());',
    codeExample: `public class Main {
    interface Notifier { String send(); }
    public static void main(String[] args) {
        Notifier[] list = { () -> "Email sent", () -> "WhatsApp sent" };
        for (Notifier n : list) System.out.println(n.send());
    }
}`,
    lineByLine: [{ line: '() -> "Email sent"', explain: 'Functional interface lambda implementing `Notifier` concisely.' }],
    expectedOutput: 'Email sent\nWhatsApp sent',
    realWorld: 'Strategy pattern for payments, notifications, and sorting comparators.',
    commonMistakes: ['Remembering `static` methods are hidden, NOT overridden—polymorphism applies only to instance methods!'],
    bestPractices: ['Use `@FunctionalInterface` on single-abstract-method interfaces so lambdas work cleanly.'],
    practiceQuestions: ['Explain why `static` methods do not participate in runtime polymorphism in Java.'],
    interviewQA: [{ q: 'Can you override a `static` or `private` method in Java?', a: 'No; `private` methods are invisible to subclasses and `static` methods belong to the class (defining the same static method hides it rather than overriding dynamically).' }],
    relatedTopics: ['Encapsulation', 'Abstraction'],
  }),
  t({
    slug: 'encapsulation',
    title: 'Encapsulation (`private`, `protected`, `public` & Getters/Setters)',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'Protect class invariants with `private` fields and validated getters/setters.',
    definition: 'Java encapsulation marks fields `private` (or `protected`) and exposes controlled `public` getters/setters or domain methods.',
    explanation: 'Never blindly generate setters for fields that shouldn’t change (like `applicationId`)—expose domain actions like `deposit(amount)` instead of `setBalance()`.',
    syntax: 'private double balance; public double getBalance() { return balance; }',
    codeExample: `public class Main {
    static class Account {
        private int balance = 0;
        public void deposit(int amt) { if (amt > 0) balance += amt; }
        public int getBalance() { return balance; }
    }
    public static void main(String[] args) {
        Account a = new Account(); a.deposit(500);
        System.out.println("Balance: " + a.getBalance());
    }
}`,
    lineByLine: [{ line: 'private int balance', explain: 'Blocks external `a.balance = -999` tampering.' }],
    expectedOutput: 'Balance: 500',
    realWorld: 'Immutable models and validated JPA entities.',
    commonMistakes: ['Returning mutable internal `Date` or `List` directly from a getter without defensive copy (`Collections.unmodifiableList`).'],
    bestPractices: ['Return unmodifiable copies (`List.copyOf(items)`) when exposing internal collections.'],
    practiceQuestions: ['Explain the 4 access levels in Java: `public`, `protected`, package-private (default), and `private`.'],
    interviewQA: [{ q: 'What is the default access modifier in Java if none is specified?', a: 'Package-private: accessible to all classes within the exact same package, but not outside it.' }],
    relatedTopics: ['Abstraction', 'Exception Handling'],
  }),
  t({
    slug: 'abstraction',
    title: 'Abstraction (`abstract class` vs `interface`)',
    difficulty: 'Intermediate',
    readTime: '7 min',
    summary: 'Compare Java `abstract` classes and `interface`s (including Java 8 `default` methods).',
    definition: 'An `abstract class` defines partial shared state/implementation; an `interface` defines a pure capability contract (supporting `default` and `static` methods since Java 8).',
    explanation: 'A class can `extends` only ONE abstract class, but `implements` MULTIPLE interfaces.',
    syntax: 'interface Exportable { void export(); default void log() { ... } }',
    codeExample: `public class Main {
    abstract static class Report { abstract String title(); void print() { System.out.println("== " + title()); } }
    static class PdfReport extends Report { String title() { return "SK Admission PDF"; } }
    public static void main(String[] args) { new PdfReport().print(); }
}`,
    lineByLine: [{ line: 'abstract String title();', explain: 'Subclasses supply title while inheriting `print()`.' }],
    expectedOutput: '== SK Admission PDF',
    realWorld: 'Java `Comparable<T>`, `AutoCloseable`, and `List<T>` interfaces.',
    commonMistakes: ['Trying to instantiate `new Report()` directly.'],
    bestPractices: ['Use `interface` by default; choose `abstract class` only when subclasses share non-static state fields.'],
    practiceQuestions: ['Compare `abstract class` vs `interface` in Java 8+.'],
    interviewQA: [{ q: 'When should you choose an `abstract class` over an `interface` in Java?', a: 'When related subclasses need to share common instance fields (state) or `protected`/package-private constructors and helper methods.' }],
    relatedTopics: ['Exception Handling', 'File Handling'],
  }),
  t({
    slug: 'exception-handling',
    title: 'Exception Handling (Checked vs Unchecked & Try-With-Resources)',
    difficulty: 'Intermediate',
    readTime: '8 min',
    summary: 'Master `try/catch/finally`, Checked vs RuntimeException, and `try (Resource r = ...)` auto-closing.',
    definition: 'Java splits `Throwable` into `Error` (JVM fatal), **Checked Exceptions** (`IOException`, must catch or declare `throws`), and **Unchecked Exceptions** (`RuntimeException`, like `NullPointerException`).',
    explanation: 'Always use Java 7+ **try-with-resources** (`try (Scanner sc = ...)`) for `AutoCloseable` files/DB connections so resources close automatically!',
    syntax: 'try (var reader = Files.newBufferedReader(path)) { ... }',
    codeExample: `public class Main {
    public static void main(String[] args) {
        try {
            int x = Integer.parseInt("abc");
            System.out.println(x);
        } catch (NumberFormatException e) {
            System.out.println("Invalid number handled safely!");
        }
    }
}`,
    lineByLine: [{ line: 'catch (NumberFormatException e)', explain: 'Catches specific unchecked parsing error cleanly.' }],
    expectedOutput: 'Invalid number handled safely!',
    realWorld: 'Spring `@RestControllerAdvice` global exception handlers.',
    commonMistakes: ['Catching broad `Throwable` or `Exception` silently without logging.'],
    bestPractices: ['Always prefer try-with-resources over manual `finally { close(); }`.'],
    practiceQuestions: ['Write a custom `class InvalidMobileException extends RuntimeException`.'],
    interviewQA: [{ q: 'What is the difference between Checked and Unchecked exceptions in Java?', a: 'Checked exceptions (`IOException`, `SQLException`) are checked at compile time and require `try/catch` or `throws`; Unchecked (`RuntimeException` subclasses) are not compiler-enforced.' }],
    relatedTopics: ['File Handling', 'Modules and Packages'],
  }),
  t({
    slug: 'file-handling',
    title: 'File Handling (`java.nio.file.Files` & Streams)',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'Read and write UTF-8 files concisely using modern Java 11+ `Files.readString` / `writeString`.',
    definition: 'Modern Java replaces verbose `BufferedReader`/`FileWriter` boilerplate with `java.nio.file.Files` and `Path.of(...)`.',
    explanation: '`Files.readString(Path.of("notes.txt"))` reads a whole UTF-8 text file in one line, while `Files.lines(path)` streams massive files lazily!',
    syntax: 'String text = Files.readString(Path.of("data.txt"));',
    codeExample: `import java.nio.file.Path;
public class Main {
    public static void main(String[] args) {
        Path p = Path.of("data", "admissions.csv");
        System.out.println("Target NIO path: " + p);
    }
}`,
    lineByLine: [{ line: 'Path.of("data", "admissions.csv")', explain: 'Cross-platform NIO.2 path builder.' }],
    expectedOutput: 'Target NIO path: data\\admissions.csv (or data/admissions.csv)',
    realWorld: 'Config loaders, log processors, and Spring file upload handlers.',
    commonMistakes: ['Forgetting to close legacy `BufferedReader` streams when not using `Files` or try-with-resources.'],
    bestPractices: ['Use `java.nio.file.Files` + `Path.of` instead of legacy `java.io.File`.'],
    practiceQuestions: ['Write a Java snippet streaming lines from a large CSV via `try (var lines = Files.lines(p))`.'],
    interviewQA: [{ q: 'Why prefer `java.nio.file.Files` over legacy `java.io.File`?', a: 'NIO.2 provides better error exceptions (instead of silent boolean false), UTF-8 defaults, atomic moves, and Stream integration.' }],
    relatedTopics: ['Modules and Packages', 'Libraries and Frameworks'],
  }),
  t({
    slug: 'modules-and-packages',
    title: 'Packages, JARs & Java Module System (JPMS)',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'Structure packages, build executable JARs, and understand Java 9+ `module-info.java`.',
    definition: 'Packages group related classes into namespaces matching directory trees; JARs bundle `.class` files and manifests for deployment.',
    explanation: 'Spring Boot compiles entire microservices into self-contained "fat JARs" run via `java -jar app.jar`.',
    syntax: 'package com.skclasses.admission;',
    codeExample: `public class Main {
    public static void main(String[] args) {
        System.out.println("Package class loader ready: " + Main.class.getName());
    }
}`,
    lineByLine: [{ line: 'Main.class.getName()', explain: 'Displays fully qualified class name including package.' }],
    expectedOutput: 'Package class loader ready: Main',
    realWorld: 'Deploying Spring Boot services as Dockerized `java -jar app.jar` containers.',
    commonMistakes: ['Putting classes in the default (unnamed) package—real apps always use reverse-domain packages like `com.skclasses.*`.'],
    bestPractices: ['Always organize real Java apps under a clear root package (`com.company.project`).'],
    practiceQuestions: ['Explain the Maven standard directory layout (`src/main/java` and `src/test/java`).'],
    interviewQA: [{ q: 'What is a Fat/Uber JAR in Spring Boot?', a: 'A single executable `.jar` packaging compiled application classes together with all third-party library dependencies and an embedded server (Tomcat/Netty).' }],
    relatedTopics: ['Libraries and Frameworks', 'Advanced Concepts'],
  }),
  t({
    slug: 'libraries-and-frameworks',
    title: 'Java Libraries & Frameworks (Spring Boot, JUnit, Hibernate)',
    difficulty: 'Intermediate',
    readTime: '7 min',
    summary: 'Explore Spring Boot, Spring Data JPA/Hibernate, Jackson, and JUnit 5.',
    definition: 'Java’s enterprise ecosystem centers around Spring Boot for REST microservices, Hibernate/JPA for ORM, and JUnit 5 + Mockito for automated testing.',
    explanation: 'Spring Boot removes XML boilerplate with annotations like `@RestController`, `@Service`, `@Repository`, and auto-configuration.',
    syntax: '@RestController @RequestMapping("/api/admission")',
    codeExample: `public class Main {
    public static void main(String[] args) {
        System.out.println("Java Enterprise Stack: Spring Boot + JPA + JUnit 5");
    }
}`,
    lineByLine: [{ line: 'Spring Boot + JPA + JUnit 5', explain: 'Industry-standard enterprise Java stack.' }],
    expectedOutput: 'Java Enterprise Stack: Spring Boot + JPA + JUnit 5',
    realWorld: 'Banking APIs, FinTech gateways, Amazon, and Netflix backend services.',
    commonMistakes: ['Injecting fields with `@Autowired` instead of clean constructor injection.'],
    bestPractices: ['Always use constructor injection in Spring services so dependencies are `final` and easy to unit test.'],
    practiceQuestions: ['Explain the 3 layers in a Spring Boot REST API: Controller -> Service -> Repository.'],
    interviewQA: [{ q: 'Why is Constructor Injection preferred over `@Autowired` field injection in Spring?', a: 'Constructor injection makes dependencies `final`/immutable, enables plain unit testing without Spring context, and fails fast on missing beans or circular dependencies.' }],
    relatedTopics: ['Advanced Concepts', 'Real-World Applications'],
  }),
  t({
    slug: 'advanced-concepts',
    title: 'Advanced Java (Streams API, Optional, Generics & Virtual Threads)',
    difficulty: 'Advanced',
    readTime: '9 min',
    summary: 'Write declarative Java 8+ Stream pipelines, eliminate NPEs with `Optional`, and scale with concurrency.',
    definition: 'Streams transform collections declaratively (`filter -> map -> collect`); `Optional<T>` models nullable return values explicitly; `ExecutorService`/Virtual Threads run concurrent tasks.',
    explanation: 'Remember Streams are **lazy**—intermediate ops (`filter`, `map`) do not run until a terminal op (`toList`, `sum`, `count`) is invoked!',
    syntax: 'var top = scores.stream().filter(s -> s >= 80).toList();',
    codeExample: `import java.util.*;
public class Main {
    public static void main(String[] args) {
        int sum = List.of(1, 2, 3, 4, 5).stream()
            .filter(n -> n % 2 == 0)
            .mapToInt(n -> n * n)
            .sum();
        System.out.println("Even squares sum: " + sum);
    }
}`,
    lineByLine: [{ line: '.filter(...).mapToInt(...).sum()', explain: 'Declarative zero-boxing Stream pipeline.' }],
    expectedOutput: 'Even squares sum: 20',
    realWorld: 'Processing database streams, parallel batch tasks, and null-safe repository lookups (`Optional<Application>`).',
    commonMistakes: ['Calling `optional.get()` without checking `isPresent()`—use `.orElse(...)` or `.orElseThrow(...)` instead!'],
    bestPractices: ['Never call `Optional.get()` directly; use `orElse`, `orElseThrow`, or `map`.'],
    practiceQuestions: ['Group a `List<Student>` by `course` using `Collectors.groupingBy(Student::course)`.'],
    interviewQA: [{ q: 'What is Java 21 Virtual Threads (`Executors.newVirtualThreadPerTaskExecutor()`)?', a: 'Lightweight JVM-managed threads that block cheaply on I/O without tying up OS platform threads, enabling millions of concurrent requests.' }],
    relatedTopics: ['Real-World Applications', 'Best Practices'],
  }),
  t({
    slug: 'real-world-applications',
    title: 'Real-World Applications of Java',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'Enterprise microservices, Android apps, big data (Spark/Kafka), and financial systems.',
    definition: 'Java powers mission-critical enterprise backends, high-throughput messaging (Apache Kafka), and Android applications.',
    explanation: 'Strong typing, battle-tested JVM GC/JIT observability, and backward compatibility make Java a top enterprise choice.',
    syntax: '// Thread-safe concurrent counter with AtomicInteger',
    codeExample: `import java.util.concurrent.atomic.AtomicInteger;
public class Main {
    public static void main(String[] args) {
        AtomicInteger seq = new AtomicInteger(0);
        System.out.println("ID #" + seq.incrementAndGet() + ", #" + seq.incrementAndGet());
    }
}`,
    lineByLine: [{ line: 'AtomicInteger', explain: 'Lock-free thread-safe counter for concurrent request IDs.' }],
    expectedOutput: 'ID #1, #2',
    realWorld: 'Concurrent ID/sequence generators and metrics counters.',
    commonMistakes: ['Using plain `count++` across multiple threads (race condition!) instead of `AtomicInteger` or `synchronized`.'],
    bestPractices: ['Use `java.util.concurrent` (`ConcurrentHashMap`, `AtomicInteger`, `CompletableFuture`) instead of manual low-level `wait/notify`.'],
    practiceQuestions: ['Explain why `ConcurrentHashMap` scales better than `Collections.synchronizedMap`.'],
    interviewQA: [{ q: 'Why is `ConcurrentHashMap` faster than `Hashtable`?', a: '`Hashtable` locks the entire map on every read/write; `ConcurrentHashMap` allows lock-free reads and fine-grained per-bucket synchronization on writes.' }],
    relatedTopics: ['Best Practices', 'Interview Questions'],
  }),
  t({
    slug: 'best-practices',
    title: 'Java Best Practices (Effective Java)',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'Apply Effective Java principles: immutability, try-with-resources, interface types, and equals/hashCode.',
    definition: 'Clean Java favors immutable objects (`record`, `final`), interface-typed variables (`List`, `Map`), and explicit exception handling.',
    explanation: 'Minimize mutability, avoid `float`/`double` for money (use `BigDecimal`), and never return `null` arrays/collections.',
    syntax: 'BigDecimal fee = new BigDecimal("4999.00");',
    codeExample: `import java.math.BigDecimal;
public class Main {
    public static void main(String[] args) {
        BigDecimal fee = new BigDecimal("1000.00");
        BigDecimal gst = fee.multiply(new BigDecimal("0.18"));
        System.out.println("Total: " + fee.add(gst));
    }
}`,
    lineByLine: [{ line: 'new BigDecimal("1000.00")', explain: 'Always construct BigDecimal from String, never `new BigDecimal(0.1)`!' }],
    expectedOutput: 'Total: 1180.00',
    realWorld: 'Financial billing engines and e-commerce checkout math.',
    commonMistakes: ['Calling `new BigDecimal(0.1)` which passes imprecise binary double `0.10000000000000000555...`!'],
    bestPractices: ['Always pass String literals to `new BigDecimal("0.1")` or use `BigDecimal.valueOf(0.1)`.'],
    practiceQuestions: ['Compare `0.1 + 0.2` in `double` vs `BigDecimal`.'],
    interviewQA: [{ q: 'Why is `String` immutable in Java?', a: 'Immutability enables String Pool sharing (memory savings), thread safety, safe HashMap key caching (`hashCode` cached), and security for URLs/class names.' }],
    relatedTopics: ['Interview Questions', 'Practical Projects'],
  }),
  t({
    slug: 'interview-questions',
    title: 'Java Interview Questions & Answers',
    difficulty: 'Intermediate',
    readTime: '8 min',
    summary: 'JVM memory (Heap/Stack/Metaspace), Garbage Collection, HashMap internals, and `volatile`/`synchronized`.',
    definition: 'Core Java interviews test JVM internals, Collections, OOP contracts, Multithreading, and Java 8+ Streams.',
    explanation: 'Understand Stack (method frames & local variables) vs Heap (all objects & Garbage Collector), `==` vs `.equals()`, and `HashMap` bucket collision trees.',
    syntax: '// JVM: Stack (per thread) vs Heap (shared objects + GC)',
    codeExample: `public class Main {
    public static void main(String[] args) {
        String a = new String("SK");
        String b = new String("SK");
        System.out.println("== : " + (a == b) + " | equals: " + a.equals(b));
    }
}`,
    lineByLine: [{ line: 'a == b vs a.equals(b)', explain: 'Demonstrates reference comparison vs logical string equality.' }],
    expectedOutput: '== : false | equals: true',
    realWorld: 'Classic #1 Core Java screening question.',
    commonMistakes: ['Forgetting that `String s = "SK"` (pool literal) vs `new String("SK")` (new heap object) behave differently under `==`.'],
    bestPractices: ['Always use `.equals()` for value equality in Java.'],
    practiceQuestions: ['Explain Garbage Collection Generational Hypothesis (Eden, Survivor, Old Gen).'],
    interviewQA: [
      { q: 'What is the difference between `final`, `finally`, and `finalize`?', a: '`final` restricts reassignment/overriding/inheritance; `finally` runs cleanup after `try/catch`; `finalize()` is a deprecated pre-GC hook removed in modern Java.' },
      { q: 'What does `volatile` mean in Java multithreading?', a: 'It guarantees reads/writes go straight to main memory (visibility across threads) and prevents instruction reordering, though it does NOT make compound `x++` atomic.' },
    ],
    relatedTopics: ['Practical Projects', 'C# Introduction'],
  }),
  t({
    slug: 'practical-projects',
    title: 'Java Practical Projects',
    difficulty: 'Intermediate',
    readTime: '8 min',
    summary: 'Build a Student Admission CLI, Thread-Safe Rate Limiter, and Spring Boot Notes API.',
    definition: 'Practical Java projects unite OOP records, Collections, Streams, file NIO, and clean exception handling.',
    explanation: 'Build an interactive Student Marks & Rank Report Generator using `record`, `List`, and Streams.',
    syntax: 'students.stream().sorted(Comparator.comparingInt(Student::marks).reversed()).toList()',
    codeExample: `import java.util.*;
public class Main {
    record Student(String name, int marks) {}
    public static void main(String[] args) {
        var list = List.of(new Student("Aarav", 88), new Student("Riya", 96), new Student("Kabir", 91));
        list.stream()
            .sorted(Comparator.comparingInt(Student::marks).reversed())
            .forEach(s -> System.out.println(s.name() + ": " + s.marks()));
    }
}`,
    lineByLine: [{ line: 'Comparator.comparingInt(Student::marks).reversed()', explain: 'Sorts cleanly from highest marks to lowest.' }],
    expectedOutput: 'Riya: 96\nKabir: 91\nAarav: 88',
    realWorld: 'Exam rank lists and Spring Boot reporting endpoints.',
    commonMistakes: ['Trying to call `Collections.sort(list)` directly on an immutable `List.of(...)`—use `.stream().sorted()...` instead!'],
    bestPractices: ['Use non-mutating `.stream().sorted()` on immutable `List.of()` collections.'],
    practiceQuestions: ['Build a Java CLI managing Admissions with `HashMap<String, Application>` and NIO file backup.'],
    interviewQA: [{ q: 'How do you sort a custom `List<Student>` by marks descending and then name ascending?', a: '`list.sort(Comparator.comparingInt(Student::marks).reversed().thenComparing(Student::name));`' }],
    relatedTopics: ['C# Introduction'],
  }),
];

module.exports = { javaTopics };
