// Thin wrapper around the Gemini API (free tier). Every call has a timeout and JSON output.
import { GoogleGenAI } from '@google/genai';
import { config } from '../config.js';

let client = null;
const getClient = () => (client ??= new GoogleGenAI({ apiKey: config.ai.apiKey }));

export const aiEnabled = () => config.ai.mode === 'gemini';

function withTimeout(promise, ms) {
  return Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error('AI request timed out')), ms))]);
}

/** Ask the model for a JSON answer. `parts` can include text and inline images. */
export async function generateJson({ system, parts, timeoutMs = 20000 }) {
  const res = await withTimeout(
    getClient().models.generateContent({
      model: config.ai.model,
      contents: [{ role: 'user', parts }],
      config: { systemInstruction: system, responseMimeType: 'application/json', temperature: 0 },
    }),
    timeoutMs,
  );
  const text = res.text ?? '';
  return JSON.parse(text);
}

export async function embed(text) {
  const res = await withTimeout(
    getClient().models.embedContent({ model: config.ai.embedModel, contents: text, config: { outputDimensionality: 768 } }),
    15000,
  );
  return res.embeddings?.[0]?.values ?? null;
}
