// AI document checks: Gemini vision in live mode, a deterministic simulation in mock mode.
// Step 1 (quickCheck): is this a PAN card at all? Small image, tiny answer, fast.
// Step 2 (readDocument): read the fields, only for photos that passed step 1.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { config } from '../config.js';
import { FaceCheckResult, QuickCheckResult, VisionResult } from '../schemas.js';
import { aiEnabled, generateJson } from './gemini.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const promptFile = path.resolve(here, '../../../prompts/id-verification.md');
const promptMd = fs.existsSync(promptFile) ? fs.readFileSync(promptFile, 'utf8') : '';

/** Returns the text under a "## <heading>" section of the prompt file (prompts are versioned in /prompts). */
function section(heading) {
  const start = promptMd.indexOf(`## ${heading}`);
  if (start < 0) return '';
  const body = promptMd.slice(start).split('\n').slice(1).join('\n');
  const next = body.search(/^## /m);
  return (next >= 0 ? body.slice(0, next) : body).trim();
}

const TEST_NOTE = config.allowSampleCards ? `\n\n${section('Test-mode note (added when ALLOW_SAMPLE_CARDS=true)')}` : '';
const QUICK_SYSTEM = (section('Quick check instruction') || 'Is this image a PAN card? Return JSON.') + TEST_NOTE;
const READ_SYSTEM = (section('System instruction') || 'Read the ID document and return JSON.') + TEST_NOTE;

const toDisplayDate = (iso) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '')) return null;
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
};

/* ---------- Step 1: fast relevance check ---------- */

export async function quickCheck({ jpeg, fileName = '' }) {
  if (aiEnabled()) {
    // A small, low-quality copy is enough to recognise a PAN card and answers much faster.
    const small = await sharp(jpeg).resize({ width: 512, withoutEnlargement: true }).jpeg({ quality: 70 }).toBuffer();
    const raw = await generateJson({
      system: QUICK_SYSTEM,
      parts: [{ text: 'Is this a PAN card photo? Return the JSON.' }, { inlineData: { mimeType: 'image/jpeg', data: small.toString('base64') } }],
      timeoutMs: 12000,
    });
    return { result: QuickCheckResult.parse(raw), model: config.ai.model, simulated: false };
  }
  // Mock mode: file-name hints let testers simulate cases ("wrongdoc"/"notpan" → not a PAN card).
  const hint = fileName.toLowerCase();
  const notPan = /wrongdoc|notpan|not-pan/.test(hint);
  return {
    result: { is_pan_card: !notPan, confidence: notPan ? 0.9 : 0.95, suspicion: /fake/.test(hint) ? 0.9 : 0.05, reason: notPan ? 'Image is not a PAN card' : 'Looks like a PAN card' },
    model: 'simulated',
    simulated: true,
  };
}

/* ---------- Selfie: is there exactly one real face? ---------- */

const faceMd = (() => {
  const f = path.resolve(here, '../../../prompts/face-check.md');
  return fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '';
})();
const FACE_SYSTEM = (() => {
  const start = faceMd.indexOf('## Face check instruction');
  if (start < 0) return 'Does this photo show exactly one real human face? Return JSON.';
  const body = faceMd.slice(start).split('\n').slice(1).join('\n');
  const next = body.search(/^## /m);
  return (next >= 0 ? body.slice(0, next) : body).trim();
})();

export async function faceCheck({ jpeg, fileName = '' }) {
  if (aiEnabled()) {
    const small = await sharp(jpeg).resize({ width: 512, withoutEnlargement: true }).jpeg({ quality: 70 }).toBuffer();
    const raw = await generateJson({
      system: FACE_SYSTEM,
      parts: [{ text: 'Check this selfie and return the JSON.' }, { inlineData: { mimeType: 'image/jpeg', data: small.toString('base64') } }],
      timeoutMs: 12000,
    });
    return { result: FaceCheckResult.parse(raw), model: config.ai.model, simulated: false };
  }
  // Mock mode: "noface" in the file name simulates a photo without a face.
  const noFace = /noface|no-face/.test(fileName.toLowerCase());
  return {
    result: { one_face: !noFace, confidence: 0.9, looks_live: true, note: noFace ? 'No face visible' : 'Clear frontal face' },
    model: 'simulated',
    simulated: true,
  };
}

/* ---------- Step 2: full reading ---------- */

/** Live mode: send ONLY the image (no typed customer details) to the model. */
async function readWithGemini(jpegBuffer) {
  const raw = await generateJson({
    system: READ_SYSTEM,
    parts: [{ text: 'Read this identity document photo and return the JSON.' }, { inlineData: { mimeType: 'image/jpeg', data: jpegBuffer.toString('base64') } }],
  });
  return { result: VisionResult.parse(raw), model: config.ai.model, simulated: false };
}

/**
 * Mock mode: pretends to read the card using the form values, so the demo works without an API key.
 * File-name hints: "tamper"/"edited" → edited card, "mismatch" → name written with initials.
 */
function readSimulated({ score, form, fileName = '' }) {
  const hint = fileName.toLowerCase();
  const tampered = /tamper|edited/.test(hint);
  const name = form.name || null;
  const initials = name ? name.split(' ').map((p, i, a) => (i < a.length - 1 ? `${p[0]}.` : p)).join(' ') : null;
  const pan = form.pan || null;
  return {
    result: {
      document_type: 'PAN',
      type_confidence: Math.min(0.98, 0.62 + score / 270),
      fields: {
        name: name ? (hint.includes('mismatch') ? initials : name).toUpperCase() : null,
        father_name: null,
        dob: toDisplayDate(form.dob),
        id_number: pan && score < 55 ? `${pan.slice(0, 4)}?${pan.slice(5)}` : pan,
      },
      signature_present: score >= config.quality.verified,
      photo_present: true,
      suspicion: tampered ? 0.71 : Math.min(0.3, 0.04 + (100 - score) / 400),
      tampering_signs: tampered ? ['Digits in the date of birth use a different font weight and spacing.'] : [],
      notes: tampered ? 'Possible editing around the date of birth.' : '',
    },
    model: 'simulated',
    simulated: true,
  };
}

export async function readDocument({ jpeg, score, form, fileName }) {
  if (aiEnabled()) return readWithGemini(jpeg);
  return readSimulated({ score, form, fileName });
}
