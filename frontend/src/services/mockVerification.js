// DEMO ONLY: simulates the AI document check (Gemini vision) until the backend exists.
// The image quality score and heatmap are REAL (imageQuality.js). The AI reading is simulated.
// File-name hints for testing: "tamper" / "fake" → suspicious, "mismatch" → name variation.

import { QUALITY } from '../config.js';
import { blurriestRegion } from './imageQuality.js';

const clamp = (v, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));

const toDisplayDate = (iso) => {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
};

const REGION_TEXT = { 'top-left': 'upper-left', 'top-right': 'upper-right', 'bottom-left': 'lower-left', 'bottom-right': 'lower-right' };

function heatCentre(heatmap) {
  let best = { v: -1, r: 4, c: 4 };
  heatmap.forEach((row, r) => row.forEach((v, c) => v != null && v > best.v && (best = { v, r, c })));
  return { hx: Math.round(((best.c + 0.5) / 8) * 100), hy: Math.round(((best.r + 0.5) / 8) * 100) };
}

export function simulateDocumentCheck({ quality, form, fileName = '' }) {
  const hint = fileName.toLowerCase();
  const score = quality.score;
  const readable = score >= QUALITY.readable;
  const region = REGION_TEXT[blurriestRegion(quality.heatmap)];
  const suspiciousHint = /tamper|fake|edited/.test(hint);
  const nameVariant = hint.includes('mismatch');

  const docType = readable ? Math.round(clamp(62 + score / 2.7, 0, 98)) : 74;
  const suspicion = !readable ? null : suspiciousHint ? 71 : Math.round(clamp(4 + (100 - score) / 4, 0, 30));

  const name = form.name || '—';
  const initials = name.split(' ').map((p, i, a) => (i < a.length - 1 ? `${p[0]}.` : p)).join(' ');
  const idName = nameVariant ? initials.toUpperCase() : name.toUpperCase();
  const pan = form.pan || '—';
  const panRead = score < 55 && pan.length === 10 ? `${pan.slice(0, 4)}?${pan.slice(5)}` : pan;

  const fields = readable
    ? [
        { k: 'Name', id: idName, form: name, check: nameVariant ? 'Variation' : 'Match' },
        { k: 'Date of birth', id: toDisplayDate(form.dob), form: toDisplayDate(form.dob), check: suspiciousHint ? 'Unclear' : 'Match' },
        { k: 'PAN number', id: panRead, form: pan, check: panRead === pan ? 'Match' : 'Unclear' },
        score >= QUALITY.verified
          ? { k: 'Signature', id: 'Present', form: '—', check: 'OK' }
          : { k: 'Signature', id: 'Not readable', form: '—', check: 'Unclear' },
        ...(suspiciousHint ? [{ k: 'Card layout', id: 'Font mismatch in DOB', form: '—', check: 'Flag' }] : []),
      ]
    : [
        { k: 'Name', id: 'Not readable', form: name, check: 'Unclear' },
        { k: 'Date of birth', id: 'Not readable', form: toDisplayDate(form.dob), check: 'Unclear' },
        { k: 'PAN number', id: 'Not readable', form: pan, check: 'Unclear' },
      ];

  const fieldsRead = readable ? [score >= QUALITY.verified ? 6 : 5, 6] : [2, 6];
  const passes = [
    docType >= 60,
    fields[0].check === 'Match',
    fields[1].check === 'Match',
    fields[2].check === 'Match',
    readable && suspicion < 50,
  ].filter(Boolean).length;
  const checks = [readable ? passes : 1, 5];

  let route;
  let kind;
  let reason;
  if (!readable) {
    route = 'RETAKE';
    kind = 'blur';
    reason = 'Too blurry to read';
  } else if (suspicion >= 50) {
    route = 'REVIEW';
    kind = 'suspicious';
    reason = 'High suspicion: DOB font differs';
  } else if (nameVariant) {
    route = 'REVIEW';
    kind = 'mismatch';
    reason = `Name differs: “${initials}” on ID`;
  } else if (score < QUALITY.verified || panRead !== pan) {
    route = 'REVIEW';
    kind = 'blur';
    reason = `Blurry ${region} area`;
  } else {
    route = 'VERIFIED';
    kind = 'clear';
    reason = 'Verified automatically';
  }

  const ai = !readable
    ? 'Most of the card is blurred, so the name, date of birth and PAN number could not be read reliably.'
    : suspiciousHint
      ? 'Digits in the date of birth use a different font weight and spacing from the rest of the card, which can indicate editing. Recommend checking the original document.'
      : nameVariant
        ? `Image is clear. The ID shows “${idName}” where the form says “${name}”. This is a common name variation, not a sign of tampering.`
        : route === 'VERIFIED'
          ? `Card looks like a PAN card (${docType}% confidence). All key fields were read and match the form. No signs of tampering found.`
          : `Card looks like a PAN card (${docType}% confidence). Blur in the ${region} area lowers confidence; ${panRead === pan ? 'name, DOB and PAN number still match the form' : 'one PAN character could not be read'}.`;

  return {
    route,
    kind,
    reason,
    score,
    sharpness: quality.parts.sharpness,
    docType,
    fieldsRead,
    checks,
    suspicion,
    fields,
    ai,
    region,
    ...heatCentre(quality.heatmap),
    simulated: true,
  };
}

/** Stats rows shown to customers and staff. */
export function statRows(v, { forStaff = false } = {}) {
  const color = (x) => (x >= 80 ? '#0B7A50' : x >= 50 ? '#9A5800' : '#BF3328');
  const sus = v.suspicion;
  return [
    forStaff
      ? { label: 'Image quality', value: v.score, display: `${v.score}%`, color: color(v.score) }
      : { label: 'Image sharpness', value: v.sharpness, display: `${v.sharpness}%`, color: color(v.sharpness) },
    { label: forStaff ? 'Document type' : 'Document type match', value: v.docType, display: `${v.docType}%`, color: color(v.docType) },
    { label: forStaff ? 'Fields found' : 'Fields read', value: (v.fieldsRead[0] / v.fieldsRead[1]) * 100, display: `${v.fieldsRead[0]} / ${v.fieldsRead[1]}`, color: v.fieldsRead[0] / v.fieldsRead[1] >= 0.8 ? '#1A56C9' : '#BF3328' },
    { label: 'Checks passed', value: (v.checks[0] / v.checks[1]) * 100, display: `${v.checks[0]} / ${v.checks[1]}`, color: v.checks[0] / v.checks[1] >= 0.8 ? '#1A56C9' : '#BF3328' },
    sus == null
      ? { label: 'Suspicion score', value: 0, display: 'n/a', color: '#808C9F' }
      : { label: 'Suspicion score', value: sus, display: sus >= 50 ? 'High' : 'Low', color: sus >= 50 ? '#BF3328' : '#0B7A50' },
  ];
}
