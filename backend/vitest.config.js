import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Tests always use the in-memory store and mock AI: they never touch Supabase or Gemini.
    env: { NODE_ENV: 'test', DATA_STORE: 'memory', AI_MODE: 'mock', JWT_SECRET: 'test-secret', SEED_ADMIN_USERNAME: 'tester', SEED_ADMIN_PASSWORD: 'test-password-123', SEED_ADMIN_NAME: 'Test Reviewer' },
    testTimeout: 20000,
  },
});
