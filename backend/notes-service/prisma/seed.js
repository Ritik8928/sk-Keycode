const { PrismaClient } = require('@prisma/client');
const { buildTopicMarkdown } = require('./seed-data/builder');
const { htmlTopics, cssTopics, bootstrapTopics } = require('./seed-data/web-core');
const { javascriptTopics, tsTopics } = require('./seed-data/js-ts');
const { reactTopics, nodeTopics } = require('./seed-data/react-node');
const { pythonTopics, mlTopics, dataScienceTopics } = require('./seed-data/python-ml-ds');
const { sqlTopics, mysqlTopics, mongoTopics } = require('./seed-data/databases');
const { dsaTopics, gitTopics } = require('./seed-data/dsa-git');
const { cTopics, cppTopics } = require('./seed-data/c-cpp');
const { javaTopics } = require('./seed-data/java');
const { csharpTopics, phpTopics } = require('./seed-data/csharp-php');

const prisma = new PrismaClient();

const catalog = [
  {
    slug: 'html',
    name: 'HTML',
    category: 'Web & Frontend',
    description: 'Master HTML5 document structure, semantic tags, accessible forms, media, and technical SEO.',
    icon: 'Globe',
    color: '#f97316',
    order: 1,
    topics: htmlTopics,
  },
  {
    slug: 'css',
    name: 'CSS',
    category: 'Web & Frontend',
    description: 'Learn CSS3 selectors, Box Model, Flexbox, CSS Grid, animations, and responsive design.',
    icon: 'Palette',
    color: '#38bdf8',
    order: 2,
    topics: cssTopics,
  },
  {
    slug: 'javascript',
    name: 'JavaScript',
    category: 'Languages',
    description: 'Complete 34-chapter JavaScript track from fundamentals and OOP to Closures, Promises & Event Loop.',
    icon: 'Zap',
    color: '#eab308',
    order: 3,
    topics: javascriptTopics,
  },
  {
    slug: 'python',
    name: 'Python',
    category: 'Languages',
    description: 'Complete 34-chapter Python track covering Lists, Tuples, Dicts, Sets, OOP, Decorators & Generators.',
    icon: 'Terminal',
    color: '#10b981',
    order: 4,
    topics: pythonTopics,
  },
  {
    slug: 'java',
    name: 'Java',
    category: 'Languages',
    description: 'Complete 34-chapter Java track: JVM, OOP, Collections, Streams API, Exceptions & Virtual Threads.',
    icon: 'Coffee',
    color: '#f59e0b',
    order: 5,
    topics: javaTopics,
  },
  {
    slug: 'c',
    name: 'C Programming',
    category: 'Languages',
    description: 'Procedural systems mastery: pointers, dynamic memory, structs, unions, file I/O, and C libraries.',
    icon: 'Cpu',
    color: '#3b82f6',
    order: 6,
    topics: cTopics,
  },
  {
    slug: 'cpp',
    name: 'C++',
    category: 'Languages',
    description: 'Complete 34-chapter C++ track: references, OOP, RAII, STL vectors/maps/sets, templates & smart pointers.',
    icon: 'Code2',
    color: '#6366f1',
    order: 7,
    topics: cppTopics,
  },
  {
    slug: 'csharp',
    name: 'C#',
    category: 'Languages',
    description: 'Complete 34-chapter C# & .NET track: properties, ValueTuples, LINQ, async/await, and ASP.NET Core.',
    icon: 'Hash',
    color: '#a855f7',
    order: 8,
    topics: csharpTopics,
  },
  {
    slug: 'php',
    name: 'PHP',
    category: 'Languages',
    description: 'Complete 34-chapter PHP 8 track: associative arrays, match, OOP traits, PDO security, and Laravel.',
    icon: 'Server',
    color: '#818cf8',
    order: 9,
    topics: phpTopics,
  },
  {
    slug: 'sql',
    name: 'SQL',
    category: 'Databases',
    description: 'Relational queries, DDL/DML, Joins, GROUP BY, CTEs, Window Functions, Indexes, and ACID.',
    icon: 'Database',
    color: '#06b6d4',
    order: 10,
    topics: sqlTopics,
  },
  {
    slug: 'mysql',
    name: 'MySQL',
    category: 'Databases',
    description: 'MySQL 8 InnoDB architecture, views, triggers, stored procedures, EXPLAIN, and indexing.',
    icon: 'Database',
    color: '#0ea5e9',
    order: 11,
    topics: mysqlTopics,
  },
  {
    slug: 'mongodb',
    name: 'MongoDB',
    category: 'Databases',
    description: 'NoSQL document modeling, CRUD operators, Aggregation Pipelines, ESR indexing, and Mongoose.',
    icon: 'Leaf',
    color: '#22c55e',
    order: 12,
    topics: mongoTopics,
  },
  {
    slug: 'reactjs',
    name: 'React.js',
    category: 'Web & Frontend',
    description: 'JSX, components, props, useState, useEffect, custom hooks, Zustand, and performance.',
    icon: 'Atom',
    color: '#38bdf8',
    order: 13,
    topics: reactTopics,
  },
  {
    slug: 'nodejs',
    name: 'Node.js',
    category: 'Web & Frontend',
    description: 'V8 + libuv runtime, fs/streams, Express middleware, Prisma/MongoDB APIs, JWT & SSE.',
    icon: 'Workflow',
    color: '#4ade80',
    order: 14,
    topics: nodeTopics,
  },
  {
    slug: 'bootstrap',
    name: 'Bootstrap',
    category: 'Web & Frontend',
    description: 'Responsive 12-column grid, Bootstrap 5 utilities, navbars, modals, and Sass customization.',
    icon: 'LayoutGrid',
    color: '#8b5cf6',
    order: 15,
    topics: bootstrapTopics,
  },
  {
    slug: 'typescript',
    name: 'TypeScript',
    category: 'Languages',
    description: 'Complete 34-chapter TypeScript track: strict types, unions, tuples, generics, and utility types.',
    icon: 'FileCode2',
    color: '#3b82f6',
    order: 16,
    topics: tsTopics,
  },
  {
    slug: 'dsa',
    name: 'Data Structures and Algorithms (DSA)',
    category: 'CS & AI',
    description: 'Big-O, Two Pointers, Sliding Window, Linked Lists, Stacks, Trees, Heaps, Graphs & Dynamic Programming.',
    icon: 'GitBranch',
    color: '#ec4899',
    order: 17,
    topics: dsaTopics,
  },
  {
    slug: 'git-github',
    name: 'Git and GitHub',
    category: 'CS & AI',
    description: 'Version control, staging, branching, merge conflicts, rebase, Pull Requests & GitHub Actions.',
    icon: 'GitMerge',
    color: '#f43f5e',
    order: 18,
    topics: gitTopics,
  },
  {
    slug: 'machine-learning',
    name: 'Machine Learning',
    category: 'CS & AI',
    description: 'Supervised vs Unsupervised ML, Regression, Classification, Trees, K-Means & Evaluation Metrics.',
    icon: 'Brain',
    color: '#14b8a6',
    order: 19,
    topics: mlTopics,
  },
  {
    slug: 'data-science',
    name: 'Data Science',
    category: 'CS & AI',
    description: 'Data lifecycle, NumPy vectorization, Pandas cleaning/groupby, EDA, statistics & visualization.',
    icon: 'BarChart3',
    color: '#fb923c',
    order: 20,
    topics: dataScienceTopics,
  },
];

async function main() {
  // Remove obsolete subjects not in the 20-subject catalog
  const validSlugs = catalog.map((c) => c.slug);
  await prisma.subject.deleteMany({
    where: { slug: { notIn: validSlugs } },
  });

  let totalTopics = 0;

  for (const subj of catalog) {
    const subject = await prisma.subject.upsert({
      where: { slug: subj.slug },
      update: {
        name: subj.name,
        category: subj.category,
        description: subj.description,
        icon: subj.icon,
        color: subj.color,
        order: subj.order,
      },
      create: {
        slug: subj.slug,
        name: subj.name,
        category: subj.category,
        description: subj.description,
        icon: subj.icon,
        color: subj.color,
        order: subj.order,
      },
    });

    // Keep topics clean per subject so renamed slugs don't linger
    const topicSlugs = subj.topics.map((t) => t.slug);
    await prisma.topic.deleteMany({
      where: {
        subjectId: subject.id,
        slug: { notIn: topicSlugs },
      },
    });

    for (let i = 0; i < subj.topics.length; i++) {
      const t = subj.topics[i];
      const nextTopic = subj.topics[i + 1];
      const contentMarkdown = buildTopicMarkdown(t, subj.name, nextTopic ? nextTopic.title : null);

      await prisma.topic.upsert({
        where: { subjectId_slug: { subjectId: subject.id, slug: t.slug } },
        update: {
          title: t.title,
          difficulty: t.difficulty,
          readTime: t.readTime,
          summary: t.summary,
          contentMarkdown,
          codeExample: t.codeExample,
          language: t.lang || 'javascript',
          order: i + 1,
        },
        create: {
          subjectId: subject.id,
          slug: t.slug,
          title: t.title,
          difficulty: t.difficulty,
          readTime: t.readTime,
          summary: t.summary,
          contentMarkdown,
          codeExample: t.codeExample,
          language: t.lang || 'javascript',
          order: i + 1,
        },
      });
      totalTopics++;
    }
  }

  console.log(`Seeded ${catalog.length} subjects and ${totalTopics} complete 12-section note topics.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
