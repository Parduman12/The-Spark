// Supabase (Postgres + Storage + pgvector) implementation of the store.
// Uses the service-role key, so it must only ever run on the server.
import { createClient } from '@supabase/supabase-js';

const camel = (s) => s.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
const snake = (s) => s.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
const toCamel = (row) => (row ? Object.fromEntries(Object.entries(row).map(([k, v]) => [camel(k), v])) : null);
const toSnake = (obj) => Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined).map(([k, v]) => [snake(k), v]));

function check({ data, error }) {
  if (error) {
    const e = new Error(`Database error: ${error.message}`);
    e.code = error.code === '23505' ? 'duplicate' : error.code;
    throw e;
  }
  return data;
}

export function createSupabaseStore({ url, serviceKey, bucket }) {
  const sb = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const stamp = () => new Date().toISOString();

  return {
    kind: 'supabase',

    apps: {
      async create(app) {
        return toCamel(check(await sb.from('applications').insert(toSnake(app)).select().single()));
      },
      async get(id) {
        return toCamel(check(await sb.from('applications').select('*').eq('id', id).maybeSingle()));
      },
      async update(id, patch) {
        return toCamel(check(await sb.from('applications').update(toSnake({ ...patch, updatedAt: stamp() })).eq('id', id).select().maybeSingle()));
      },
      async listSubmitted() {
        const rows = check(
          await sb.from('applications').select('*').neq('status', 'DRAFT').order('submitted_at', { ascending: false, nullsFirst: false }).limit(500),
        );
        return rows.map(toCamel);
      },
    },

    docs: {
      async insert(doc) {
        return toCamel(check(await sb.from('id_documents').insert(toSnake(doc)).select().single()));
      },
      async latestFor(applicationId) {
        const rows = check(await sb.from('id_documents').select('*').eq('application_id', applicationId).order('created_at', { ascending: false }).limit(1));
        return toCamel(rows[0] ?? null);
      },
      async latestForMany(ids) {
        if (!ids.length) return {};
        const rows = check(await sb.from('id_documents').select('*').in('application_id', ids).order('created_at', { ascending: true }));
        const out = {};
        for (const r of rows) out[r.application_id] = toCamel(r);
        return out;
      },
    },

    selfies: {
      async insert(s) {
        return toCamel(check(await sb.from('selfies').insert(toSnake(s)).select().single()));
      },
      async latestFor(applicationId) {
        const rows = check(await sb.from('selfies').select('*').eq('application_id', applicationId).order('created_at', { ascending: false }).limit(1));
        return toCamel(rows[0] ?? null);
      },
      async latestForMany(ids) {
        if (!ids.length) return {};
        const rows = check(await sb.from('selfies').select('*').in('application_id', ids).order('created_at', { ascending: true }));
        const out = {};
        for (const r of rows) out[r.application_id] = toCamel(r);
        return out;
      },
    },

    tasks: {
      async open(applicationId, documentId) {
        check(await sb.from('review_tasks').update({ status: 'decided', decided_at: stamp() }).eq('application_id', applicationId).eq('status', 'open'));
        return toCamel(check(await sb.from('review_tasks').insert({ application_id: applicationId, document_id: documentId }).select().single()));
      },
      async close(applicationId) {
        check(await sb.from('review_tasks').update({ status: 'decided', decided_at: stamp() }).eq('application_id', applicationId).eq('status', 'open'));
      },
      async reopen(applicationId) {
        const rows = check(await sb.from('review_tasks').select('id').eq('application_id', applicationId).order('created_at', { ascending: false }).limit(1));
        if (rows[0]) check(await sb.from('review_tasks').update({ status: 'open', decided_at: null }).eq('id', rows[0].id));
      },
    },

    audit: {
      async add(entry) {
        check(await sb.from('audit_log').insert(toSnake(entry)));
      },
      async forApps(ids) {
        if (!ids.length) return {};
        const rows = check(await sb.from('audit_log').select('*').in('application_id', ids).order('at', { ascending: true }));
        const out = {};
        for (const r of rows) (out[r.application_id] ??= []).push(toCamel(r));
        return out;
      },
    },

    staff: {
      async byUsername(username) {
        return toCamel(check(await sb.from('staff_users').select('*').ilike('username', username).maybeSingle()));
      },
      async upsert(user) {
        return toCamel(check(await sb.from('staff_users').upsert(toSnake(user), { onConflict: 'username' }).select().single()));
      },
    },

    tickets: {
      async create(t) {
        return toCamel(check(await sb.from('tickets').insert(toSnake(t)).select().single()));
      },
    },

    files: {
      async put(path, buffer, mime) {
        check(await sb.storage.from(bucket).upload(path, buffer, { contentType: mime, upsert: false }));
      },
      /** Short-lived links (10 minutes) so staff can view private ID photos. */
      async signedUrls(paths) {
        if (!paths.length) return {};
        const data = check(await sb.storage.from(bucket).createSignedUrls(paths, 600));
        return Object.fromEntries(data.filter((d) => d.signedUrl).map((d) => [d.path, d.signedUrl]));
      },
    },

    policy: {
      async upsert(chunks) {
        check(await sb.from('policy_chunks').upsert(chunks.map(toSnake), { onConflict: 'id' }));
      },
      async match(embedding, count = 4) {
        return check(await sb.rpc('match_policy', { query_embedding: embedding, match_count: count })) ?? [];
      },
      async hasEmbeddings() {
        const { count, error } = await sb.from('policy_chunks').select('id', { count: 'exact', head: true }).not('embedding', 'is', null);
        return !error && count > 0;
      },
    },
  };
}
