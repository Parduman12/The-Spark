import sharp from 'sharp';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createMemoryStore } from '../src/data/memoryStore.js';
import { ensureDemoAdmin } from '../src/services/seedAdmin.js';

/** A synthetic "ID card": light background with dark text-like strokes (no real document). */
export async function makeCard({ blur = 0 } = {}) {
  const W = 1000;
  const H = 630;
  const px = Buffer.alloc(W * H * 3, 225);
  let seed = 7;
  const rand = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  const rect = (x, y, w, h, v) => {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) px.fill(v, (j * W + i) * 3, (j * W + i) * 3 + 3);
  };
  rect(0, 0, W, 90, 30);
  rect(50, 140, 210, 260, 140);
  for (let line = 0; line < 4; line++) {
    let x = 300;
    while (x < 900) {
      const w = 3 + Math.floor(rand() * 18);
      rect(x, 170 + line * 80, w, 34, 20);
      x += w + 4 + Math.floor(rand() * 10);
    }
  }
  for (let i = 0; i < 40; i++) rect(300 + i * 12, 520, 2 + (i % 3), 70, 15);
  let img = sharp(px, { raw: { width: W, height: H, channels: 3 } });
  if (blur) img = img.blur(blur);
  return img.jpeg({ quality: 92 }).toBuffer();
}

export const FORM = { name: 'Aarav Sharma', dob: '2003-03-14', pan: 'ABCDE1234F' };

export const SUBMIT = {
  account: 'student',
  purpose: 'Savings and everyday spending',
  branch: 'New Delhi',
  personal: { ...FORM, gender: 'Male', mobile: '9876543210', email: 'aarav@example.com', occupation: 'Student' },
  address: { l1: 'Flat 12, Green Park', l2: '', city: 'New Delhi', state: 'Delhi', pin: '110016', sameAddress: true },
  selfie: { taken: false, skipped: true },
  confirmed: true,
};

export async function setup() {
  const store = createMemoryStore();
  await ensureDemoAdmin(store);
  const app = createApp(store);
  const api = request(app);
  return { store, app, api };
}

export async function startApplication(api) {
  const res = await api.post('/api/applications').expect(201);
  return res.body; // { id, token }
}

export function upload(api, { id, token }, buffer, { fileName = 'id.jpg', form = FORM } = {}) {
  return api.post(`/api/applications/${id}/documents`).set('X-Application-Token', token).field('form', JSON.stringify(form)).attach('image', buffer, { filename: fileName, contentType: 'image/jpeg' });
}

export async function staffToken(api) {
  const res = await api.post('/api/admin/login').send({ username: 'tester', password: 'test-password-123' }).expect(200);
  return res.body.token;
}

export function uploadSelfie(api, { id, token }, buffer, fileName = 'selfie.jpg') {
  return api.post(`/api/applications/${id}/selfie`).set('X-Application-Token', token).attach('image', buffer, { filename: fileName, contentType: 'image/jpeg' });
}
