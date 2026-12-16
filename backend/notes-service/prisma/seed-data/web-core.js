const { makeTopic } = require('./builder');

function t(lang, cfg) {
  return makeTopic({ lang, ...cfg });
}

const htmlTopics = [
  t('html', {
    slug: 'introduction',
    title: 'Introduction to HTML5',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'Understand how HTML structures every web page using semantic tags and the DOM tree.',
    definition: 'HTML (HyperText Markup Language) is the standard markup language used to structure content on the World Wide Web.',
    explanation: 'Every website you visit—from Google Search to SK KeyCode—relies on HTML as its structural skeleton. HTML uses paired and self-closing tags to tell browsers what is a heading, paragraph, link, image, table, or form. Modern HTML5 adds semantic tags like `<header>`, `<main>`, `<article>`, and `<footer>` so search engines and screen readers understand page meaning, not just visual layout.',
    syntax: '<tagname attribute="value">Content</tagname>',
    codeExample: `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>SK Classes Portal</title>
  </head>
  <body>
    <h1>Welcome to SK KeyCode</h1>
    <p>Learn web development step by step.</p>
  </body>
</html>`,
    lineByLine: [
      { line: '<!DOCTYPE html>', explain: 'Tells the browser to render this document in modern HTML5 standards mode.' },
      { line: '<html lang="en">', explain: 'Root element of the page with the English language attribute for accessibility.' },
      { line: '<head>...</head>', explain: 'Holds metadata, character encoding, title, and stylesheet links not shown on the canvas.' },
      { line: '<body>...</body>', explain: 'Contains all visible headings, paragraphs, images, and interactive elements.' },
    ],
    expectedOutput: 'Heading "Welcome to SK KeyCode" rendered bold above paragraph "Learn web development step by step."',
    realWorld: 'Every SaaS landing page, news portal, and e-commerce product page outputs HTML5 from the server or React hydration so browsers can build the DOM.',
    commonMistakes: [
      'Omitting <!DOCTYPE html>, which triggers legacy quirks mode in browsers.',
      'Forgetting to close nested tags in proper LIFO order.',
    ],
    bestPractices: [
      'Always include lang="en" on <html> and <meta charset="UTF-8"> in <head>.',
      'Use semantic elements (<main>, <section>) instead of nesting everything in <div>.',
    ],
    practiceQuestions: [
      'Create an HTML5 document displaying your name in <h1> and a short bio in <p>.',
      'Add a <meta name="viewport"> tag inside <head> for mobile responsiveness.',
    ],
    interviewQA: [
      { q: 'Is HTML a programming language?', a: 'No. HTML is a declarative markup language used to describe document structure; it does not have loops, conditionals, or runtime logic.' },
      { q: 'What is the difference between HTML and HTML5?', a: 'HTML5 introduced native <audio>/<video>, <canvas>, semantic tags (<article>, <nav>), and localStorage/WebSockets APIs without plugins.' },
    ],
    relatedTopics: ['History and Features', 'Syntax and Basic Structure'],
  }),
  t('html', {
    slug: 'history-and-features',
    title: 'History and Features of HTML',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'Explore HTML evolution from Tim Berners-Lee (1991) to modern HTML5 APIs.',
    definition: 'HTML evolved from 18 simple document tags in 1991 into the HTML Living Standard maintained by WHATWG.',
    explanation: 'Tim Berners-Lee created HTML in 1991 at CERN to share scientific papers via hyperlinks. HTML 2.0 (1995), HTML 4.01 (1999), and XHTML paved the way for HTML5 (2014), which unified multimedia, semantic layout, vector graphics, and offline storage directly inside the browser.',
    syntax: '<video controls width="320"><source src="demo.mp4" type="video/mp4" /></video>',
    codeExample: `<section aria-label="Course Preview">
  <header>
    <h2>HTML5 Native Media &amp; Progress</h2>
  </header>
  <progress value="75" max="100">75%</progress>
  <details>
    <summary>Why HTML5 Replaced Flash</summary>
    <p>Native audio, video, canvas, and SVG run securely without browser plugins.</p>
  </details>
</section>`,
    lineByLine: [
      { line: '<section aria-label="Course Preview">', explain: 'Defines a thematic grouping with an accessible label.' },
      { line: '<progress value="75" max="100">', explain: 'Native HTML5 progress indicator without JavaScript.' },
      { line: '<details> & <summary>', explain: 'Built-in interactive accordion widget in modern HTML.' },
    ],
    expectedOutput: 'Renders a 75% progress bar and a clickable accordion revealing HTML5 details.',
    realWorld: 'Online learning platforms like Coursera and SK KeyCode use <video>, <progress>, and <details> for course lessons and FAQs.',
    commonMistakes: [
      'Using deprecated HTML4 tags like <center>, <font>, or <marquee>.',
      'Loading heavy JS libraries for simple accordions that <details> handles natively.',
    ],
    bestPractices: [
      'Check caniuse.com when adopting newer HTML Living Standard attributes.',
      'Prefer native HTML controls over custom div-based widgets for accessibility.',
    ],
    practiceQuestions: [
      'Build an FAQ section with 3 <details>/<summary> blocks.',
      'Display a course completion bar using <progress>.',
    ],
    interviewQA: [
      { q: 'Who maintains the HTML standard today?', a: 'WHATWG (Web Hypertext Application Technology Working Group) maintains the HTML Living Standard.' },
      { q: 'Name 4 HTML5 semantic elements.', a: '<header>, <nav>, <main>, <article>, <section>, <aside>, and <footer>.' },
    ],
    relatedTopics: ['Introduction to HTML5', 'Semantic HTML5'],
  }),
  t('html', {
    slug: 'installation-and-setup',
    title: 'Installation and Setup (VS Code & Live Server)',
    difficulty: 'Beginner',
    readTime: '5 min',
    summary: 'Set up VS Code, Emmet shortcuts, and Live Server for instant HTML previews.',
    definition: 'HTML runs natively in every web browser without any compiler; you only need a code editor and a browser.',
    explanation: 'Because browsers parse `.html` files directly, setup takes under two minutes. Install Visual Studio Code, add the "Live Server" extension for auto-refresh on save, and use built-in Emmet (`!` + Tab) to scaffold valid HTML5 boilerplate instantly.',
    syntax: 'Type "!" then press Tab in VS Code to generate HTML5 boilerplate.',
    codeExample: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Workspace Ready</title>
</head>
<body>
  <p>Edit and save with Live Server running on port 5500.</p>
</body>
</html>`,
    lineByLine: [
      { line: 'name="viewport"', explain: 'Scales layout to device screen width on phones and tablets.' },
      { line: 'initial-scale=1.0', explain: 'Sets default 1:1 CSS pixel zoom on initial mobile load.' },
    ],
    expectedOutput: 'Browser opens http://127.0.0.1:5500/index.html showing "Edit and save with Live Server running on port 5500."',
    realWorld: 'Frontend developers pair VS Code + Live Server + Chrome DevTools to inspect DOM elements and mobile viewports in real time.',
    commonMistakes: [
      'Saving files as index.html.txt instead of index.html.',
      'Forgetting the viewport meta tag, causing tiny zoomed-out mobile pages.',
    ],
    bestPractices: [
      'Name your entry page index.html so web servers serve it automatically.',
      'Enable Format on Save in VS Code.',
    ],
    practiceQuestions: [
      'Create a folder my-site with index.html and open it via Live Server.',
      'Use Emmet ul>li*4 to generate a 4-item list.',
    ],
    interviewQA: [
      { q: 'Why is index.html used as the default filename?', a: 'Web servers (Nginx, Apache, Vercel) automatically serve index.html when a directory URL is requested.' },
      { q: 'What does the viewport meta tag do?', a: 'It instructs mobile browsers to match layout width to the device width instead of shrinking a 980px desktop canvas.' },
    ],
    relatedTopics: ['First Program (Hello World)', 'Syntax and Basic Structure'],
  }),
  t('html', {
    slug: 'hello-world',
    title: 'First Program (Hello World)',
    difficulty: 'Beginner',
    readTime: '5 min',
    summary: 'Write, save, and inspect your first Hello World web page in a browser.',
    definition: 'Your first HTML page combines the document skeleton with heading and paragraph elements inside <body>.',
    explanation: 'Writing Hello World in HTML teaches the complete lifecycle: authoring tags in a text file, opening it in a browser, and inspecting the generated DOM tree using DevTools (F12).',
    syntax: '<h1>Hello, World!</h1>',
    codeExample: `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>Hello SK Classes</title>
  </head>
  <body>
    <h1>Hello, World!</h1>
    <p>My first webpage at SK KeyCode.</p>
  </body>
</html>`,
    lineByLine: [
      { line: '<title>Hello SK Classes</title>', explain: 'Sets the text displayed in the browser tab.' },
      { line: '<h1>Hello, World!</h1>', explain: 'Primary top-level heading of the page.' },
      { line: '<p>...</p>', explain: 'Paragraph block with automatic top/bottom margin.' },
    ],
    expectedOutput: 'Browser tab reads "Hello SK Classes"; page shows large "Hello, World!" heading and subtitle.',
    realWorld: 'Every static landing page and documentation site starts from this exact root structure.',
    commonMistakes: [
      'Putting visible <h1> tags inside <head> instead of <body>.',
      'Using multiple <h1> tags unnecessarily instead of <h2>/<h3> hierarchy.',
    ],
    bestPractices: [
      'Use exactly one descriptive <h1> per page for SEO and screen readers.',
      'Keep <title> concise (under 60 characters).',
    ],
    practiceQuestions: [
      'Change the page title to your city and add two <h2> subheadings.',
      'Inspect your <h1> in Chrome DevTools Elements panel.',
    ],
    interviewQA: [
      { q: 'What is the difference between <title> and <h1>?', a: '<title> appears in the browser tab and search snippets inside <head>, whereas <h1> is the main visible heading inside <body>.' },
    ],
    relatedTopics: ['Syntax and Basic Structure', 'Headings, Paragraphs & Text'],
  }),
  t('html', {
    slug: 'syntax-and-structure',
    title: 'Syntax, Elements, Attributes & Nesting',
    difficulty: 'Beginner',
    readTime: '7 min',
    summary: 'Master HTML tag anatomy, void elements, global attributes, and proper nesting.',
    definition: 'An HTML element consists of a start tag, optional attributes, inner content, and an end tag (or a void self-closing tag).',
    explanation: 'Attributes live inside the opening tag as `name="value"` pairs and provide extra behavior—such as `href` on links, `src` and `alt` on images, or `id` and `class` for CSS/JS targeting. Void elements like `<img>`, `<br>`, `<hr>`, and `<input>` have no closing tag.',
    syntax: '<a href="https://example.com" target="_blank" rel="noopener">Visit</a>',
    codeExample: `<article id="course-card" class="highlight">
  <h2>C++ &amp; DSA Batch</h2>
  <p title="Batch Info">Evening <strong>6:00 PM</strong> batch starting soon.</p>
  <hr />
  <a href="/admission" class="btn">Apply Now</a>
</article>`,
    lineByLine: [
      { line: 'id="course-card"', explain: 'Unique identifier for this element across the whole page.' },
      { line: 'class="highlight"', explain: 'Reusable CSS/JS hook that can be shared by many elements.' },
      { line: '&amp;', explain: 'HTML entity for ampersand (&) so it is not parsed as an entity prefix.' },
      { line: '<hr />', explain: 'Void element rendering a thematic horizontal divider.' },
    ],
    expectedOutput: 'Renders heading, paragraph with bold "6:00 PM", horizontal line, and clickable "Apply Now" link.',
    realWorld: 'Design systems rely on clean class attributes and unique IDs to wire CSS rules and interactive JavaScript event listeners.',
    commonMistakes: [
      'Giving two elements the same id attribute on one page.',
      'Writing raw < or > inside text instead of &lt; and &gt; entities.',
    ],
    bestPractices: [
      'Always quote attribute values with double quotes.',
      'Use lowercase tag and attribute names consistently.',
    ],
    practiceQuestions: [
      'Write a paragraph containing a link that opens in a new tab safely with rel="noopener".',
      'Display "5 < 10 & 10 > 5" using HTML entities.',
    ],
    interviewQA: [
      { q: 'What is the difference between id and class in HTML?', a: 'id must be unique to a single element on the page, while class can be reused across multiple elements.' },
      { q: 'What are void elements?', a: 'Elements that cannot have children or closing tags, such as <img>, <input>, <br>, <hr>, and <meta>.' },
    ],
    relatedTopics: ['Links, Images & Media', 'Semantic HTML5'],
  }),
  t('html', {
    slug: 'links-images-media',
    title: 'Links, Images, Audio & Video',
    difficulty: 'Beginner',
    readTime: '8 min',
    summary: 'Embed hypertext links, accessible images, responsive pictures, and HTML5 media.',
    definition: 'Hyperlinks (`<a>`) connect documents across the web, while `<img>`, `<audio>`, and `<video>` embed rich media.',
    explanation: 'Links use absolute URLs (`https://...`), relative paths (`/notes`), or in-page anchor hashes (`#pricing`). Images require both `src` and descriptive `alt` text so screen readers and failed network loads remain meaningful.',
    syntax: '<img src="/banner.jpg" alt="SK Classes coding lab" width="600" height="340" loading="lazy" />',
    codeExample: `<figure>
  <img src="https://via.placeholder.com/400x200" alt="SK KeyCode Workshop" width="400" height="200" loading="lazy" />
  <figcaption>Students building full-stack apps at SK Classes.</figcaption>
</figure>
<p>
  Questions? <a href="mailto:info@skclasses.com">Email Us</a> or
  <a href="tel:+919876543210">Call Admissions</a>.
</p>`,
    lineByLine: [
      { line: 'alt="SK KeyCode Workshop"', explain: 'Accessible description read aloud by screen readers and shown if the image fails.' },
      { line: 'width & height', explain: 'Reserves layout space before the image downloads, preventing layout shift (CLS).' },
      { line: 'loading="lazy"', explain: 'Defers off-screen image fetching until the user scrolls nearby.' },
      { line: 'mailto: & tel:', explain: 'Special URI schemes opening the user’s mail client or phone dialer.' },
    ],
    expectedOutput: 'Displays image with caption below and clickable Email Us / Call Admissions links.',
    realWorld: 'E-commerce product galleries use loading="lazy" and explicit width/height to boost Core Web Vitals and SEO rankings.',
    commonMistakes: [
      'Leaving out the alt attribute on informational images.',
      'Opening external links with target="_blank" without rel="noopener noreferrer".',
    ],
    bestPractices: [
      'Always set width and height attributes to avoid Cumulative Layout Shift.',
      'Use empty alt="" only for purely decorative icons.',
    ],
    practiceQuestions: [
      'Add a downloadable PDF link using the download attribute on <a>.',
      'Wrap an image and caption inside <figure> and <figcaption>.',
    ],
    interviewQA: [
      { q: 'Why do we add rel="noopener noreferrer" with target="_blank"?', a: 'It prevents the opened tab from accessing window.opener (reverse tabnabbing protection) and omits the referrer header.' },
    ],
    relatedTopics: ['Lists & Tables', 'Forms & Input Validation'],
  }),
  t('html', {
    slug: 'lists-and-tables',
    title: 'Lists (ul, ol, dl) & Structured Tables',
    difficulty: 'Beginner',
    readTime: '7 min',
    summary: 'Organize navigation menus with lists and tabular datasets with accessible tables.',
    definition: 'HTML provides unordered (`<ul>`), ordered (`<ol>`), and description (`<dl>`) lists, plus `<table>` with `<thead>`, `<tbody>`, and `<th>` for tabular data.',
    explanation: 'Navigation bars are almost always styled `<ul>` lists because they convey item count to assistive technologies. For genuine data tables (timetables, fee structures, leaderboards), always separate header cells (`<th>` with `scope`) inside `<thead>` from body rows inside `<tbody>`.',
    syntax: '<table><thead><tr><th scope="col">Course</th></tr></thead><tbody><tr><td>DSA</td></tr></tbody></table>',
    codeExample: `<h3>Batch Schedule</h3>
<table>
  <thead>
    <tr>
      <th scope="col">Course</th>
      <th scope="col">Batch</th>
      <th scope="col">Duration</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>Full Stack</td>
      <td>Evening</td>
      <td>20 Weeks</td>
    </tr>
    <tr>
      <td>Python + SQL</td>
      <td>Morning</td>
      <td>10 Weeks</td>
    </tr>
  </tbody>
</table>`,
    lineByLine: [
      { line: '<thead> & <tbody>', explain: 'Separates table column headers from scrollable data rows.' },
      { line: '<th scope="col">', explain: 'Marks header cell as governing its vertical column for screen readers.' },
      { line: '<tr> & <td>', explain: 'Defines a table row and standard data cells.' },
    ],
    expectedOutput: 'Renders a 3-column Batch Schedule table with bold Course, Batch, and Duration headers.',
    realWorld: 'Admin dashboards, bank statements, and coaching batch timetables use semantic tables for clean sorting and accessibility.',
    commonMistakes: [
      'Using <table> for overall page layout instead of CSS Grid/Flexbox.',
      'Using <td> instead of <th> for column headers.',
    ],
    bestPractices: [
      'Add <caption> to describe complex tables.',
      'Use colspan and rowspan sparingly and test screen reader order.',
    ],
    practiceQuestions: [
      'Create a nested <ul> inside a <li> to represent a course syllabus.',
      'Build a 3x3 marks table with a <tfoot> row showing the total.',
    ],
    interviewQA: [
      { q: 'What is the difference between <ul>, <ol>, and <dl>?', a: '<ul> is bulleted unordered items, <ol> is numbered/lettered sequence, and <dl> pairs terms (<dt>) with descriptions (<dd>).' },
    ],
    relatedTopics: ['Forms & Input Validation', 'Semantic HTML5'],
  }),
  t('html', {
    slug: 'forms-and-validation',
    title: 'Forms, Inputs & Native Validation',
    difficulty: 'Intermediate',
    readTime: '9 min',
    summary: 'Build accessible forms with labels, input types, and HTML5 constraint validation.',
    definition: 'HTML `<form>` collects user input via `<input>`, `<select>`, and `<textarea>` controls and validates constraints before submission.',
    explanation: 'Every form control needs a linked `<label for="...">` so clicking the label focuses the input and assistive tech announces its purpose. HTML5 validates `required`, `type="email"`, `minlength`, `min`/`max`, and `pattern` regexes directly in the browser.',
    syntax: '<form action="/submit" method="POST"><label for="em">Email</label><input id="em" type="email" required /></form>',
    codeExample: `<form action="/api/admission" method="POST">
  <label for="studentName">Full Name</label>
  <input id="studentName" name="fullName" type="text" required minlength="2" placeholder="Aarav Sharma" />

  <label for="mobile">Mobile (10 digits)</label>
  <input id="mobile" name="mobile" type="tel" pattern="[6-9][0-9]{9}" required />

  <label for="course">Course</label>
  <select id="course" name="course">
    <option value="Full Stack">Full Stack</option>
    <option value="DSA">DSA</option>
  </select>

  <button type="submit">Apply Now</button>
</form>`,
    lineByLine: [
      { line: 'for="studentName" + id="studentName"', explain: 'Binds the label to the input for click-focus and accessibility.' },
      { line: 'name="fullName"', explain: 'Key used when the form serializes data to the server.' },
      { line: 'pattern="[6-9][0-9]{9}"', explain: 'Regex enforcing a 10-digit Indian mobile number.' },
      { line: 'type="submit"', explain: 'Triggers native validation and submits the enclosing form.' },
    ],
    expectedOutput: 'Renders labeled Name, Mobile, Course dropdown, and Apply Now button with browser validation tooltips.',
    realWorld: 'Login screens, checkout forms, and SK KeyCode’s Admission portal rely on proper input types (email, tel, date) to open optimized mobile keyboards.',
    commonMistakes: [
      'Omitting the name attribute, which causes the field to be missing from form submission.',
      'Using placeholder text as a replacement for <label>.',
    ],
    bestPractices: [
      'Use type="button" on non-submit buttons inside forms so they do not accidentally submit.',
      'Always pair client-side HTML validation with server-side validation.',
    ],
    practiceQuestions: [
      'Add a radio button group for Gender (Male/Female/Other) sharing the same name attribute.',
      'Create a password input requiring at least 8 characters.',
    ],
    interviewQA: [
      { q: 'Why do radio buttons in a group share the same name attribute?', a: 'Sharing the same name tells the browser they are mutually exclusive so selecting one deselects the others.' },
    ],
    relatedTopics: ['Semantic HTML5', 'Accessibility & SEO'],
  }),
  t('html', {
    slug: 'semantic-html5',
    title: 'Semantic HTML5 Layout Architecture',
    difficulty: 'Intermediate',
    readTime: '7 min',
    summary: 'Replace generic div soup with meaningful header, nav, main, article, aside, and footer tags.',
    definition: 'Semantic HTML uses tags whose names clearly describe the role and meaning of their content to both browsers and developers.',
    explanation: 'Screen readers allow visually impaired users to jump directly to `<nav>` or `<main>` landmarks. Search engine crawlers also weight text inside `<article>` and `<h1>` higher than generic `<div>` blocks.',
    syntax: '<header><nav>...</nav></header><main><article>...</article></main><footer>...</footer>',
    codeExample: `<body>
  <header>
    <nav aria-label="Main Menu">
      <a href="/">Home</a> | <a href="/notes">Notes</a>
    </nav>
  </header>
  <main>
    <article>
      <h1>Understanding Semantic HTML</h1>
      <p>Published on <time datetime="2026-12-14">Dec 14, 2026</time></p>
    </article>
  </main>
  <footer>&copy; 2026 SK Classes</footer>
</body>`,
    lineByLine: [
      { line: '<nav aria-label="Main Menu">', explain: 'Identifies primary site navigation landmark.' },
      { line: '<main>', explain: 'Marks the unique central content of the page (one visible <main> per document).' },
      { line: '<time datetime="2026-12-14">', explain: 'Provides machine-readable ISO date alongside human text.' },
    ],
    expectedOutput: 'Renders clean header nav, article with date, and footer landmarks.',
    realWorld: 'News outlets, blogs, and docs platforms structure articles with <article> and <time> for Google Rich Snippets.',
    commonMistakes: [
      'Placing <header> or <nav> inside <main> instead of top-level landmarks when shared site-wide.',
      'Using clickable <div> elements instead of <button> or <a>.',
    ],
    bestPractices: [
      'Use <button> for actions (submit, open modal) and <a> for navigation to URLs.',
      'Keep only one visible <main> landmark per page.',
    ],
    practiceQuestions: [
      'Refactor a div-based blog post layout into header, main, article, aside, and footer.',
    ],
    interviewQA: [
      { q: 'What is the difference between <section> and <article>?', a: '<article> represents self-contained, independently distributable content (a blog post or product card), whereas <section> groups related thematic content inside a page.' },
    ],
    relatedTopics: ['Accessibility & SEO', 'Real-World Applications'],
  }),
  t('html', {
    slug: 'accessibility-and-seo',
    title: 'Web Accessibility (ARIA) & Technical SEO',
    difficulty: 'Intermediate',
    readTime: '8 min',
    summary: 'Make HTML pages discoverable on Google and usable via keyboard & screen readers.',
    definition: 'Web accessibility (a11y) ensures everyone—including assistive technology users—can navigate a site, while technical SEO helps search engines index it.',
    explanation: 'Good HTML handles 80% of accessibility automatically. Add `aria-label` when icon-only buttons lack visible text, preserve logical heading levels (`h1 -> h2 -> h3`), and include `<meta name="description">` and Open Graph tags in `<head>`.',
    syntax: '<button aria-label="Close modal">✕</button>',
    codeExample: `<head>
  <meta name="description" content="Learn coding with SK Classes notes and practice arena." />
  <meta property="og:title" content="SK KeyCode - Key of Success" />
</head>
<body>
  <a href="#main-content" class="skip-link">Skip to content</a>
  <main id="main-content">
    <button type="button" aria-label="Open WhatsApp Enquiry">Chat</button>
  </main>
</body>`,
    lineByLine: [
      { line: '<meta name="description">', explain: 'Used by Google for search result preview snippets.' },
      { line: 'Skip to content link', explain: 'Lets keyboard users bypass repeated navbars with one Tab press.' },
      { line: 'aria-label', explain: 'Supplies an accessible name when visual text is minimal or icon-only.' },
    ],
    expectedOutput: 'Screen reader announces "Open WhatsApp Enquiry, button" and search engines extract meta description.',
    realWorld: 'Enterprise and government portals legally require WCAG AA compliance, which depends directly on semantic HTML + ARIA.',
    commonMistakes: [
      'Skipping heading levels (jumping from <h1> straight to <h4>).',
      'Adding role="button" to a <div> without keyboard Enter/Space handlers.',
    ],
    bestPractices: [
      'Follow the First Rule of ARIA: use native HTML elements before adding ARIA attributes.',
      'Test keyboard navigation using only Tab, Shift+Tab, Enter, and Escape.',
    ],
    practiceQuestions: [
      'Add Open Graph og:title and og:description tags to a portfolio page.',
    ],
    interviewQA: [
      { q: 'When should you use aria-label vs aria-labelledby?', a: 'Use aria-label when no visible text exists on screen; use aria-labelledby when another visible element already holds the label text.' },
    ],
    relatedTopics: ['Best Practices', 'Practical Projects'],
  }),
  t('html', {
    slug: 'real-world-applications',
    title: 'Real-World Applications of HTML',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'See how HTML powers SPAs, SSR pages, HTML emails, and mobile WebViews.',
    definition: 'HTML is the universal delivery format for websites, progressive web apps (PWAs), transactional emails, and hybrid documentation.',
    explanation: 'Even modern React and Next.js applications compile components down into HTML DOM nodes. Beyond browsers, HTML templates power automated PDF invoices, rich email newsletters, and Markdown-to-HTML documentation pipelines.',
    syntax: '<template id="row-tpl"><tr><td></td></tr></template>',
    codeExample: `<main>
  <section>
    <h2>Invoice Summary</h2>
    <dl>
      <dt>Institute</dt><dd>SK Classes</dd>
      <dt>Course</dt><dd>Full Stack Development</dd>
    </dl>
  </section>
</main>`,
    lineByLine: [
      { line: '<dl>, <dt>, <dd>', explain: 'Ideal semantic markup for key-value metadata like invoices and receipts.' },
    ],
    expectedOutput: 'Renders clean Institute -> SK Classes and Course -> Full Stack key-value pairs.',
    realWorld: 'Order confirmations from Amazon, Flight e-tickets, and Next.js SSR pages all serialize HTML.',
    commonMistakes: [
      'Using modern Flexbox/Grid inside HTML emails (many email clients still require table-based layouts).',
    ],
    bestPractices: [
      'Serve server-rendered semantic HTML first for fast First Contentful Paint (FCP).',
    ],
    practiceQuestions: [
      'Structure an invoice receipt page using <header>, <dl>, <table>, and <footer>.',
    ],
    interviewQA: [
      { q: 'Why do React/Next.js apps still care about HTML semantics?', a: 'Because React renders HTML elements into the browser DOM; semantic tags still govern SEO, accessibility, and browser behavior.' },
    ],
    relatedTopics: ['Best Practices', 'Interview Questions'],
  }),
  t('html', {
    slug: 'best-practices',
    title: 'HTML5 Best Practices Checklist',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'Production standards for clean, fast, accessible, and maintainable HTML.',
    definition: 'HTML best practices combine valid markup, semantic structure, media optimization, and security attributes.',
    explanation: 'Clean HTML cuts bugs in CSS and JavaScript, improves Lighthouse scores, and ensures your site works on slow mobile connections and screen readers.',
    syntax: '<script src="app.js" defer></script>',
    codeExample: `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Clean HTML5</title>
    <script src="app.js" defer></script>
  </head>
  <body>
    <main><h1>Fast &amp; Valid HTML</h1></main>
  </body>
</html>`,
    lineByLine: [
      { line: 'defer', explain: 'Downloads script in parallel without blocking HTML parsing, executing right after DOM ready.' },
    ],
    expectedOutput: 'Page parses immediately without render-blocking script delays.',
    realWorld: 'High-traffic sites use defer on scripts and explicit image dimensions to score 95+ on Google PageSpeed Insights.',
    commonMistakes: [
      'Placing blocking <script> tags in <head> without defer or async.',
      'Nesting interactive elements like <a> inside <button>.',
    ],
    bestPractices: [
      'Validate markup with the W3C Validator.',
      'Use defer on external scripts in <head>.',
    ],
    practiceQuestions: [
      'Audit an existing HTML page and replace 5 unnecessary <div> tags with semantic tags.',
    ],
    interviewQA: [
      { q: 'What is the difference between async and defer on a <script> tag?', a: 'async executes immediately as soon as downloaded (in arbitrary order); defer executes in document order only after HTML parsing finishes.' },
    ],
    relatedTopics: ['Interview Questions', 'Practical Projects'],
  }),
  t('html', {
    slug: 'interview-questions',
    title: 'HTML5 Interview Questions & Answers',
    difficulty: 'Intermediate',
    readTime: '8 min',
    summary: 'Top HTML5 interview concepts: DOCTYPE, data-* attributes, Web Storage, and defer/async.',
    definition: 'HTML interviews test semantic precision, DOM behavior, forms, accessibility, and HTML5 browser APIs.',
    explanation: 'Interviewers rarely ask you to memorize obscure tags; instead they probe how browsers parse HTML, handle `data-*` attributes, manage `localStorage` vs `sessionStorage`, and maintain accessibility.',
    syntax: '<div data-course-id="101" data-level="beginner">DSA</div>',
    codeExample: `<button id="enrollBtn" data-course="Full Stack" data-fee="12000">
  Enroll Now
</button>
<script>
  const btn = document.getElementById('enrollBtn');
  console.log(btn.dataset.course, btn.dataset.fee);
</script>`,
    lineByLine: [
      { line: 'data-course="Full Stack"', explain: 'Custom HTML5 data attribute safely storing metadata on elements.' },
      { line: 'btn.dataset.course', explain: 'JavaScript DOMStringMap reads data-* attributes automatically.' },
    ],
    expectedOutput: 'Console logs: Full Stack 12000',
    realWorld: 'Analytics trackers and UI libraries attach data-testid and data-state attributes for testing and styling.',
    commonMistakes: [
      'Confusing localStorage (persists across browser restarts) with sessionStorage (cleared when tab closes).',
    ],
    bestPractices: [
      'Keep custom metadata inside data-* attributes instead of inventing non-standard attributes.',
    ],
    practiceQuestions: [
      'Create 3 product cards using data-price and read them with element.dataset.price.',
    ],
    interviewQA: [
      { q: 'What is the difference between block and inline elements?', a: 'Block elements (div, p, h1) start on a new line and take full available width; inline elements (span, a, strong) flow within text and ignore top/bottom width/height.' },
      { q: 'What happens if <!DOCTYPE html> is missing?', a: 'Browsers enter quirks mode, causing inconsistent box-model sizing and legacy layout behavior.' },
    ],
    relatedTopics: ['Practical Projects', 'CSS Introduction'],
  }),
  t('html', {
    slug: 'practical-projects',
    title: 'HTML5 Practical Projects',
    difficulty: 'Intermediate',
    readTime: '10 min',
    summary: 'Build a Semantic Resume, Coaching Admission Form, and Course Landing Page in pure HTML5.',
    definition: 'Hands-on projects consolidate tags, forms, tables, media, and accessibility into complete web pages.',
    explanation: 'Apply everything learned by building three portfolio-ready pure HTML5 pages before layering CSS styling on top.',
    syntax: '<section id="project">...</section>',
    codeExample: `<!DOCTYPE html>
<html lang="en">
<body>
  <header><h1>Aarav Sharma — Developer Portfolio</h1></header>
  <main>
    <section>
      <h2>Skills</h2>
      <ul><li>HTML5</li><li>CSS3</li><li>JavaScript</li></ul>
    </section>
    <section>
      <h2>Contact Me</h2>
      <form><input type="email" required placeholder="Email" /><button>Send</button></form>
    </section>
  </main>
</body>
</html>`,
    lineByLine: [
      { line: '<header> + <main> + <section>', explain: 'Provides clear document outline even before CSS is added.' },
    ],
    expectedOutput: 'Clean, readable unstyled HTML5 portfolio with bulleted skills and validated contact form.',
    realWorld: 'Senior engineers prototype content hierarchy in pure semantic HTML before styling so layouts remain resilient.',
    commonMistakes: [
      'Adding inline styles everywhere instead of separating structure (HTML) from presentation (CSS).',
    ],
    bestPractices: [
      'Project 1: Personal Resume Page. Project 2: SK Classes Batch Timetable. Project 3: Multi-fieldset Registration Form.',
    ],
    practiceQuestions: [
      'Build a complete Student Admission HTML form using <fieldset> and <legend> for Personal, Contact, and Course sections.',
    ],
    interviewQA: [
      { q: 'How do <fieldset> and <legend> improve long HTML forms?', a: 'They group related inputs visually and announce the group context to screen reader users.' },
    ],
    relatedTopics: ['CSS Introduction'],
  }),
];

const cssTopics = [
  t('css', {
    slug: 'introduction',
    title: 'Introduction to CSS3',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'Learn how CSS controls colors, typography, spacing, and responsive layouts.',
    definition: 'CSS (Cascading Style Sheets) is the stylesheet language that describes how HTML elements are visually presented on screens, print, and other media.',
    explanation: 'While HTML provides raw structure, CSS brings visual polish—fonts, dark themes, gradients, spacing, responsive grids, and animations. Rules cascade from browser defaults to external stylesheets, allowing clean separation of content and design.',
    syntax: 'selector { property: value; }',
    codeExample: `body {
  background-color: #0a0a0f;
  color: #f5f5f7;
  font-family: system-ui, sans-serif;
}
h1 {
  color: #6366f1;
}`,
    lineByLine: [
      { line: 'body { ... }', explain: 'Targets the <body> element so colors and fonts inherit downward.' },
      { line: 'background-color: #0a0a0f;', explain: 'Sets deep dark background using a 6-digit hex color.' },
      { line: 'h1 { color: #6366f1; }', explain: 'Overrides inherited text color specifically on <h1> headings.' },
    ],
    expectedOutput: 'Page renders dark #0a0a0f background, light text, and indigo #6366f1 h1 heading.',
    realWorld: 'Every modern web product uses CSS stylesheets (or CSS Modules / Tailwind) to brand UI components and support dark/light modes.',
    commonMistakes: [
      'Forgetting the semicolon at the end of a CSS declaration.',
      'Misspelling property names like colour instead of color.',
    ],
    bestPractices: [
      'Use external CSS or CSS Modules instead of inline style="" attributes.',
      'Define color tokens as CSS custom properties (--primary) inside :root.',
    ],
    practiceQuestions: [
      'Style a paragraph with #a1a1aa text color and 1.6 line-height.',
      'Link an external styles.css file inside <head> using <link rel="stylesheet" href="styles.css" />.',
    ],
    interviewQA: [
      { q: 'What does "Cascading" mean in CSS?', a: 'Multiple style rules can target the same element; CSS resolves conflicts by origin, specificity, and source order.' },
    ],
    relatedTopics: ['History and Features', 'CSS Selectors & Specificity'],
  }),
  t('css', {
    slug: 'history-and-features',
    title: 'History and Features of CSS3',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'From CSS1 (1996) to CSS3 Flexbox, Grid, Custom Properties, and Container Queries.',
    definition: 'CSS evolved from basic font styling in CSS1 into modular CSS3 specifications featuring Flexbox, Grid, variables, and hardware-accelerated animations.',
    explanation: 'Before Flexbox and Grid, developers struggled with table hacks and CSS floats to align columns. Modern CSS3 introduced native two-dimensional Grid layouts, CSS variables (`--token`), `clamp()` fluid typography, and `:has()` parent selectors.',
    syntax: ':root { --primary: #6366f1; } .btn { background: var(--primary); }',
    codeExample: `:root {
  --primary: #6366f1;
  --radius: 12px;
}
.card {
  border: 1px solid var(--primary);
  border-radius: var(--radius);
  padding: 20px;
  transition: transform 0.2s ease;
}
.card:hover {
  transform: translateY(-4px);
}`,
    lineByLine: [
      { line: ':root { --primary: #6366f1; }', explain: 'Declares a reusable global CSS custom property.' },
      { line: 'var(--primary)', explain: 'Reads the variable dynamically at runtime (ideal for theming).' },
      { line: 'transition: transform 0.2s ease;', explain: 'Smoothly animates hover movement over 200ms.' },
    ],
    expectedOutput: 'Card displays rounded indigo border and lifts smoothly 4px upward on mouse hover.',
    realWorld: 'SK KeyCode uses CSS variables in globals.css to switch seamlessly between Dark and Light themes.',
    commonMistakes: [
      'Declaring CSS variables inside a child class when they are needed globally in :root.',
    ],
    bestPractices: [
      'Animate transform and opacity instead of top/left/width for 60fps GPU rendering.',
    ],
    practiceQuestions: [
      'Create a :root token for --accent and use it across a button and badge.',
    ],
    interviewQA: [
      { q: 'Why are CSS Custom Properties better than Sass variables for theming?', a: 'CSS variables live in the browser DOM at runtime and can be updated dynamically via media queries, classes, or JavaScript.' },
    ],
    relatedTopics: ['Installation and Setup', 'Selectors & Specificity'],
  }),
  t('css', {
    slug: 'installation-and-setup',
    title: 'Connecting CSS: External, Internal & CSS Modules',
    difficulty: 'Beginner',
    readTime: '5 min',
    summary: 'Learn the 3 ways to include CSS and why External Stylesheets / CSS Modules win.',
    definition: 'CSS can be applied inline on elements, internally inside `<style>`, or externally via `<link>` and scoped `.module.css` files.',
    explanation: 'External stylesheets are cached by browsers and keep HTML clean. In Next.js and React apps, CSS Modules (`page.module.css`) automatically scope class names locally so styles on one page never collide with another.',
    syntax: '<link rel="stylesheet" href="styles.css" />',
    codeExample: `/* Button.module.css */
.primaryBtn {
  padding: 12px 24px;
  border-radius: 10px;
  background: #6366f1;
  color: #ffffff;
  border: none;
}`,
    lineByLine: [
      { line: '.primaryBtn', explain: 'CSS Module compiles this to a unique scoped hash like Button_primaryBtn__x9z.' },
    ],
    expectedOutput: 'Styled purple button with zero global class-name conflicts.',
    realWorld: 'Production Next.js apps use CSS Modules per route so deleting or refactoring a page never leaks dead styles.',
    commonMistakes: [
      'Using !important everywhere to override inline styles.',
    ],
    bestPractices: [
      'Prefer external stylesheets or CSS Modules over inline styles.',
    ],
    practiceQuestions: [
      'Create style.css and link it to index.html.',
    ],
    interviewQA: [
      { q: 'What is the priority order between inline, internal, and external CSS?', a: 'Inline styles have higher specificity (1,0,0,0) than internal/external rules; between internal and external, the one appearing later in <head> wins on equal specificity.' },
    ],
    relatedTopics: ['Selectors & Specificity', 'Box Model'],
  }),
  t('css', {
    slug: 'selectors-and-specificity',
    title: 'CSS Selectors, Combinators & Specificity',
    difficulty: 'Beginner',
    readTime: '8 min',
    summary: 'Master element, class, ID, attribute, pseudo-class selectors and specificity math.',
    definition: 'Specificity is the scoring weight browsers use to decide which CSS rule applies when multiple rules match the same element.',
    explanation: 'Specificity is scored as `(ID, Class/Attribute/Pseudo-class, Element/Pseudo-element)`. An ID `#nav` `(1,0,0)` beats `.link` `(0,1,0)`, which beats `a` `(0,0,1)`. Keeping specificity flat with classes avoids `!important` wars.',
    syntax: '.card > h2:hover { color: #8b5cf6; }',
    codeExample: `/* Specificity: (0,0,1) */
p { color: #a1a1aa; }
/* Specificity: (0,1,0) - wins over element */
.lead { color: #f5f5f7; font-size: 1.1rem; }
/* Direct child combinator */
.card > .title { font-weight: 700; }`,
    lineByLine: [
      { line: '.lead', explain: 'Class selector scores (0,1,0), overriding p (0,0,1).' },
      { line: '.card > .title', explain: 'Child combinator > targets only direct children, not deeply nested elements.' },
    ],
    expectedOutput: 'Paragraphs with class="lead" appear bright #f5f5f7 while normal paragraphs stay #a1a1aa.',
    realWorld: 'Component libraries keep specificity low (single class) so consumers can override styles effortlessly.',
    commonMistakes: [
      'Chaining deep selectors like #main div ul li a.active that become impossible to override.',
    ],
    bestPractices: [
      'Style mostly with single classes and avoid IDs in CSS.',
      'Never use !important outside tiny utility overrides.',
    ],
    practiceQuestions: [
      'Calculate specificity for #header .nav > li a:hover.',
    ],
    interviewQA: [
      { q: 'Which wins: #box p or .container .card .text?', a: '#box p (1,0,1) beats .container .card .text (0,3,0) because 1 ID outweighs any number of classes.' },
    ],
    relatedTopics: ['Box Model & Sizing', 'Flexbox Layout'],
  }),
  t('css', {
    slug: 'box-model',
    title: 'CSS Box Model & box-sizing: border-box',
    difficulty: 'Beginner',
    readTime: '7 min',
    summary: 'Understand content, padding, border, margin, and why border-box prevents broken widths.',
    definition: 'Every HTML element is a rectangular box composed of content, padding, border, and margin.',
    explanation: 'By default (`content-box`), `width: 300px` plus `padding: 20px` makes an element `340px` wide—breaking grids! Setting `box-sizing: border-box` makes `width` include padding and border so `300px` stays `300px`.',
    syntax: '*, *::before, *::after { box-sizing: border-box; }',
    codeExample: `.box {
  box-sizing: border-box;
  width: 300px;
  padding: 20px;
  border: 2px solid #6366f1;
  margin: 16px auto;
}`,
    lineByLine: [
      { line: 'box-sizing: border-box;', explain: 'Includes padding and border inside the 300px width.' },
      { line: 'margin: 16px auto;', explain: '16px top/bottom margin and centered horizontally via auto.' },
    ],
    expectedOutput: 'Box is strictly 300px wide and horizontally centered inside its container.',
    realWorld: 'Every modern CSS reset (including Tailwind Preflight and SK KeyCode globals.css) starts with box-sizing: border-box.',
    commonMistakes: [
      'Forgetting margin collapsing: adjacent vertical margins merge into the larger of the two.',
    ],
    bestPractices: [
      'Always apply box-sizing: border-box globally.',
    ],
    practiceQuestions: [
      'Build a centered 320px card with 24px padding and verify total width in DevTools.',
    ],
    interviewQA: [
      { q: 'What is margin collapse?', a: 'When two vertical margins touch (e.g., bottom of h1 and top of p), they combine into a single margin equal to the larger value.' },
    ],
    relatedTopics: ['Flexbox Layout', 'CSS Grid'],
  }),
  t('css', {
    slug: 'flexbox',
    title: 'CSS Flexbox (1D Layouts)',
    difficulty: 'Intermediate',
    readTime: '9 min',
    summary: 'Align navbars, center elements, and build flexible rows/columns with Flexbox.',
    definition: 'Flexbox is a one-dimensional CSS layout model for distributing space and aligning items along a main axis and cross axis.',
    explanation: 'Apply `display: flex` on the parent container. Control horizontal flow with `flex-direction`, horizontal alignment with `justify-content`, vertical alignment with `align-items`, and spacing with `gap`—no fragile float clears needed.',
    syntax: '.row { display: flex; justify-content: space-between; align-items: center; gap: 16px; }',
    codeExample: `.navbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 12px 24px;
}
.links {
  display: flex;
  gap: 20px;
}`,
    lineByLine: [
      { line: 'display: flex;', explain: 'Turns direct children into flex items.' },
      { line: 'justify-content: space-between;', explain: 'Pushes brand left and nav links right.' },
      { line: 'align-items: center;', explain: 'Vertically centers items along the cross axis.' },
      { line: 'gap: 16px;', explain: 'Adds clean spacing between items without outer margin hacks.' },
    ],
    expectedOutput: 'Navbar items align on one clean horizontal row with balanced spacing.',
    realWorld: 'Navbars, button groups, badges, and centered login cards all use Flexbox.',
    commonMistakes: [
      'Applying justify-content on a flex child instead of the flex parent.',
      'Forgetting flex-wrap: wrap on narrow screens, causing horizontal overflow.',
    ],
    bestPractices: [
      'Use gap instead of margin-right on flex items.',
      'Use flex: 1 1 250px for responsive wrapping cards.',
    ],
    practiceQuestions: [
      'Center a card perfectly both horizontally and vertically inside a 100vh container using Flexbox.',
    ],
    interviewQA: [
      { q: 'What is the difference between justify-content and align-items?', a: 'justify-content aligns along the main axis (row by default); align-items aligns along the perpendicular cross axis.' },
    ],
    relatedTopics: ['CSS Grid', 'Responsive Design & Media Queries'],
  }),
  t('css', {
    slug: 'css-grid',
    title: 'CSS Grid (2D Layouts)',
    difficulty: 'Intermediate',
    readTime: '9 min',
    summary: 'Create responsive multi-column dashboards and card grids with CSS Grid.',
    definition: 'CSS Grid is a two-dimensional layout system handling both rows and columns simultaneously.',
    explanation: 'With `grid-template-columns`, `fr` fractional units, and `repeat(auto-fit, minmax(260px, 1fr))`, you can build responsive card grids that adapt from 1 column on phones to 4 columns on desktops—sometimes without even writing a media query!',
    syntax: '.grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 20px; }',
    codeExample: `.course-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 20px;
}`,
    lineByLine: [
      { line: 'repeat(auto-fit, ...)', explain: 'Automatically fits as many columns as container width allows.' },
      { line: 'minmax(260px, 1fr)', explain: 'Each column is at least 260px wide and shares extra space equally.' },
    ],
    expectedOutput: 'Cards automatically reflow from 4 columns on wide screens down to 1 column on mobile.',
    realWorld: 'Dashboards, photo galleries, and SK KeyCode’s Notes & Courses grids use CSS Grid.',
    commonMistakes: [
      'Using 1fr instead of minmax(0, 1fr), which lets long code blocks blow out column width.',
    ],
    bestPractices: [
      'Use CSS Grid for page/card 2D grids and Flexbox for 1D toolbars and navs.',
    ],
    practiceQuestions: [
      'Build a 2-column sidebar + main layout where the sidebar is 260px and main fills 1fr.',
    ],
    interviewQA: [
      { q: 'When should you choose CSS Grid over Flexbox?', a: 'Choose Grid when aligning both rows and columns (2D page/card grids); choose Flexbox for single-axis content distribution (navbars, button rows).' },
    ],
    relatedTopics: ['Responsive Design & Media Queries', 'Positioning & Z-Index'],
  }),
  t('css', {
    slug: 'responsive-design',
    title: 'Responsive Design, Units & Media Queries',
    difficulty: 'Intermediate',
    readTime: '8 min',
    summary: 'Adapt layouts seamlessly from 320px phones to 4K monitors using rem, vw, clamp, and @media.',
    definition: 'Responsive Web Design uses fluid grids, relative units, and `@media` breakpoints so pages adapt cleanly to every screen size.',
    explanation: 'Prefer `rem` for typography/padding, `%`/`fr` for widths, `clamp(min, preferred, max)` for fluid font sizes, and `@media (max-width: 768px)` breakpoints to stack side-by-side columns vertically on phones.',
    syntax: '@media (max-width: 768px) { .grid { grid-template-columns: 1fr; } }',
    codeExample: `.hero-title {
  font-size: clamp(1.75rem, 4vw, 3.2rem);
}
@media (max-width: 640px) {
  .cta-row {
    flex-direction: column;
    width: 100%;
  }
}`,
    lineByLine: [
      { line: 'clamp(1.75rem, 4vw, 3.2rem)', explain: 'Scales heading smoothly between 1.75rem on phones and 3.2rem on desktops.' },
      { line: '@media (max-width: 640px)', explain: 'Stacks CTA buttons vertically on mobile viewports.' },
    ],
    expectedOutput: 'Headings scale fluidly and buttons stack cleanly on narrow screens with zero horizontal scroll.',
    realWorld: 'Over 60% of web traffic is mobile; responsive CSS ensures forms and dashboards stay usable on phones.',
    commonMistakes: [
      'Using fixed width: 1200px instead of max-width: 1200px; width: 100%.',
    ],
    bestPractices: [
      'Always use max-width rather than fixed width on containers.',
    ],
    practiceQuestions: [
      'Make a 3-column grid collapse to 2 columns below 1024px and 1 column below 640px.',
    ],
    interviewQA: [
      { q: 'What is the difference between em and rem?', a: 'em is relative to the parent/current element font-size (compounding when nested); rem is always relative to the root <html> font-size.' },
    ],
    relatedTopics: ['Animations & Transitions', 'Best Practices'],
  }),
  t('css', {
    slug: 'animations-and-transitions',
    title: 'CSS Transitions, Transforms & Keyframes',
    difficulty: 'Intermediate',
    readTime: '8 min',
    summary: 'Build smooth hover states, loading skeletons, and pulsing buttons with keyframes.',
    definition: 'CSS transitions smoothly interpolate property changes between states, while `@keyframes` define multi-step continuous animations.',
    explanation: 'Use `transition` for hover/focus micro-interactions and `@keyframes` for pulse rings, floating background orbs, and shimmer loaders.',
    syntax: '@keyframes pulse { 0% { transform: scale(1); } 50% { transform: scale(1.08); } 100% { transform: scale(1); } }',
    codeExample: `.enquiry-btn {
  transition: transform 0.2s ease, box-shadow 0.2s ease;
  animation: pulseRing 2s infinite;
}
.enquiry-btn:hover {
  transform: scale(1.1);
}
@keyframes pulseRing {
  0% { box-shadow: 0 0 0 0 rgba(37, 211, 102, 0.5); }
  100% { box-shadow: 0 0 0 16px rgba(37, 211, 102, 0); }
}`,
    lineByLine: [
      { line: 'animation: pulseRing 2s infinite;', explain: 'Loops the ripple ring every 2 seconds.' },
      { line: 'transform: scale(1.1);', explain: 'Scales button smoothly on hover without shifting neighboring layout.' },
    ],
    expectedOutput: 'Button emits a subtle green pulse wave and enlarges smoothly on hover.',
    realWorld: 'SK KeyCode’s floating WhatsApp Enquiry button and skeleton loaders use pure CSS keyframes.',
    commonMistakes: [
      'Animating width, height, or margin, which triggers expensive layout recalculations.',
    ],
    bestPractices: [
      'Stick to transform and opacity for smooth 60fps animations.',
    ],
    practiceQuestions: [
      'Create a spinning loader icon using @keyframes rotate from 0deg to 360deg.',
    ],
    interviewQA: [
      { q: 'Why is transform preferred over top/left for animations?', a: 'transform runs on the GPU compositor thread without triggering browser layout reflow or repaint.' },
    ],
    relatedTopics: ['Best Practices', 'Interview Questions'],
  }),
  t('css', {
    slug: 'real-world-applications',
    title: 'Real-World Applications of CSS',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'Design systems, dark/light theming, print stylesheets, and responsive web apps.',
    definition: 'CSS powers brand design systems, theme switching, accessible focus states, and print-friendly PDFs.',
    explanation: 'Beyond screen layout, `@media print` formats web receipts cleanly for printers, and CSS custom property token systems allow entire apps to re-theme instantly.',
    syntax: '@media print { .no-print { display: none; } }',
    codeExample: `@media print {
  .navbar, .floating-btn { display: none; }
  body { background: #ffffff; color: #000000; }
}`,
    lineByLine: [
      { line: '@media print', explain: 'Applies styles exclusively when printing or saving a page as PDF.' },
    ],
    expectedOutput: 'Hides navigation bars and prints crisp black text on white paper.',
    realWorld: 'Banking portals, invoices, and admission portals use print media queries and CSS token systems.',
    commonMistakes: [
      'Forgetting :focus-visible outlines, breaking keyboard accessibility.',
    ],
    bestPractices: [
      'Always keep visible :focus-visible rings on interactive elements.',
    ],
    practiceQuestions: [
      'Write a dark/light theme toggle using .light class variable overrides.',
    ],
    interviewQA: [
      { q: 'How do CSS tokens simplify design systems?', a: 'Updating one --primary variable in :root updates every button, border, and link across the entire application.' },
    ],
    relatedTopics: ['Best Practices', 'Interview Questions'],
  }),
  t('css', {
    slug: 'best-practices',
    title: 'CSS Best Practices',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'Write scalable, conflict-free CSS using tokens, CSS Modules, and mobile-first rules.',
    definition: 'Scalable CSS avoids specificity wars, magic numbers, and global leaks through consistent naming and modular scoping.',
    explanation: 'Group styles by component or route (`page.module.css`), use consistent spacing scales, and test across 320px–1440px widths.',
    syntax: '.container { max-width: 1280px; margin: 0 auto; padding: 0 20px; }',
    codeExample: `.btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 12px 20px;
  border-radius: var(--radius-md);
  cursor: pointer;
}`,
    lineByLine: [
      { line: 'display: inline-flex; align-items: center;', explain: 'Perfectly centers icons next to button text.' },
    ],
    expectedOutput: 'Consistent, reusable button alignment with icon and label.',
    realWorld: 'Teams enforce Stylelint and CSS Modules so large codebases stay clean.',
    commonMistakes: [
      'Overusing position: absolute for normal page flow.',
    ],
    bestPractices: [
      'Use Flexbox/Grid for layout flow and reserve position: fixed/sticky for headers and FABs.',
    ],
    practiceQuestions: [
      'Refactor a fixed-pixel card container to use max-width and clamp().',
    ],
    interviewQA: [
      { q: 'What is the difference between visibility: hidden and display: none?', a: 'visibility: hidden hides the element visually while preserving its layout space; display: none removes it from layout flow entirely.' },
    ],
    relatedTopics: ['Interview Questions', 'Practical Projects'],
  }),
  t('css', {
    slug: 'interview-questions',
    title: 'CSS Interview Questions & Answers',
    difficulty: 'Intermediate',
    readTime: '7 min',
    summary: 'Key CSS interview questions: Positioning, Z-index stacking context, Flexbox vs Grid.',
    definition: 'CSS interviews evaluate layout problem-solving, stacking contexts, and rendering performance.',
    explanation: 'Be prepared to explain `relative` vs `absolute` vs `fixed` vs `sticky`, how stacking contexts work with `z-index`, and how to center elements reliably.',
    syntax: '.badge { position: absolute; top: -8px; right: -8px; z-index: 10; }',
    codeExample: `.card-wrap { position: relative; }
.badge {
  position: absolute;
  top: 12px;
  right: 12px;
  z-index: 10;
}`,
    lineByLine: [
      { line: 'position: relative;', explain: 'Creates the positioning anchor for the absolute child badge.' },
      { line: 'position: absolute; top: 12px; right: 12px;', explain: 'Pins the badge 12px from the top-right corner of .card-wrap.' },
    ],
    expectedOutput: 'Badge sits cleanly in the top-right corner inside the card.',
    realWorld: 'Notification badges, modal overlays, and sticky navbars rely on positioning and stacking contexts.',
    commonMistakes: [
      'Using position: absolute without setting position: relative on the parent.',
    ],
    bestPractices: [
      'Keep z-index values in a documented scale (10 dropdown, 40 header, 50 FAB, 100 modal).',
    ],
    practiceQuestions: [
      'Build a sticky navbar with z-index: 45 that stays pinned while scrolling.',
    ],
    interviewQA: [
      { q: 'What is the difference between position: fixed and position: sticky?', a: 'fixed positions relative to the viewport at all times; sticky acts like relative until scroll reaches its threshold, then sticks within its parent container.' },
    ],
    relatedTopics: ['Practical Projects', 'Bootstrap Introduction'],
  }),
  t('css', {
    slug: 'practical-projects',
    title: 'CSS3 Practical Projects',
    difficulty: 'Intermediate',
    readTime: '9 min',
    summary: 'Style a Pricing Table, Glassmorphic Hero, and Responsive Admin Dashboard in CSS3.',
    definition: 'Real CSS projects combine Grid, Flexbox, variables, hover transitions, and media queries.',
    explanation: 'Build a responsive 3-tier pricing layout highlighting the popular plan with a gradient border and smooth hover elevation.',
    syntax: '.pricing-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 24px; }',
    codeExample: `.featured {
  padding: 2px;
  border-radius: 18px;
  background: linear-gradient(135deg, #6366f1, #f59e0b);
}
.featured-inner {
  background: #12121a;
  border-radius: 16px;
  padding: 28px;
}`,
    lineByLine: [
      { line: 'padding: 2px + gradient background', explain: 'Creates a crisp 2px gradient border around the inner dark card.' },
    ],
    expectedOutput: 'Featured pricing card displays a glowing indigo-to-amber gradient border.',
    realWorld: 'This exact 2px-padding gradient wrapper technique powers SK KeyCode’s AdmissionCard banner.',
    commonMistakes: [
      'Setting the same border-radius on outer and inner boxes instead of outer = inner + padding.',
    ],
    bestPractices: [
      'Test every project at 375px mobile and 1440px desktop widths.',
    ],
    practiceQuestions: [
      'Build a 3-card pricing grid with a featured middle card using gradient border.',
    ],
    interviewQA: [
      { q: 'How do you create a rounded gradient border cleanly in CSS?', a: 'Wrap an inner container with solid background inside an outer container with gradient background and padding equal to the border width.' },
    ],
    relatedTopics: ['Bootstrap Introduction'],
  }),
];

const bootstrapTopics = [
  t('bootstrap', {
    slug: 'introduction',
    title: 'Introduction to Bootstrap 5',
    difficulty: 'Beginner',
    readTime: '6 min',
    summary: 'Rapidly build responsive, mobile-first UIs using Bootstrap 5 utility classes and components.',
    definition: 'Bootstrap is the world’s most popular open-source CSS framework providing a 12-column responsive grid, utility classes, and prebuilt interactive components.',
    explanation: 'Bootstrap 5 removed the jQuery dependency in favor of pure vanilla JavaScript and added CSS variables, expanded spacing/color utilities, and an improved responsive grid system.',
    syntax: '<div class="container py-5"><button class="btn btn-primary">Apply</button></div>',
    codeExample: `<div class="container py-4">
  <div class="alert alert-primary d-flex justify-content-between align-items-center">
    <span><strong>SK Classes:</strong> New Batch Starting Monday!</span>
    <a href="/admission" class="btn btn-sm btn-primary">Enroll</a>
  </div>
</div>`,
    lineByLine: [
      { line: 'container py-4', explain: 'Centers content with responsive max-width and vertical padding.' },
      { line: 'alert alert-primary', explain: 'Renders a styled blue notification banner.' },
      { line: 'd-flex justify-content-between', explain: 'Applies Flexbox spacing with utility classes.' },
    ],
    expectedOutput: 'Centered blue banner with text on the left and a compact Enroll button on the right.',
    realWorld: 'Admin panels, internal tools, and rapid prototypes use Bootstrap to ship responsive screens in hours.',
    commonMistakes: [
      'Mixing Bootstrap 4 data-toggle attributes with Bootstrap 5 data-bs-toggle.',
    ],
    bestPractices: [
      'Always use Bootstrap 5+ (data-bs-*) without jQuery.',
    ],
    practiceQuestions: [
      'Create a centered alert with a green btn-success action button.',
    ],
    interviewQA: [
      { q: 'What major change came in Bootstrap 5?', a: 'Bootstrap 5 dropped jQuery completely, dropped IE support, and added CSS custom properties and RTL support.' },
    ],
    relatedTopics: ['History and Features', '12-Column Grid System'],
  }),
  t('bootstrap', {
    slug: 'history-and-features',
    title: 'History and Features of Bootstrap',
    difficulty: 'Beginner',
    readTime: '5 min',
    summary: 'Created at Twitter (2011) to unify internal UIs; now powers millions of responsive sites.',
    definition: 'Developed by Mark Otto and Jacob Thornton at Twitter in 2011, Bootstrap standardized responsive grids and reusable UI widgets.',
    explanation: 'Key features include a 6-breakpoint responsive grid (`xs` to `xxl`), Sass theming, utility API (`m-*`, `p-*`, `d-flex`), and accessible JS plugins (Modals, Offcanvas, Toasts, Dropdowns).',
    syntax: '<span class="badge bg-warning text-dark">New</span>',
    codeExample: `<div class="d-flex gap-2">
  <span class="badge bg-primary">Java</span>
  <span class="badge bg-success">Python</span>
  <span class="badge bg-warning text-dark">Admissions Open</span>
</div>`,
    lineByLine: [
      { line: 'd-flex gap-2', explain: 'Flex row with 0.5rem spacing between badges.' },
      { line: 'bg-warning text-dark', explain: 'Ensures high contrast dark text on yellow background.' },
    ],
    expectedOutput: 'Three aligned color-coded course badges.',
    realWorld: 'Portals, LMS dashboards, and university sites use Bootstrap badges and alerts.',
    commonMistakes: [
      'Using light text on bg-warning without text-dark, hurting contrast.',
    ],
    bestPractices: [
      'Customize Bootstrap via Sass variables instead of overriding hundreds of rules.',
    ],
    practiceQuestions: [
      'Display 4 course tags with gap-2 utility.',
    ],
    interviewQA: [
      { q: 'Name Bootstrap 5’s 6 responsive breakpoints.', a: 'xs (<576px), sm (>=576px), md (>=768px), lg (>=992px), xl (>=1200px), and xxl (>=1400px).' },
    ],
    relatedTopics: ['Installation and Setup', '12-Column Grid System'],
  }),
  t('bootstrap', {
    slug: 'installation-and-setup',
    title: 'Installation & Setup (CDN and npm)',
    difficulty: 'Beginner',
    readTime: '5 min',
    summary: 'Include Bootstrap 5 via CDN links or install via npm for Sass customization.',
    definition: 'Bootstrap installs either via two CDN tags (CSS + bundle JS) or via `npm install bootstrap`.',
    explanation: 'Always include `bootstrap.bundle.min.js` (which includes Popper.js) before `</body>` so Dropdowns, Tooltips, and Modals work cleanly.',
    syntax: '<link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet">',
    codeExample: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet" />
</head>
<body class="p-4">
  <button class="btn btn-primary">Bootstrap Ready</button>
  <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js"></script>
</body>
</html>`,
    lineByLine: [
      { line: 'bootstrap.bundle.min.js', explain: 'Includes Popper.js needed for dropdowns and tooltips.' },
    ],
    expectedOutput: 'Renders styled blue Bootstrap button with working interactive plugins.',
    realWorld: 'Static landing pages use CDN for speed; React/Next.js projects install via npm or react-bootstrap.',
    commonMistakes: [
      'Including bootstrap.min.css without bootstrap.bundle.min.js and wondering why Modals fail to open.',
    ],
    bestPractices: [
      'Use bootstrap.bundle.min.js instead of bootstrap.min.js so Popper is included.',
    ],
    practiceQuestions: [
      'Set up an HTML file with Bootstrap 5 CDN and verify a dropdown button opens.',
    ],
    interviewQA: [
      { q: 'What is the difference between bootstrap.min.js and bootstrap.bundle.min.js?', a: 'bootstrap.bundle.min.js includes Popper.js required for positioning dropdowns, popovers, and tooltips; bootstrap.min.js does not.' },
    ],
    relatedTopics: ['12-Column Grid System', 'Components & Modals'],
  }),
  t('bootstrap', {
    slug: 'grid-system',
    title: 'Bootstrap 12-Column Responsive Grid',
    difficulty: 'Beginner',
    readTime: '7 min',
    summary: 'Master container, row, col-md-*, and g-* gutters for responsive multi-column layouts.',
    definition: 'Bootstrap’s grid divides any `.row` into 12 equal responsive columns using CSS Flexbox.',
    explanation: 'Wrap columns (`.col-*`) inside `.row` inside `.container`. Specify responsive widths like `col-12 col-md-6 col-lg-4` so cards stack 1-per-row on mobile, 2 on tablets, and 3 on laptops.',
    syntax: '<div class="container"><div class="row g-3"><div class="col-md-6">Left</div><div class="col-md-6">Right</div></div></div>',
    codeExample: `<div class="container my-4">
  <div class="row g-3">
    <div class="col-12 col-md-6 col-lg-4"><div class="p-3 border rounded">C++</div></div>
    <div class="col-12 col-md-6 col-lg-4"><div class="p-3 border rounded">Java</div></div>
    <div class="col-12 col-md-12 col-lg-4"><div class="p-3 border rounded">Python</div></div>
  </div>
</div>`,
    lineByLine: [
      { line: 'row g-3', explain: 'Creates a flex grid row with level-3 horizontal & vertical gutter spacing.' },
      { line: 'col-12 col-md-6 col-lg-4', explain: '100% width on phones, 50% on tablets, 33.3% on desktop.' },
    ],
    expectedOutput: 'Three bordered course boxes arranged in 3 columns on desktop, stacking cleanly on mobile.',
    realWorld: 'Product grids, course catalogs, and multi-column forms rely on Bootstrap’s 12-column breakpoints.',
    commonMistakes: [
      'Placing .col-* directly inside .container without a .row parent.',
    ],
    bestPractices: [
      'Use g-3 / g-4 gutters on .row instead of manual margins on columns.',
    ],
    practiceQuestions: [
      'Create a 4-column feature grid on lg screens that collapses to 2 on md and 1 on xs.',
    ],
    interviewQA: [
      { q: 'Why must .col-* be direct children of .row?', a: '.row applies negative horizontal margins that offset the horizontal padding on .col-* children.' },
    ],
    relatedTopics: ['Components & Modals', 'Forms & Utilities'],
  }),
  t('bootstrap', {
    slug: 'components-and-modals',
    title: 'Bootstrap Navbars, Cards, Forms & Modals',
    difficulty: 'Intermediate',
    readTime: '8 min',
    summary: 'Use prebuilt responsive Navbars, Cards, Form validation classes, and Modals.',
    definition: 'Bootstrap provides ready-to-use interactive UI components wired with `data-bs-*` attributes.',
    explanation: 'Combine `.card`, `.navbar-expand-lg`, `.form-control`, and `.modal` to assemble complete web interfaces rapidly.',
    syntax: '<button data-bs-toggle="modal" data-bs-target="#infoModal">Open</button>',
    codeExample: `<div class="card shadow-sm" style="max-width: 22rem;">
  <div class="card-body">
    <h5 class="card-title">Full Stack Bootcamp</h5>
    <p class="card-text text-muted">Next.js, Node.js, SQL &amp; MongoDB.</p>
    <button class="btn btn-primary" data-bs-toggle="modal" data-bs-target="#enrollModal">
      Details
    </button>
  </div>
</div>`,
    lineByLine: [
      { line: 'card shadow-sm', explain: 'Adds clean bordered container with subtle elevation.' },
      { line: 'data-bs-toggle="modal"', explain: 'Opens the modal matching #enrollModal without custom JS.' },
    ],
    expectedOutput: 'Clean course card with title, muted description, and interactive Details button.',
    realWorld: 'Student portals and CMS dashboards ship rich modals and responsive navbars rapidly with Bootstrap.',
    commonMistakes: [
      'Nesting one Bootstrap modal inside another modal.',
    ],
    bestPractices: [
      'Place .modal markup at the root level of <body> to prevent z-index clipping.',
    ],
    practiceQuestions: [
      'Add a dismissible Bootstrap Modal confirming an enquiry submission.',
    ],
    interviewQA: [
      { q: 'How do Bootstrap 5 JS components initialize without writing JavaScript?', a: 'Bootstrap scans data-bs-toggle and data-bs-target attributes automatically via event delegation.' },
    ],
    relatedTopics: ['Best Practices', 'Interview Questions'],
  }),
  t('bootstrap', {
    slug: 'best-practices',
    title: 'Bootstrap Best Practices & Real-World Usage',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'Avoid bloat, customize Sass variables, and combine utility classes cleanly.',
    definition: 'Effective Bootstrap usage relies on importing only needed modules, customizing theme tokens, and respecting the grid hierarchy.',
    explanation: 'Tree-shake unused components in Sass builds and keep markup readable by avoiding excessive utility chains.',
    syntax: '$primary: #6366f1; @import "bootstrap/scss/bootstrap";',
    codeExample: `<form class="needs-validation row g-3" novalidate>
  <div class="col-md-6">
    <label class="form-label">Student Email</label>
    <input type="email" class="form-control" required />
  </div>
  <div class="col-12">
    <button class="btn btn-primary" type="submit">Submit</button>
  </div>
</form>`,
    lineByLine: [
      { line: 'form-label & form-control', explain: 'Applies consistent spacing, focus ring, and height across inputs.' },
    ],
    expectedOutput: 'Aligned responsive form with clean focus border.',
    realWorld: 'Enterprise internal dashboards customize $primary and $border-radius via Sass for instant brand alignment.',
    commonMistakes: [
      'Editing dist/bootstrap.css directly instead of overriding via Sass or a separate custom CSS file.',
    ],
    bestPractices: [
      'Never modify core Bootstrap files directly; override via Sass or custom CSS loaded afterward.',
    ],
    practiceQuestions: [
      'Build a 2-column responsive Admission summary form using Bootstrap form-control and form-select.',
    ],
    interviewQA: [
      { q: 'How do you center a block horizontally in Bootstrap 5?', a: 'Use mx-auto on a fixed/max-width block, or d-flex justify-content-center on the parent.' },
    ],
    relatedTopics: ['Real-World Applications', 'Interview Questions'],
  }),
  t('bootstrap', {
    slug: 'real-world-applications',
    title: 'Real-World Applications of Bootstrap',
    difficulty: 'Intermediate',
    readTime: '6 min',
    summary: 'How startups, internal admin portals, and SaaS dashboards ship fast with Bootstrap 5.',
    definition: 'Bootstrap accelerates production web development for dashboards, e-commerce catalogs, and responsive forms.',
    explanation: 'Many CRM panels, hospital portals, and college ERP systems rely on Bootstrap because every developer on the team knows `.row`, `.col-md-*`, `.table-responsive`, and `.modal` immediately.',
    syntax: '<div class="table-responsive"><table class="table table-striped">...</table></div>',
    codeExample: `<div class="table-responsive">
  <table class="table table-hover align-middle">
    <thead class="table-dark"><tr><th>ID</th><th>Student</th><th>Status</th></tr></thead>
    <tbody><tr><td>SKC-2026-00001</td><td>Riya</td><td><span class="badge bg-success">Active</span></td></tr></tbody>
  </table>
</div>`,
    lineByLine: [
      { line: 'table-responsive', explain: 'Adds clean horizontal scrolling on mobile phones without breaking page width.' },
    ],
    expectedOutput: 'Responsive striped admin table with dark header and green Active badge.',
    realWorld: 'ERP dashboards, LMS portals, and admin back-offices use table-responsive daily.',
    commonMistakes: ['Putting wide tables directly on mobile pages without .table-responsive.'],
    bestPractices: ['Always wrap data tables in .table-responsive.'],
    practiceQuestions: ['Create a responsive student attendance table using table-striped and table-hover.'],
    interviewQA: [
      { q: 'How does .table-responsive work?', a: 'It wraps the table in an overflow-x: auto container so wide tables scroll horizontally on small screens.' },
    ],
    relatedTopics: ['Interview Questions', 'Practical Projects'],
  }),
  t('bootstrap', {
    slug: 'interview-questions',
    title: 'Bootstrap 5 Interview Questions & Answers',
    difficulty: 'Intermediate',
    readTime: '7 min',
    summary: 'Essential Bootstrap 5 interview questions on Grid, Flexbox utilities, Offcanvas, and Sass.',
    definition: 'Bootstrap interviews assess responsive grid mastery, utility classes, and Bootstrap 4 vs 5 differences.',
    explanation: 'Know how `.container` vs `.container-fluid` behaves, how spacing utilities (`m-3`, `px-4`) map to `rem`, and how `offcanvas` sidebars work.',
    syntax: '<div class="container-fluid px-4">...</div>',
    codeExample: `<button class="btn btn-dark" data-bs-toggle="offcanvas" data-bs-target="#menu">Open Menu</button>
<div class="offcanvas offcanvas-start" id="menu">
  <div class="offcanvas-header"><h5 class="offcanvas-title">SK KeyCode</h5></div>
  <div class="offcanvas-body">Navigation links here.</div>
</div>`,
    lineByLine: [
      { line: 'offcanvas offcanvas-start', explain: 'Slide-in left drawer menu built natively into Bootstrap 5.' },
    ],
    expectedOutput: 'Clicking Open Menu slides out a left sidebar drawer.',
    realWorld: 'Mobile navigation drawers and shopping cart sidebars use Offcanvas.',
    commonMistakes: ['Using container-fluid when a readable max-width centered container was intended.'],
    bestPractices: ['Use container-lg or container for readable article widths.'],
    practiceQuestions: ['Build a mobile slide-out filter sidebar using Bootstrap Offcanvas.'],
    interviewQA: [
      { q: 'What is the difference between .container and .container-fluid?', a: '.container has responsive fixed max-widths at each breakpoint and is centered; .container-fluid always spans 100% of the viewport width.' },
    ],
    relatedTopics: ['Practical Projects'],
  }),
  t('bootstrap', {
    slug: 'practical-projects',
    title: 'Bootstrap 5 Practical Projects',
    difficulty: 'Intermediate',
    readTime: '8 min',
    summary: 'Build a Responsive Coaching Institute Landing Page & Admin Student Portal in Bootstrap 5.',
    definition: 'Practical Bootstrap projects combine Navbar, Hero Grid, Feature Cards, Modal, and Form Validation.',
    explanation: 'Combine a collapsible `navbar-expand-lg`, 3-column course cards (`col-md-4`), and a modal enquiry form.',
    syntax: '<nav class="navbar navbar-expand-lg navbar-dark bg-dark">...</nav>',
    codeExample: `<nav class="navbar navbar-expand-lg navbar-dark bg-dark px-3">
  <a class="navbar-brand fw-bold" href="#">SK Classes</a>
  <button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#nav">
    <span class="navbar-toggler-icon"></span>
  </button>
  <div class="collapse navbar-collapse" id="nav">
    <ul class="navbar-nav ms-auto"><li class="nav-item"><a class="nav-link" href="#courses">Courses</a></li></ul>
  </div>
</nav>`,
    lineByLine: [
      { line: 'ms-auto', explain: 'Margin-start auto pushes navigation links to the right side.' },
    ],
    expectedOutput: 'Responsive dark navbar that collapses into a hamburger menu on mobile.',
    realWorld: 'Responsive company sites and coaching portals use this exact navbar pattern.',
    commonMistakes: ['Forgetting navbar-toggler-icon inside the toggle button.'],
    bestPractices: ['Always test the collapsed mobile menu at 375px width.'],
    practiceQuestions: ['Build a complete responsive SK Classes landing page with Navbar, 4 Course Cards, and Contact Modal.'],
    interviewQA: [
      { q: 'Why did Bootstrap 5 rename ml-auto to ms-auto?', a: 'Bootstrap 5 adopted logical RTL-friendly names: start (s) and end (e) instead of left (l) and right (r).' },
    ],
    relatedTopics: ['JavaScript Introduction'],
  }),
];

module.exports = { htmlTopics, cssTopics, bootstrapTopics };
