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

async function http(path, { method = 'GET', body, token, appToken, form } = {}) {
  let res;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        ...(form ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(appToken ? { 'X-Application-Token': appToken } : {}),
      },
      body: form ?? (body ? JSON.stringify(body) : undefined),
    });
  } catch {
    throw new Error('Can’t reach the Spark Bank server. Check your connection and try again.');
  }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && token) {
    // Staff session expired: send them back to sign in.
    sessionStorage.removeItem('spark.staff');
    window.location.assign('/admin/login');
  }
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
  chat: (message, opts) => mockChat(message, opts),
  help: (message) => mockHelp(message),

  async ensureApplication(draft) {
    return { id: draft.id, token: draft.token ?? null };
  },

  async uploadSelfie({ fileName = '' }) {
    await wait(700);
    const accepted = !/noface/i.test(fileName);
    return accepted
      ? { accepted, title: 'Selfie received', body: 'A team member will compare it with your ID photo. You can continue.' }
      : { accepted, title: 'We couldn’t see your face clearly · please retake', body: 'Take a new selfie with just your face in the frame.' };
  },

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
  chat: (message, { history = [], context = null } = {}) => http('/assistant/chat', { method: 'POST', body: { message, history, context } }),
  help: (message) => http('/help/chat', { method: 'POST', body: { message } }),
  /** The server issues the application ID and a secret token that only this browser holds. */
  async ensureApplication(draft) {
    if (draft.token) return { id: draft.id, token: draft.token };
    return http('/applications', { method: 'POST' });
  },
  async verifyId({ image, fileName, form, id, token }) {
    const small = await downscale(image, 1400, 0.9);
    const blob = await (await fetch(small)).blob();
    const body = new FormData();
    body.append('image', blob, (fileName || 'id-photo').replace(/\.\w+$/, '') + '.jpg');
    body.append('form', JSON.stringify({ name: form.name, dob: form.dob, pan: form.pan }));
    const res = await http(`/applications/${id}/documents`, { method: 'POST', form: body, appToken: token });
    // The server returns only the route and a message; the photo preview stays in the browser.
    return { route: res.route, title: res.title, body: res.body, image: small, analysedAt: now() };
  },
  /** Upload the selfie; the server stores it privately for the staff face check. */
  async uploadSelfie({ image, fileName, id, token }) {
    const small = await downscale(image, 1000, 0.9);
    const blob = await (await fetch(small)).blob();
    const body = new FormData();
    body.append('image', blob, (fileName || 'selfie').replace(/\.\w+$/, '') + '.jpg');
    return http(`/applications/${id}/selfie`, { method: 'POST', form: body, appToken: token });
  },
  submitApplication: (draft) =>
    http(`/applications/${draft.id}/submit`, {
      method: 'POST',
      appToken: draft.token,
      body: {
        account: draft.account,
        purpose: draft.purpose,
        branch: draft.branch,
        personal: draft.personal,
        address: draft.address,
        selfie: { taken: Boolean(draft.selfie.taken), skipped: Boolean(draft.selfie.skipped) },
        confirmed: Boolean(draft.confirmed),
      },
    }),
  getApplication: (id) => http(`/applications/${encodeURIComponent(id)}`),
  raiseTicket: (t) => http('/tickets', { method: 'POST', body: { topic: t.topic, appId: t.appId, message: t.message, file: t.file } }),
  staffLogin: (username, password) => http('/admin/login', { method: 'POST', body: { username, password } }),
  listCases: () => http('/admin/reviews', { token: staffToken() }),
  decide: (id, state, payload) => http(`/admin/reviews/${id}/decision`, { method: 'POST', body: { state, ...payload }, token: staffToken() }),
  undo: (id) => http(`/admin/reviews/${id}/decision`, { method: 'DELETE', token: staffToken() }),
};

export const api = USE_MOCK ? mock : real;
