// In-memory store with the same interface as the Supabase store.
// Used by the automated tests and to run the demo without a Supabase project.
import crypto from 'node:crypto';

const now = () => new Date().toISOString();
const clone = (v) => (v == null ? v : structuredClone(v));

export function createMemoryStore() {
  const apps = new Map();
  const docs = [];
  const selfies = [];
  const tasks = [];
  const audit = [];
  const staff = new Map();
  const tickets = new Map();
  const files = new Map();
  const policy = new Map();

  return {
    kind: 'memory',

    apps: {
      async create(app) {
        if (apps.has(app.id)) throw Object.assign(new Error('duplicate'), { code: 'duplicate' });
        const row = { status: 'DRAFT', decision: null, createdAt: now(), updatedAt: now(), submittedAt: null, ...app };
        apps.set(app.id, row);
        return clone(row);
      },
      async get(id) {
        return clone(apps.get(id) ?? null);
      },
      async update(id, patch) {
        const row = apps.get(id);
        if (!row) return null;
        Object.assign(row, patch, { updatedAt: now() });
        return clone(row);
      },
      async listSubmitted() {
        return [...apps.values()]
          .filter((a) => a.status !== 'DRAFT')
          .sort((a, b) => (b.submittedAt ?? b.createdAt).localeCompare(a.submittedAt ?? a.createdAt))
          .map(clone);
      },
    },

    docs: {
      async insert(doc) {
        const row = { id: crypto.randomUUID(), createdAt: now(), ...doc };
        docs.push(row);
        return clone(row);
      },
      async latestFor(applicationId) {
        const list = docs.filter((d) => d.applicationId === applicationId);
        return clone(list[list.length - 1] ?? null);
      },
      async latestForMany(ids) {
        const out = {};
        for (const d of docs) if (ids.includes(d.applicationId)) out[d.applicationId] = d;
        return clone(out);
      },
    },

    selfies: {
      async insert(s) {
        const row = { id: crypto.randomUUID(), createdAt: now(), ...s };
        selfies.push(row);
        return clone(row);
      },
      async latestFor(applicationId) {
        const list = selfies.filter((s) => s.applicationId === applicationId);
        return clone(list[list.length - 1] ?? null);
      },
      async latestForMany(ids) {
        const out = {};
        for (const s of selfies) if (ids.includes(s.applicationId)) out[s.applicationId] = s;
        return clone(out);
      },
    },

    tasks: {
      async open(applicationId, documentId) {
        for (const t of tasks) if (t.applicationId === applicationId && t.status === 'open') t.status = 'decided';
        const row = { id: crypto.randomUUID(), applicationId, documentId, status: 'open', createdAt: now(), decidedAt: null };
        tasks.push(row);
        return clone(row);
      },
      async close(applicationId) {
        for (const t of tasks) if (t.applicationId === applicationId && t.status === 'open') Object.assign(t, { status: 'decided', decidedAt: now() });
      },
      async reopen(applicationId) {
        const last = [...tasks].reverse().find((t) => t.applicationId === applicationId);
        if (last) Object.assign(last, { status: 'open', decidedAt: null });
      },
    },

    audit: {
      async add(entry) {
        audit.push({ id: audit.length + 1, at: now(), note: null, ...entry });
      },
      async forApps(ids) {
        const out = {};
        for (const e of audit) if (ids.includes(e.applicationId)) (out[e.applicationId] ??= []).push(clone(e));
        return out;
      },
    },

    staff: {
      async byUsername(username) {
        return clone(staff.get(username.toLowerCase()) ?? null);
      },
      async upsert(user) {
        const key = user.username.toLowerCase();
        const row = { id: crypto.randomUUID(), createdAt: now(), ...staff.get(key), ...user };
        staff.set(key, row);
        return clone(row);
      },
    },

    tickets: {
      async create(t) {
        tickets.set(t.id, { createdAt: now(), status: 'open', ...t });
        return clone(tickets.get(t.id));
      },
    },

    files: {
      async put(path, buffer, mime) {
        files.set(path, { buffer, mime });
      },
      // No file server in memory mode, so "signed URLs" are inline data URLs.
      async signedUrls(paths) {
        const out = {};
        for (const p of paths) {
          const f = files.get(p);
          if (f) out[p] = `data:${f.mime};base64,${f.buffer.toString('base64')}`;
        }
        return out;
      },
    },

    policy: {
      async upsert(chunks) {
        for (const c of chunks) policy.set(c.id, c);
      },
      async match() {
        return []; // no vector search in memory mode; keyword search is used instead
      },
      async hasEmbeddings() {
        return false;
      },
    },
  };
}
