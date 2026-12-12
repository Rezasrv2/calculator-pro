
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

export type AiKeySource = 'GEMINI_API_KEY2' | 'GEMINI_API_KEY' | 'none';

export interface ResolvedGeminiKey {
  apiKey: string | null;
  source: AiKeySource;
}

const PLACEHOLDER_KEYS = new Set([
  '',
  'MY_GEMINI_API_KEY',
  'YOUR_GEMINI_API_KEY',
  'REPLACE_ME',
]);

export function resolveGeminiApiKey(
  env: Record<string, string | undefined> = process.env
): ResolvedGeminiKey {
  const key2 = (env.GEMINI_API_KEY2 || '').trim();

  if (key2 && !PLACEHOLDER_KEYS.has(key2)) {
    return { apiKey: key2, source: 'GEMINI_API_KEY2' };
  }

  const key1 = (env.GEMINI_API_KEY || '').trim();

  if (key1 && !PLACEHOLDER_KEYS.has(key1)) {
    return { apiKey: key1, source: 'GEMINI_API_KEY' };
  }

  return { apiKey: null, source: 'none' };
}

export function getAiClientWithMeta(
  env: Record<string, string | undefined> = process.env
): { ai: GoogleGenAI | null; source: AiKeySource } {
  const resolved = resolveGeminiApiKey(env);

  if (!resolved.apiKey) {
    return { ai: null, source: 'none' };
  }

  return {
    ai: new GoogleGenAI({
      apiKey: resolved.apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    }),
    source: resolved.source,
  };
}

// Per-client / IP sliding-window rate limiter
const aiRateBuckets = new Map<string, number[]>();

export function checkAiRateLimit(
  identifier: string,
  nowMs = Date.now(),
  maxRequests = 25,
  windowMs = 60_000
): {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
} {
  const safeId = (identifier || 'anonymous').slice(0, 80);
  const cutoff = nowMs - windowMs;

  const recent = (aiRateBuckets.get(safeId) || []).filter(
    (ts) => ts > cutoff
  );

  if (recent.length >= maxRequests) {
    const oldest = recent[0];

    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + windowMs - nowMs) / 1000)
    );

    aiRateBuckets.set(safeId, recent);

    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
    };
  }

  recent.push(nowMs);
  aiRateBuckets.set(safeId, recent);

  if (aiRateBuckets.size > 5000) {
    for (const [key, list] of aiRateBuckets.entries()) {
      const fresh = list.filter((ts) => ts > cutoff);

      if (fresh.length === 0) {
        aiRateBuckets.delete(key);
      } else {
        aiRateBuckets.set(key, fresh);
      }
    }
  }

  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - recent.length),
    retryAfterSeconds: 0,
  };
}

export function resetAiRateLimitsForTests(): void {
  aiRateBuckets.clear();
}

export interface ClassifiedAiError {
  status: number;
  code:
    | 'NOT_CONFIGURED'
    | 'INVALID_KEY'
    | 'PERMISSION_DENIED'
    | 'QUOTA_EXCEEDED'
    | 'MODEL_NOT_FOUND'
    | 'TIMEOUT'
    | 'UPSTREAM_ERROR';
  message: string;
  retryable: boolean;
}

export function classifyAiError(err: unknown): ClassifiedAiError {
  const raw =
    err instanceof Error
      ? err.message
      : String(err || 'Unknown AI error');

  const lower = raw.toLowerCase();

  if (
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('invalid api key')
  ) {
    return {
      status: 401,
      code: 'INVALID_KEY',
      message: 'Gemini API key is invalid or rejected by Google AI.',
      retryable: false,
    };
  }

  if (
    lower.includes('permission_denied') ||
    lower.includes('403')
  ) {
    return {
      status: 403,
      code: 'PERMISSION_DENIED',
      message: 'Permission denied for Gemini API. Check API permissions.',
      retryable: false,
    };
  }

  if (
    lower.includes('resource_exhausted') ||
    lower.includes('quota') ||
    lower.includes('429') ||
    lower.includes('rate limit')
  ) {
    return {
      status: 429,
      code: 'QUOTA_EXCEEDED',
      message: 'Gemini API quota or request rate limit reached. Check your Google AI Studio quota and try again later.',
      retryable: false,
    };
  }

  if (
    lower.includes('not_found') ||
    lower.includes('404')
  ) {
    return {
      status: 404,
      code: 'MODEL_NOT_FOUND',
      message: 'Requested Gemini model is unavailable.',
      retryable: false,
    };
  }

  if (
    lower.includes('timeout') ||
    lower.includes('timed out') ||
    lower.includes('aborted') ||
    lower.includes('econnreset') ||
    lower.includes('fetch failed') ||
    lower.includes('enotfound') ||
    lower.includes('eai_again')
  ) {
    return {
      status: 504,
      code: 'TIMEOUT',
      message: 'Connection to Gemini timed out or network was interrupted.',
      retryable: true,
    };
  }

  return {
    status: 502,
    code: 'UPSTREAM_ERROR',
    message: 'Gemini service returned an unexpected error. Please try again.',
    retryable: false,
  };
}

export function isOriginAllowedForClientApi(
  origin: string | undefined,
  env: Record<string, string | undefined> = process.env
): boolean {
  if (!origin) return false;

  const normalized = origin.trim().replace(/\/+$/, '');

  const staticAllowed = new Set<string>([
    'capacitor://localhost',
    'ionic://localhost',
    'https://localhost',
    'http://localhost',
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'https://appassets.androidplatform.net',
  ]);

  const appUrl = (env.APP_URL || '').trim().replace(/\/+$/, '');

  if (appUrl && appUrl !== 'MY_APP_URL') {
    staticAllowed.add(appUrl);
  }

  const extra = (env.CORS_ALLOWED_ORIGINS || '').trim();

  if (extra) {
    for (const part of extra.split(',')) {
      const cleaned = part.trim().replace(/\/+$/, '');

      if (cleaned && cleaned !== '*') {
        staticAllowed.add(cleaned);
      }
    }
  }

  if (staticAllowed.has(normalized)) {
    return true;
  }

  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(normalized)) {
    return true;
  }

  return false;
}

export interface SolveMathRequest {
  prompt?: string;
  mode?: 'explain' | 'word-to-formula' | 'ocr' | 'verify-mistake';
  language?: string;
  depth?: 'concise' | 'detailed';
  imageBase64?: string | null;
  imageMimeType?: string;
  chatHistory?: Array<{ role: 'user' | 'model'; text: string }>;
}

const LANG_NAMES: Record<string, string> = {
  fa: 'Persian (Farsi)',
  en: 'English',
  ar: 'Arabic',
  de: 'German',
  fr: 'French',
  es: 'Spanish',
  tr: 'Turkish',
  ru: 'Russian',
  zh: 'Chinese',
  ja: 'Japanese',
  ko: 'Korean',
  hi: 'Hindi',
  pt: 'Portuguese',
  it: 'Italian',
};

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function solveMathWithGemini(
  ai: GoogleGenAI,
  input: SolveMathRequest
): Promise<Record<string, unknown>> {
  const mode = input.mode || 'explain';
  const depth = input.depth || 'detailed';

  const targetLang =
    LANG_NAMES[String(input.language || 'fa')] || 'English';

  const systemInstruction =
    `You are a rigorous, helpful mathematics, physics, calculus, algebra, and engineering tutor inside Advanced Calculator Pro. ` +
    `Respond strictly in ${targetLang} (keeping mathematical symbols, formulas, and equations in clean standard math/LaTeX notation). ` +
    `Mode: ${mode}. Explanation depth: ${depth === 'concise' ? 'concise key steps' : 'thorough step-by-step teaching with reasoning'}. ` +
    `Classify the problem concisely in 'problemType'. ` +
    `Extract or convert the core problem into a clean ASCII mathjs-compatible expression or equation in 'extractedFormula' (e.g., "x^2 - 5*x + 6 = 0", "(125 * 8) + 75", or "sin(pi/6)"). ` +
    `Provide clean KaTeX-valid LaTeX in 'latexFormula'. ` +
    `Teach step-by-step in 'steps', mention a useful alternative method in 'alternativeMethod' when applicable, and point out any calculation errors in 'mistakeCheck' if the user showed a solution attempt. Never invent numerical guarantees.`;

  const normalizedHistory = Array.isArray(input.chatHistory)
    ? input.chatHistory
        .filter(
          (item): item is { role: 'user' | 'model'; text: string } =>
            Boolean(item) &&
            (item.role === 'user' || item.role === 'model') &&
            typeof item.text === 'string' &&
            item.text.trim().length > 0
        )
        .slice(-10)
        .map((item) => ({
          role: item.role,
          parts: [{ text: item.text.slice(0, 2000) }],
        }))
    : [];

  const messageParts: Array<
    { text: string } | { inlineData: { mimeType: string; data: string } }
  > = [];

  if (input.imageBase64) {
    const allowedMimes = new Set([
      'image/png',
      'image/jpeg',
      'image/webp',
      'image/gif',
    ]);

    const mime = allowedMimes.has(String(input.imageMimeType || ''))
      ? String(input.imageMimeType)
      : 'image/png';

    messageParts.push({
      inlineData: {
        mimeType: mime,
        data: String(input.imageBase64).replace(
          /^data:[^;]+;base64,/,
          ''
        ),
      },
    });
  }

  messageParts.push({
    text: input.prompt?.trim()
      ? String(input.prompt).trim().slice(0, 4000)
      : 'Read the mathematical formula or equation in this image, transcribe it into mathjs syntax, and solve it step by step.',
  });

  // Retry only transient network failures, never quota or authentication errors.
  const retryDelays = [450, 1100];

  for (let attempt = 0; attempt <= retryDelays.length; attempt++) {
    try {
      const chat = ai.chats.create({
        model: 'gemini-4-hydrogen',
        history: normalizedHistory,
        config: {
          systemInstruction,
          thinkingConfig: {
            thinkingLevel:
              depth === 'concise'
                ? ThinkingLevel.LOW
                : ThinkingLevel.MEDIUM,
          },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              problemType: {
                type: Type.STRING,
                description: 'Short category label such as Quadratic Equation, Definite Integral, Physics Mechanics, etc.',
              },
              extractedFormula: {
                type: Type.STRING,
                description: 'Clean ASCII mathjs-compatible formula or equation extracted from text or image.',
              },
              latexFormula: {
                type: Type.STRING,
                description: 'Clean KaTeX-compatible LaTeX representation of the extracted formula.',
              },
              summary: {
                type: Type.STRING,
                description: 'Clear explanation of the mathematical concept or problem in simple language.',
              },
              steps: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Ordered step-by-step solution explanation.',
              },
              alternativeMethod: {
                type: Type.STRING,
                description: 'Brief note on another valid method to solve this problem.',
              },
              mistakeCheck: {
                type: Type.STRING,
                description: 'Diagnostic note if the user input contained a mistake, otherwise empty string.',
              },
              finalAnswer: {
                type: Type.STRING,
                description: 'Concise final answer.',
              },
            },
            required: [
              'problemType',
              'extractedFormula',
              'summary',
              'steps',
              'finalAnswer',
            ],
          },
        },
      });

      const response = await chat.sendMessage({
        message: messageParts,
      });

      const rawText = (response.text ?? '{}').trim();

      return JSON.parse(rawText) as Record<string, unknown>;
    } catch (err) {
      const classified = classifyAiError(err);

      if (!classified.retryable || attempt === retryDelays.length) {
        throw err;
      }

      await delay(retryDelays[attempt]);
    }
  }

  throw new Error('Gemini request failed after retry attempts.');
}
