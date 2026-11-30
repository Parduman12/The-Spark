// Seeds the configured data store: demo staff account, policy knowledge base (with embeddings when AI_MODE=gemini).
// Usage: npm run seed
import { config } from '../src/config.js';
import { createStore } from '../src/data/index.js';
import { ensureDemoAdmin } from '../src/services/seedAdmin.js';
import { allChunks } from '../src/ai/policy.js';
import { aiEnabled, embed } from '../src/ai/gemini.js';

const store = createStore();
console.log(`Seeding ${store.kind} store…`);

const admin = await ensureDemoAdmin(store);
if (admin) console.log(`Staff account ready: username "${admin.username}" (password is SEED_ADMIN_PASSWORD in backend/.env).`);

const chunks = allChunks();
let embedded = 0;
for (const c of chunks) {
  if (aiEnabled()) {
    try {
      c.embedding = await embed(`${c.title}\n${c.content}`);
      if (c.embedding) embedded++;
    } catch (e) {
      console.warn(`Embedding failed for ${c.id}: ${e.message}`);
    }
  }
}
await store.policy.upsert(chunks.map(({ id, title, content, embedding }) => ({ id, title, content, ...(embedding ? { embedding } : {}) })));
console.log(`Policy rules loaded: ${chunks.length} (${embedded} with embeddings${config.ai.mode === 'mock' ? '; set AI_MODE=gemini for vector search' : ''}).`);
