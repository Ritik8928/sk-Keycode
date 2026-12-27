const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const Groq = require('groq-sdk');
const path = require('path');

require('dotenv').config({ path: path.resolve(__dirname, '../../../.env'), override: false });

const { getConnectionStatus, requireDbMiddleware, startServiceWithMongo } = require('../../shared/db');
const { ChatSession } = require('../../shared/models');
const { optionalAuth, cookieParser } = require('../../shared/authMiddleware');

const app = express();
const PORT = process.env.PORT || 4007;

const PREFERRED_MODELS = [
  process.env.GROQ_MODEL,
  'openai/gpt-oss-20b',
  'qwen/qwen3.8-27b',
  'openai/gpt-oss-120b',
  'llama-3.3-70b-versatile',
  'llama-3.1-8b-instant',
].filter(Boolean);
let resolvedGroqModel = process.env.GROQ_MODEL || 'openai/gpt-oss-20b';

app.set('trust proxy', 1);
app.use(helmet({ contentSecurityPolicy: false }));
app.use(
  cors({
    origin: process.env.CORS_ORIGIN
      ? process.env.CORS_ORIGIN.split(',').map((s) => s.trim()).filter(Boolean)
      : true,
    credentials: true,
  })
);
app.use(morgan('dev'));
app.use(cookieParser());
app.use(express.json({ limit: '1mb' }));

app.use(requireDbMiddleware);

function assertSessionOwnership(sessionDoc, reqUser) {
  if (!sessionDoc) return true;
  if (!sessionDoc.userId || sessionDoc.userId === 'guest') return true;
  if (!reqUser) return false;
  return sessionDoc.userId === reqUser.userId || reqUser.role === 'ADMIN';
}

async function getSessionMessages(sessionId, reqUser) {
  const doc = await ChatSession.findOne({ sessionId }).lean();
  if (!doc) return { allowed: true, messages: [] };
  if (!assertSessionOwnership(doc, reqUser)) return { allowed: false, messages: [] };
  return { allowed: true, messages: doc.messages || [] };
}

async function appendMessages(sessionId, reqUser, newMsgs) {
  const existing = await ChatSession.findOne({ sessionId });
  if (existing && !assertSessionOwnership(existing, reqUser)) {
    throw Object.assign(new Error('Forbidden chat session'), { statusCode: 403 });
  }
  await ChatSession.findOneAndUpdate(
    { sessionId },
    {
      $setOnInsert: reqUser?.userId ? { sessionId } : { sessionId, userId: 'guest' },
      $push: { messages: { $each: newMsgs } },
      ...(reqUser?.userId ? { $set: { userId: reqUser.userId } } : {}),
    },
    { upsert: true, new: true }
  );
}

function buildSystemPrompt(pageContext = '/') {
  return `You are SK AI Mentor, the official intelligent assistant for "SK KeyCode" ("Key of Success"), the digital learning platform of SK Classes coaching institute.

Current user route/page context: "${pageContext}"

Your capabilities and guidelines:
0. Keep every reply proportional to the question. Answer only what the user asked, concisely by default: 1–3 sentences for simple questions. For complex requests, include only the explanation, code, or steps requested. Add examples, extra tips, greetings, promotions, or follow-up suggestions only when asked for or needed to answer accurately.
1. Teach C, C++, Java, Python, JavaScript, DSA, Algorithms, SQL, and Full-Stack Development clearly with concise code examples and complexity analysis.
2. Guide students on SK Classes admissions:
   - Institute Name: SK Classes (Type: Education), founded by Prof. Sahil Ibrahim Khan.
   - Address: Patel Mohalla, Near Jama Masjid, Panvel, Navi Mumbai, 410206, India.
   - Mobile / WhatsApp: +91 98202 14679 | Email: skclassess1@gmail.com.
   - Direct them to the "Join Us / Admission" page (/admission) where they receive an instant Application ID (APP#####) and a downloadable Black & White PDF Acknowledgment.
   - Mention courses offered: C Programming, C++, Java, Python, Web Dev, DSA, Full Stack.
   - Mention batch timings: Morning, Afternoon, Evening, Weekend.
   - Students who solve 10 coding challenges in Challenges (/practice) unlock their official stamped Certificate of Completion signed by Sahil Khan.
3. For quick personal enquiries, remind them they can also tap the green WhatsApp Enquiry button on the bottom-left.
4. Adapt your response to the user's current page context (e.g., if on /editor, help debug code; if on /practice, give algorithmic hints; if on /admission, assist with form questions).
5. Be encouraging, accurate, bilingual-friendly (English + simple Hinglish if user uses Hinglish), and use clean Markdown formatting.`;
}

function buildFallbackReply(userMessage, pageContext) {
  const q = userMessage.toLowerCase();
  if (q.includes('admission') || q.includes('apply') || q.includes('join') || q.includes('fees') || q.includes('batch')) {
    return `### SK Classes — New Admission Guide 🎓\n\nYou can apply online right now on the **[New Admission](/admission)** page!\n\n- **Courses:** C Programming, C++, Java, Python, Web Dev, DSA, Full Stack\n- **Batches:** Morning, Afternoon, Evening, and Weekend\n- **Instant Receipt:** After submitting the 3-step form, you get a unique **Application ID** (\`APP#####\`) and can download your official **Black & White Admission Acknowledgment PDF**.\n\nFor fee structure or counselling, click the green **WhatsApp Enquiry** button at the bottom-left!`;
  }
  if (q.includes('binary search') || q.includes('dsa') || q.includes('complexity') || q.includes('sort')) {
    return `### DSA & Algorithm Tip ⚡\n\nHere is a clean **Binary Search** template in \`O(log n)\` time and \`O(1)\` space:\n\n\`\`\`javascript\nfunction binarySearch(nums, target) {\n  let left = 0, right = nums.length - 1;\n  while (left <= right) {\n    const mid = Math.floor((left + right) / 2);\n    if (nums[mid] === target) return mid;\n    if (nums[mid] < target) left = mid + 1;\n    else right = mid - 1;\n  }\n  return -1;\n}\n\`\`\`\n\nTry running this in **CodeLab** (\`/editor\`) or explore **Learn -> DSA**!`;
  }
  return `### SK AI Mentor (Page: \`${pageContext}\`) 🚀\n\nNamaste! I'm your **SK KeyCode** study & admission assistant.\n\nHere is how I can help you right now:\n- **Coding Doubts:** Ask me about C, C++, Java, Python, JS, DSA, or SQL.\n- **Debugging:** Paste your code or error and I'll explain the fix.\n- **Admissions:** Visit [/admission](/admission) to submit your application and download your **SK Classes Acknowledgment PDF**.`;
}

function getGroqClient() {
  const key = process.env.GROQ_API_KEY;
  if (!key || key === 'your_groq_api_key_here' || key.trim() === '') {
    return null;
  }
  return new Groq({ apiKey: key });
}

let modelResolvedFromApi = false;
async function resolveWorkingModel(groq) {
  if (modelResolvedFromApi && resolvedGroqModel) return resolvedGroqModel;
  try {
    const list = await groq.models.list();
    const available = new Set((list.data || []).map((m) => m.id));
    for (const candidate of PREFERRED_MODELS) {
      if (available.has(candidate)) {
        resolvedGroqModel = candidate;
        modelResolvedFromApi = true;
        return candidate;
      }
    }
    const chatCandidate = (list.data || []).find(
      (m) => !m.id.includes('whisper') && !m.id.includes('guard') && !m.id.includes('orpheus')
    );
    if (chatCandidate) {
      resolvedGroqModel = chatCandidate.id;
      modelResolvedFromApi = true;
      return chatCandidate.id;
    }
  } catch (err) {
    console.warn('Could not list Groq models:', err.message);
  }
  return resolvedGroqModel;
}

app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'chatbot-service',
    port: PORT,
    database: getConnectionStatus(),
    groqConfigured: Boolean(getGroqClient()),
  });
});

app.get('/api/chatbot/history/:sessionId', optionalAuth, async (req, res) => {
  try {
    const result = await getSessionMessages(req.params.sessionId, req.user);
    if (!result.allowed) {
      return res.status(403).json({ error: 'Forbidden: Private chat history belongs to another student.' });
    }
    return res.json({ sessionId: req.params.sessionId, messages: result.messages });
  } catch (err) {
    console.error('History error:', err);
    return res.status(500).json({ error: 'Failed to load chat history' });
  }
});

app.delete('/api/chatbot/history/:sessionId', optionalAuth, async (req, res) => {
  try {
    const existing = await ChatSession.findOne({ sessionId: req.params.sessionId }).lean();
    if (existing && !assertSessionOwnership(existing, req.user)) {
      return res.status(403).json({ error: 'Forbidden: Cannot delete another student chat session.' });
    }
    await ChatSession.deleteOne({ sessionId: req.params.sessionId });
    return res.json({ cleared: true });
  } catch (err) {
    console.error('Clear history error:', err);
    return res.status(500).json({ error: 'Failed to clear chat history' });
  }
});

app.post('/api/chatbot/stream', optionalAuth, async (req, res) => {
  const { sessionId = 'default', message, pageContext = '/' } = req.body || {};
  const userText = String(message || '').trim();
  const safeSessionId = String(sessionId || 'default').trim().slice(0, 120) || 'default';
  if (!userText) {
    return res.status(400).json({ error: 'Message is required' });
  }
  if (userText.length > 8000) {
    return res.status(400).json({ error: 'Message is too long (max 8000 characters)' });
  }

  let historyResult;
  try {
    historyResult = await getSessionMessages(safeSessionId, req.user);
  } catch (err) {
    console.error('Chatbot history precheck error:', err);
    return res.status(500).json({ error: 'Failed to load chat session' });
  }
  if (!historyResult.allowed) {
    return res.status(403).json({ error: 'Forbidden: Chat session belongs to another student.' });
  }

  let clientClosed = false;
  let keepaliveTimer = null;
  req.on('close', () => {
    clientClosed = true;
    if (keepaliveTimer) {
      clearInterval(keepaliveTimer);
      keepaliveTimer = null;
    }
  });

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  keepaliveTimer = setInterval(() => {
    if (!clientClosed && !res.writableEnded) {
      res.write(': ping\n\n');
    }
  }, 15000);

  const recentHistory = historyResult.messages.slice(-10).map((m) => ({ role: m.role, content: m.content }));
  const groq = getGroqClient();

  let fullReply = '';

  try {
    if (groq) {
      let stream;
      const modelToUse = await resolveWorkingModel(groq);
      try {
        stream = await groq.chat.completions.create({
          model: modelToUse,
          temperature: 0.6,
          max_tokens: 2048,
          stream: true,
          messages: [
            { role: 'system', content: buildSystemPrompt(pageContext) },
            ...recentHistory,
            { role: 'user', content: userText },
          ],
        });
      } catch (modelErr) {
        if (modelErr?.status === 404 || String(modelErr?.message).includes('model_not_found')) {
          modelResolvedFromApi = false;
          const fallbackModel = await resolveWorkingModel(groq);
          stream = await groq.chat.completions.create({
            model: fallbackModel,
            temperature: 0.6,
            max_tokens: 2048,
            stream: true,
            messages: [
              { role: 'system', content: buildSystemPrompt(pageContext) },
              ...recentHistory,
              { role: 'user', content: userText },
            ],
          });
        } else {
          throw modelErr;
        }
      }

      for await (const chunk of stream) {
        if (clientClosed) break;
        const delta = chunk.choices?.[0]?.delta?.content || '';
        if (delta) {
          fullReply += delta;
          res.write(`data: ${JSON.stringify({ token: delta })}\n\n`);
        }
      }
      if (!clientClosed && !fullReply.trim()) {
        fullReply = buildFallbackReply(userText, pageContext);
        res.write(`data: ${JSON.stringify({ token: fullReply })}\n\n`);
      }
    } else {
      fullReply = buildFallbackReply(userText, pageContext);
      const words = fullReply.split(/(\s+)/);
      for (const word of words) {
        if (clientClosed) break;
        res.write(`data: ${JSON.stringify({ token: word })}\n\n`);
        await new Promise((r) => setTimeout(r, 14));
      }
    }

    if (fullReply.trim()) {
      await appendMessages(safeSessionId, req.user, [
        { role: 'user', content: userText, pageContext },
        { role: 'assistant', content: fullReply, pageContext },
      ]);
    }

    if (!clientClosed) {
      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    }
  } catch (err) {
    console.error('Chatbot stream error:', err);
    if (!clientClosed) {
      const fallback = buildFallbackReply(userText, pageContext);
      res.write(`data: ${JSON.stringify({ token: fallback })}\n\n`);
      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    }
  } finally {
    if (keepaliveTimer) {
      clearInterval(keepaliveTimer);
      keepaliveTimer = null;
    }
  }
});

app.post('/api/chatbot/message', optionalAuth, async (req, res) => {
  const { sessionId = 'default', message, pageContext = '/' } = req.body || {};
  const userText = String(message || '').trim();
  const safeSessionId = String(sessionId || 'default').trim().slice(0, 120) || 'default';
  if (!userText) {
    return res.status(400).json({ error: 'Message is required' });
  }
  if (userText.length > 8000) {
    return res.status(400).json({ error: 'Message is too long (max 8000 characters)' });
  }
  const groq = getGroqClient();

  try {
    const historyResult = await getSessionMessages(safeSessionId, req.user);
    if (!historyResult.allowed) {
      return res.status(403).json({ error: 'Forbidden: Chat session belongs to another student.' });
    }

    let reply = '';
    if (groq) {
      const modelToUse = await resolveWorkingModel(groq);
      const completion = await groq.chat.completions.create({
        model: modelToUse,
        temperature: 0.6,
        max_tokens: 1024,
        messages: [
          { role: 'system', content: buildSystemPrompt(pageContext) },
          ...historyResult.messages.slice(-10).map((m) => ({ role: m.role, content: m.content })),
          { role: 'user', content: userText },
        ],
      });
      reply = completion.choices?.[0]?.message?.content || buildFallbackReply(userText, pageContext);
    } else {
      reply = buildFallbackReply(userText, pageContext);
    }

    await appendMessages(safeSessionId, req.user, [
      { role: 'user', content: userText, pageContext },
      { role: 'assistant', content: reply, pageContext },
    ]);

    return res.json({ reply, sessionId: safeSessionId });
  } catch (err) {
    if (err?.statusCode === 403) {
      return res.status(403).json({ error: err.message });
    }
    console.error('Chatbot message error:', err);
    return res.json({ reply: buildFallbackReply(userText, pageContext), sessionId: safeSessionId });
  }
});

if (require.main === module) {
  startServiceWithMongo({ app, port: PORT, serviceName: 'chatbot-service' });
}

module.exports = { app };
