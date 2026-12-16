/**
 * Builds rich, structured Markdown for each Notes topic containing all 12 required educational sections.
 */
function buildTopicMarkdown(topic, subjectName, nextTopicTitle) {
  const lineByLineMd = (topic.lineByLine || [])
    .map((item) => `- \`${item.line}\` — ${item.explain}`)
    .join('\n');

  const mistakesMd = (topic.commonMistakes || [])
    .map((m) => `- ⚠️ ${m}`)
    .join('\n');

  const bestPracticesMd = (topic.bestPractices || [])
    .map((b) => `- ✅ ${b}`)
    .join('\n');

  const practiceMd = (topic.practiceQuestions || [])
    .map((q, idx) => `${idx + 1}. ${q}`)
    .join('\n');

  const interviewMd = (topic.interviewQA || [])
    .map((qa, idx) => `**Q${idx + 1}. ${qa.q}**\n\n> ${qa.a}`)
    .join('\n\n');

  const relatedList = (topic.relatedTopics || []).map((r) => `\`${r}\``).join(' • ');
  const nextText = nextTopicTitle
    ? `**Next Lesson:** Proceed to **${nextTopicTitle}** in ${subjectName}.`
    : `**Course Milestone:** You have reached the final chapter of **${subjectName}** — try building the Practical Projects or test yourself in the Practice Arena!`;

  return `## 1. Definition
> **${topic.title}:** ${topic.definition}

## 2. Simple & Detailed Explanation
${topic.explanation}

## 3. Syntax
\`\`\`${topic.lang || 'text'}
${topic.syntax}
\`\`\`

## 4. Working Code Example
\`\`\`${topic.lang || 'text'}
${topic.codeExample}
\`\`\`

## 5. Line-by-Line Code Explanation
${lineByLineMd}

## 6. Expected Output
\`\`\`text
${topic.expectedOutput}
\`\`\`

## 7. Real-World Applications & Examples
${topic.realWorld}

## 8. Common Mistakes to Avoid
${mistakesMd}

## 9. Best Practices
${bestPracticesMd}

## 10. Beginner-Friendly Practice Questions
${practiceMd}

## 11. Interview Questions & Answers
${interviewMd}

## 12. Related Topics & Next Lesson
- **Related Topics:** ${relatedList || subjectName}
- ${nextText}`;
}

/**
 * Helper to create a complete topic object concisely while enforcing all 12 required fields.
 */
function makeTopic(cfg) {
  const required = [
    'slug',
    'title',
    'difficulty',
    'readTime',
    'summary',
    'definition',
    'explanation',
    'syntax',
    'codeExample',
    'lineByLine',
    'expectedOutput',
    'realWorld',
    'commonMistakes',
    'bestPractices',
    'practiceQuestions',
    'interviewQA',
  ];
  for (const key of required) {
    if (!cfg[key] || (Array.isArray(cfg[key]) && cfg[key].length === 0)) {
      throw new Error(`Missing required field "${key}" in topic "${cfg.slug || cfg.title}"`);
    }
  }
  return cfg;
}

module.exports = { buildTopicMarkdown, makeTopic };
