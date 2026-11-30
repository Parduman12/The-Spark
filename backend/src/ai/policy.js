// Policy knowledge base for RAG: loads /policy/*.md, splits into rule chunks, retrieves the best matches.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { aiEnabled, embed } from './gemini.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const POLICY_DIR = path.resolve(here, '../../../policy');

const STOP = new Set('a an the and or of to for in on at is are be i im i’m my me want would like need do does can with what which how get open account bank'.split(' '));
const tokens = (s) => s.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((t) => t.length > 2 && !STOP.has(t));

export function loadPolicyChunks(dir = POLICY_DIR) {
  const chunks = [];
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.md'))) {
    const md = fs.readFileSync(path.join(dir, file), 'utf8');
    for (const part of md.split(/^## /m).slice(1)) {
      const [heading, ...body] = part.split('\n');
      const m = heading.match(/^([A-Z]+-[A-Z]+-\d+)\s*·\s*(.+)$/);
      if (!m) continue;
      chunks.push({ id: m[1], title: m[2].trim(), content: body.join('\n').trim() });
    }
  }
  return chunks;
}

const CHUNKS = loadPolicyChunks();
const INDEX = CHUNKS.map((c) => ({ ...c, terms: new Set(tokens(`${c.title} ${c.title} ${c.content}`)) }));

export function keywordSearch(query, k = 4) {
  const q = tokens(query);
  return INDEX.map((c) => ({ c, score: q.reduce((s, t) => s + (c.terms.has(t) ? 1 : [...c.terms].some((x) => x.startsWith(t) || t.startsWith(x)) ? 0.5 : 0), 0) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, k)
    .map(({ c }) => ({ id: c.id, title: c.title, content: c.content }));
}

/** Vector search in Supabase (pgvector) when embeddings exist, otherwise keyword search. */
export async function retrieve(store, query, k = 4) {
  if (aiEnabled() && (await store.policy.hasEmbeddings())) {
    try {
      const vector = await embed(query);
      if (vector) {
        const hits = await store.policy.match(vector, k);
        if (hits.length) return hits.map(({ id, title, content }) => ({ id, title, content }));
      }
    } catch {
      // fall back to keyword search
    }
  }
  return keywordSearch(query, k);
}

export const allChunks = () => CHUNKS;
export const knownRuleIds = new Set(CHUNKS.map((c) => c.id));
