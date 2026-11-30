// Single entry point for every backend call.
// USE_MOCK=true runs in the browser (demo mode); false calls the Express API.

import { API_URL, USE_MOCK } from '../config.js';
import { mockChat, mockHelp } from './mockAssistant.js';
import { simulateDocumentCheck } from './mockVerification.js';
import { analyzeImage, downscale } from './imageQuality.js';
import { findCase, readCases, upsertCase } from './mockDb.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const now = () => new Date().toISOString();

export const newApplicationId = () => `SPK-${Math.floor(205000 + Math.random() * 790000)}`;

async function http(path, { method = 'GET', body, token, form } = {}) {
  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers: { ...(form ? {} : { 'Content-Type': 'application/json' }), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: form ?? (body ? JSON.stringify(body) : undefined),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message ?? `Request failed (${res.status})`);
  return data;
}

const staffToken = () => {
  try {
    return JSON.parse(sessionStorage.getItem('spark.staff'))?.token;
  } catch {
    return undefined;
  }
};

const STATUS_FROM_ROUTE = { VERIFIED: 'VERIFIED', REVIEW: 'IN_REVIEW', RETAKE: 'RETAKE_REQUIRED' };

/* ---------------- Demo mode ---------------- */
const mock = {
  chat: (message) => mockChat(message),
  help: (message) => mockHelp(message),

  async verifyId({ image, fileName, form }) {
    const small = await downscale(image);
    const quality = await analyzeImage(small);
    await wait(900);
    return { ...simulateDocumentCheck({ quality, form, fileName }), quality, image: small, analysedAt: now() };
  },

  async submitApplication(draft) {
    await wait(600);
    const v = draft.idCheck;
    const record = {
      id: draft.id,
      createdAt: now(),
      updatedAt: now(),
      account: draft.account,
      purpose: draft.purpose,
      branch: draft.branch,
      applicant: draft.personal,
      address: draft.address,
      doc: 'PAN card',
      verification: v,
      selfie: draft.selfie,
      status: STATUS_FROM_ROUTE[v?.route] ?? 'IN_REVIEW',
      decision: null,
      audit: [
        { at: now(), actor: 'Customer', action: 'Application submitted' },
        { at: now(), actor: 'System', action: v?.route === 'VERIFIED' ? 'ID verified automatically' : `Sent to staff review: ${v?.reason ?? 'ID not checked'}` },
      ],
    };
    upsertCase(record);
    return { id: record.id, status: record.status };
  },

  async getApplication(id) {
    await wait(300);
    const record = findCase(id);
    if (!record) throw new Error('We couldn’t find an application with that ID.');
    return record;
  },

  async raiseTicket() {
    await wait(500);
    return { ticketId: `SPK-T-${Math.floor(1000 + Math.random() * 9000)}` };
  },

  async staffLogin(username, password) {
    await wait(500);
    if (!username.trim() || !password) throw new Error('Enter your staff ID and password.');
    return { name: username.trim(), role: 'ID reviewer', token: 'demo-token' };
  },

  async listCases() {
    await wait(250);
    return readCases();
  },

  async decide(id, state, { reason, note, by }) {
    await wait(350);
    const c = findCase(id);
    if (!c) throw new Error('Case not found.');
    const status = { approved: 'APPROVED', correction: 'CORRECTION_REQUESTED', rejected: 'REJECTED' }[state];
    const label = { approved: 'Approved', correction: 'Correction requested', rejected: 'Rejected' }[state];
    return upsertCase({
      ...c,
      status,
      decision: { state, reason: state === 'approved' ? null : reason, note, by, at: now() },
      updatedAt: now(),
      audit: [...c.audit, { at: now(), actor: by, action: label, note: note || (state === 'approved' ? '' : reason) }],
    });
  },

  async undo(id, by) {
    await wait(250);
    const c = findCase(id);
    if (!c) throw new Error('Case not found.');
    return upsertCase({
      ...c,
      status: 'IN_REVIEW',
      decision: null,
      updatedAt: now(),
      audit: [...c.audit, { at: now(), actor: by, action: 'Decision undone' }],
    });
  },
};

/* ---------------- Real backend ---------------- */
const real = {
  chat: (message) => http('/assistant/chat', { method: 'POST', body: { message } }),
  help: (message) => http('/help/chat', { method: 'POST', body: { message } }),
  async verifyId({ image, fileName, form }) {
    const blob = await (await fetch(image)).blob();
    const body = new FormData();
    body.append('image', blob, fileName || 'id-photo.jpg');
    body.append('form', JSON.stringify(form));
    return http('/documents/verify', { method: 'POST', form: body });
  },
  submitApplication: (draft) => http('/applications', { method: 'POST', body: draft }),
  getApplication: (id) => http(`/applications/${encodeURIComponent(id)}`),
  raiseTicket: (ticket) => http('/tickets', { method: 'POST', body: ticket }),
  staffLogin: (username, password) => http('/admin/login', { method: 'POST', body: { username, password } }),
  listCases: () => http('/admin/reviews', { token: staffToken() }),
  decide: (id, state, payload) => http(`/admin/reviews/${id}/decision`, { method: 'POST', body: { state, ...payload }, token: staffToken() }),
  undo: (id) => http(`/admin/reviews/${id}/decision`, { method: 'DELETE', token: staffToken() }),
};

export const api = USE_MOCK ? mock : real;
