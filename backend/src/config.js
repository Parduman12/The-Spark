import 'dotenv/config';
import crypto from 'node:crypto';
import { z } from 'zod';

const Env = z.object({
  NODE_ENV: z.string().default('development'),
  PORT: z.coerce.number().int().default(5000),
  FRONTEND_ORIGIN: z.string().default('http://localhost:5173'),

  DATA_STORE: z.enum(['memory', 'supabase']).default('memory'),
  SUPABASE_URL: z.string().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
  SUPABASE_BUCKET: z.string().default('id-documents'),

  AI_MODE: z.enum(['mock', 'gemini']).default('mock'),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().default('gemini-3.5-flash-lite'),
  GEMINI_EMBED_MODEL: z.string().default('gemini-embedding-001'),
  // Hackathon test mode: accept clearly-marked synthetic "SAMPLE PAN CARD" images as PAN cards.
  ALLOW_SAMPLE_CARDS: z.enum(['true', 'false']).default('true'),

  JWT_SECRET: z.string().optional(),
  SEED_ADMIN_USERNAME: z.string().default('admin'),
  SEED_ADMIN_PASSWORD: z.string().optional(),
  SEED_ADMIN_NAME: z.string().default('Demo Reviewer'),
});

const parsed = Env.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.issues);
  process.exit(1);
}
const env = parsed.data;

const placeholder = (v) => !v || /your-|change-me|example/i.test(v);
const problems = [];
if (env.DATA_STORE === 'supabase') {
  if (placeholder(env.SUPABASE_URL)) problems.push('SUPABASE_URL is missing (Supabase dashboard → Project Settings → API).');
  if (placeholder(env.SUPABASE_SERVICE_ROLE_KEY)) problems.push('SUPABASE_SERVICE_ROLE_KEY is missing (server-side key, never put it in the frontend).');
}
if (env.AI_MODE === 'gemini' && placeholder(env.GEMINI_API_KEY)) problems.push('GEMINI_API_KEY is missing (Google AI Studio → Get API key).');
if (env.NODE_ENV === 'production' && placeholder(env.JWT_SECRET)) problems.push('JWT_SECRET must be set in production.');
if (problems.length) {
  console.error(`Configuration problems:\n- ${problems.join('\n- ')}`);
  process.exit(1);
}

let jwtSecret = env.JWT_SECRET;
if (placeholder(jwtSecret)) {
  jwtSecret = crypto.randomBytes(32).toString('hex');
  if (env.NODE_ENV !== 'test') console.warn('JWT_SECRET not set: using a random secret (staff sessions end when the server restarts).');
}

export const config = {
  env: env.NODE_ENV,
  isTest: env.NODE_ENV === 'test',
  port: env.PORT,
  frontendOrigin: env.FRONTEND_ORIGIN.split(',').map((s) => s.trim()),
  dataStore: env.DATA_STORE,
  supabase: { url: env.SUPABASE_URL, serviceKey: env.SUPABASE_SERVICE_ROLE_KEY, bucket: env.SUPABASE_BUCKET },
  ai: { mode: env.AI_MODE, apiKey: env.GEMINI_API_KEY, model: env.GEMINI_MODEL, embedModel: env.GEMINI_EMBED_MODEL },
  jwtSecret,
  seedAdmin: { username: env.SEED_ADMIN_USERNAME, password: env.SEED_ADMIN_PASSWORD, name: env.SEED_ADMIN_NAME },
  quality: { verified: 70, readable: 40 },
  // Relevance check: reject the photo straight away if it is not a PAN card or suspicion is above this.
  relevance: { rejectSuspicion: 0.8, minPanConfidence: 0.5 },
  allowSampleCards: env.ALLOW_SAMPLE_CARDS === 'true',
  maxUploadBytes: 5 * 1024 * 1024,
};
