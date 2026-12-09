/**
 * PLANORA AI — Backend Server
 * Express.js server that serves the single-page frontend and connects
 * chat requests to the Google Gemini API using @google/genai.
 */

const path = require('path');
const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const { GoogleGenAI, Type } = require('@google/genai');

// Load environment variables from backend/.env
dotenv.config({ path: path.join(__dirname, '.env') });

const app = express();
const PORT = Number(process.env.PORT) || 5000;
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

// Middleware
app.use(cors());
app.use(express.json({ limit: '1mb' }));

// Serve static frontend files from ../frontend
const frontendDir = path.join(__dirname, '..', 'frontend');
app.use(express.static(frontendDir));

/**
 * Checks whether a real GEMINI_API_KEY is present in backend/.env.
 */
function getConfiguredApiKey() {
  const key = (process.env.GEMINI_API_KEY || '').trim();
  if (!key || key === 'your_gemini_api_key_here') {
    return null;
  }
  return key;
}

/**
 * Structured JSON schema for Planora AI responses so the frontend
 * can render cyberpunk Project Idea cards, Roadmap timelines, and Tech cards.
 */
const planoraResponseSchema = {
  type: Type.OBJECT,
  properties: {
    reply: {
      type: Type.STRING,
      description:
        'A concise, helpful conversational response introducing the answer or directly answering follow-up questions.',
    },
    projectIdeas: {
      type: Type.ARRAY,
      description:
        'Include when the user asks for project ideas or project suggestions.',
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          description: { type: Type.STRING },
          problemStatement: { type: Type.STRING },
          objectives: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          mainFeatures: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          techStack: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          difficulty: {
            type: Type.STRING,
            description: 'Beginner, Intermediate, or Advanced',
          },
          estimatedTimeline: {
            type: Type.STRING,
            description: 'e.g. 2 Weeks, 4 Weeks, 1 Weekend',
          },
        },
        required: [
          'title',
          'description',
          'problemStatement',
          'objectives',
          'mainFeatures',
          'techStack',
          'difficulty',
          'estimatedTimeline',
        ],
      },
    },
    roadmap: {
      type: Type.OBJECT,
      description:
        'Include when the user asks for a project plan, execution plan, or development roadmap.',
      properties: {
        title: { type: Type.STRING },
        overview: { type: Type.STRING },
        estimatedTimeline: { type: Type.STRING },
        requiredTechnologies: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        phases: {
          type: Type.ARRAY,
          description: 'Week-by-week or phase-by-phase breakdown.',
          items: {
            type: Type.OBJECT,
            properties: {
              phaseLabel: {
                type: Type.STRING,
                description: 'e.g. PHASE 1 • WEEK 1',
              },
              focusArea: {
                type: Type.STRING,
                description: 'Short 1-2 word focus label like Foundation or AI Core',
              },
              title: { type: Type.STRING },
              tasks: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: ['phaseLabel', 'focusArea', 'title', 'tasks'],
          },
        },
        implementationDetails: {
          type: Type.OBJECT,
          properties: {
            frontend: { type: Type.STRING },
            backend: { type: Type.STRING },
            database: { type: Type.STRING },
            testingDeployment: { type: Type.STRING },
          },
        },
        learningResources: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
      },
      required: [
        'title',
        'overview',
        'estimatedTimeline',
        'requiredTechnologies',
        'phases',
        'implementationDetails',
        'learningResources',
      ],
    },
    techStack: {
      type: Type.ARRAY,
      description:
        'Include when recommending or comparing frontend, backend, database, or AI technologies.',
      items: {
        type: Type.OBJECT,
        properties: {
          layer: {
            type: Type.STRING,
            description: 'e.g. Frontend, Backend, Database, AI / ML, Deployment',
          },
          technology: { type: Type.STRING },
          reason: { type: Type.STRING },
        },
        required: ['layer', 'technology', 'reason'],
      },
    },
    detailBlocks: {
      type: Type.ARRAY,
      description:
        'Use for step-by-step explanations, time estimates, or structured follow-up breakdowns.',
      items: {
        type: Type.OBJECT,
        properties: {
          heading: { type: Type.STRING },
          content: { type: Type.STRING },
          bullets: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: ['heading'],
      },
    },
    followUpPrompts: {
      type: Type.ARRAY,
      description: '2 to 3 short, actionable follow-up prompts the user can click next.',
      items: { type: Type.STRING },
    },
  },
  required: ['reply'],
};

/**
 * Builds the system instruction for Planora AI based on user settings.
 */
function buildSystemInstruction(preferences = {}) {
  const beginnerMode = preferences.beginnerMode !== false;
  const sprintLength = preferences.sprintLength || '4 Weeks';

  return [
    'You are PLANORA AI ("Think. Plan. Build."), an expert software project architect, CSE mentor, and roadmap planner.',
    'Always return valid JSON matching the provided schema.',
    'Rules for filling the schema fields:',
    '- Always provide a clear, friendly "reply" string.',
    '- When the user asks for project ideas (e.g., CSE mini projects, AI projects, portfolio ideas), populate "projectIdeas" with complete, practical ideas including title, description, problemStatement, objectives, mainFeatures, techStack, difficulty, and estimatedTimeline.',
    `- When the user asks for a roadmap or project plan, populate "roadmap" using a ${sprintLength} timeline by default (unless the user specifies another duration), including overview, requiredTechnologies, week-by-week phases, implementationDetails (frontend, backend, database, testingDeployment), and learningResources.`,
    '- When recommending technologies or full-stack architectures, populate "techStack" cards.',
    '- When explaining implementation step by step, answering timeline questions, or handling follow-up questions, use "reply" and "detailBlocks" clearly.',
    '- Provide 2 to 3 short, relevant "followUpPrompts" so the user can continue planning effortlessly.',
    beginnerMode
      ? '- Keep explanations beginner-friendly, practical, and encouraging with clear setup guidance.'
      : '- Keep explanations concise and technically focused.',
  ].join('\n');
}

/**
 * Health check endpoint used by the frontend status badge.
 */
app.get('/api/health', (req, res) => {
  const apiKey = getConfiguredApiKey();
  res.json({
    status: 'ok',
    apiKeyConfigured: Boolean(apiKey),
    model: GEMINI_MODEL,
  });
});

const FALLBACK_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-3-flash-preview',
  'gemini-2.5-flash-lite',
];

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableError(error) {
  const status = Number(error?.status);
  const msg = String(error?.message || '').toLowerCase();
  return (
    status === 503 ||
    status === 429 ||
    status === 404 ||
    msg.includes('high demand') ||
    msg.includes('unavailable') ||
    msg.includes('overloaded') ||
    msg.includes('rate limit')
  );
}

function formatFriendlyGeminiError(error) {
  const raw = String(error?.message || '');
  try {
    const parsed = JSON.parse(raw);
    if (parsed?.error?.message) {
      return parsed.error.message;
    }
  } catch {
    // Raw message is plain text
  }
  return raw || 'Failed to generate response from Gemini API.';
}

async function generateWithFallback(ai, contents, config) {
  const candidateModels = [...new Set([GEMINI_MODEL, ...FALLBACK_MODELS])];
  let lastError;

  for (let i = 0; i < candidateModels.length; i++) {
    const modelName = candidateModels[i];
    try {
      const response = await ai.models.generateContent({
        model: modelName,
        contents,
        config,
      });
      return { response, modelUsed: modelName };
    } catch (err) {
      lastError = err;
      if (!isRetryableError(err) || i === candidateModels.length - 1) {
        throw err;
      }
      console.warn(`Model "${modelName}" unavailable (${err?.status || 'retryable'}), switching to fallback...`);
      await sleep(500);
    }
  }

  throw lastError;
}

/**
 * Main chat endpoint: validates input, preserves conversation history,
 * calls Google Gemini via @google/genai, and returns structured JSON.
 */
app.post('/api/chat', async (req, res) => {
  try {
    const { message, history = [], preferences = {} } = req.body || {};

    if (typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({
        error: 'Please enter a message before sending.',
      });
    }

    const trimmedMessage = message.trim();
    if (trimmedMessage.length > 15000) {
      return res.status(400).json({
        error: 'Message is too long. Please keep it under 15,000 characters.',
      });
    }

    const apiKey = getConfiguredApiKey();
    if (!apiKey) {
      return res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured yet. Add your Gemini API key to backend/.env and restart the backend server.',
      });
    }

    const ai = new GoogleGenAI({ apiKey });

    // Build multi-turn contents array for conversation memory
    const contents = [];
    if (Array.isArray(history)) {
      for (const turn of history.slice(-12)) {
        if (
          turn &&
          (turn.role === 'user' || turn.role === 'model') &&
          typeof turn.content === 'string' &&
          turn.content.trim()
        ) {
          contents.push({
            role: turn.role,
            parts: [{ text: turn.content.trim() }],
          });
        }
      }
    }

    contents.push({
      role: 'user',
      parts: [{ text: trimmedMessage }],
    });

    const { response, modelUsed } = await generateWithFallback(ai, contents, {
      systemInstruction: buildSystemInstruction(preferences),
      responseMimeType: 'application/json',
      responseSchema: planoraResponseSchema,
      temperature: 0.7,
    });

    const rawText = response.text || '';
    let parsedData;

    try {
      parsedData = JSON.parse(rawText);
    } catch {
      parsedData = {
        reply: rawText || 'I generated a response, but could not format it cleanly. Please try rephrasing.',
      };
    }

    return res.json({
      data: parsedData,
      model: modelUsed,
    });
  } catch (error) {
    console.error('Error in POST /api/chat:', error);

    const status = Number(error?.status) || 500;
    const friendlyMessage = formatFriendlyGeminiError(error);

    if (status === 401 || status === 403 || friendlyMessage.toLowerCase().includes('api key')) {
      return res.status(401).json({
        error: 'Invalid or unauthorized GEMINI_API_KEY. Please verify your key in backend/.env.',
      });
    }

    if (status === 429) {
      return res.status(429).json({
        error: 'Gemini API rate limit reached. Please wait a moment and click Retry.',
      });
    }

    if (status === 503) {
      return res.status(503).json({
        error: `${friendlyMessage} Please click Retry in a few seconds.`,
      });
    }

    return res.status(500).json({
      error: `Gemini API error: ${friendlyMessage}`,
    });
  }
});

// Fallback route to serve the single-page app
app.get('*', (req, res) => {
  res.sendFile(path.join(frontendDir, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`PLANORA AI server running at http://localhost:${PORT}`);
  if (!getConfiguredApiKey()) {
    console.warn('Warning: GEMINI_API_KEY is not set in backend/.env. Add your key to enable AI responses.');
  }
});
