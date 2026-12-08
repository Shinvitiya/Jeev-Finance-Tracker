import { eq } from 'drizzle-orm';
import { db, schema } from './index';
import { decryptSecret, encryptSecret } from './secrets';

/** A fast Flash model: the Shortcut waits for the reply, so speed matters more than depth. Override with GEMINI_MODEL. */
const MODELS = [process.env.GEMINI_MODEL ?? 'gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash-lite'];
const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta';

export class GeminiError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

/** The same schema in plain JSON Schema (lowercase types), which newer models accept in `responseJsonSchema`. */
function lowercaseTypes(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(lowercaseTypes);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, k === 'type' && typeof v === 'string' ? v.toLowerCase() : lowercaseTypes(v)]));
  }
  return value;
}

async function generate(model: string, apiKey: string, prompt: string, schemaField: Record<string, unknown>, timeoutMs: number): Promise<Response> {
  return fetch(`${ENDPOINT}/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0, responseMimeType: 'application/json', ...schemaField },
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });
}

/**
 * One structured-output call. The key goes in a header, never in the URL, so it doesn't end up in logs. If the model rejects
 * the schema in one format it is retried in the other, since models differ on which they accept.
 */
export async function askGemini(apiKey: string, prompt: string, schemaDefinition: object, timeoutMs = 8_000): Promise<unknown> {
  let response!: Response;
  // A busy or unavailable model (503, 429, 404) hands over to the next, so one overloaded model doesn't stop the feature.
  for (const model of MODELS) {
    try {
      response = await generate(model, apiKey, prompt, { responseSchema: schemaDefinition }, timeoutMs);
      if (response.status === 400) response = await generate(model, apiKey, prompt, { responseJsonSchema: lowercaseTypes(schemaDefinition) }, timeoutMs);
    } catch (error) {
      // A model that takes too long hands over to the next one; only the last one's failure is reported.
      if (model === MODELS[MODELS.length - 1]) throw error instanceof Error && error.name === 'TimeoutError' ? new GeminiError('Gemini took too long to answer', 504) : error;
      continue;
    }
    if (![503, 429, 404].includes(response.status)) break;
  }
  if (!response.ok) {
    // Google's own explanation (for example an unknown model or a disabled API). It never contains the key.
    const detail = await response.json().then((b: { error?: { message?: string } }) => b.error?.message ?? '').catch(() => '');
    throw new GeminiError(`${response.status}${detail ? `: ${detail.slice(0, 200)}` : ''}`, response.status);
  }
  const data = await response.json() as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new GeminiError('Gemini returned nothing', 502);
  return JSON.parse(text);
}

/** Checks a key by listing models, which doesn't depend on any one model being free. */
export async function checkGeminiKey(apiKey: string): Promise<{ ok: true } | { ok: false; detail: string }> {
  try {
    const response = await fetch(`${ENDPOINT}/models?pageSize=1`, { headers: { 'x-goog-api-key': apiKey }, signal: AbortSignal.timeout(15_000) });
    if (response.ok) return { ok: true };
    const detail = await response.json().then((b: { error?: { message?: string } }) => b.error?.message ?? '').catch(() => '');
    return { ok: false, detail: `${response.status}${detail ? `: ${detail.slice(0, 200)}` : ''}` };
  } catch (error) {
    return { ok: false, detail: error instanceof Error ? error.message : 'unknown error' };
  }
}

export async function saveGeminiKey(userId: string, apiKey: string): Promise<void> {
  const values = { gemini_key_enc: encryptSecret(apiKey), gemini_key_hint: apiKey.slice(-4), updated_at: new Date().toISOString() };
  await db.insert(schema.userSettings).values({ user_id: userId, ...values }).onConflictDoUpdate({ target: schema.userSettings.user_id, set: values });
}

export async function clearGeminiKey(userId: string): Promise<void> {
  await db.update(schema.userSettings).set({ gemini_key_enc: null, gemini_key_hint: null, updated_at: new Date().toISOString() })
    .where(eq(schema.userSettings.user_id, userId));
}

/** Whether a key is saved, and its last 4 characters. The key itself is never returned. */
export async function geminiStatus(userId: string): Promise<{ configured: boolean; hint: string | null }> {
  const [row] = await db.select({ enc: schema.userSettings.gemini_key_enc, hint: schema.userSettings.gemini_key_hint })
    .from(schema.userSettings).where(eq(schema.userSettings.user_id, userId)).limit(1);
  return { configured: !!row?.enc, hint: row?.hint ?? null };
}

/** The user's key for server-side use only. Null when none is saved or the secret changed. */
export async function geminiKeyFor(userId: string): Promise<string | null> {
  const [row] = await db.select({ enc: schema.userSettings.gemini_key_enc }).from(schema.userSettings)
    .where(eq(schema.userSettings.user_id, userId)).limit(1);
  return row?.enc ? decryptSecret(row.enc) : null;
}
