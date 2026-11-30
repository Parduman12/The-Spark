// DEMO ONLY: simulates the AI document check (Gemini vision) until the backend exists.
// The image quality score is REAL (imageQuality.js). The AI reading is simulated.
// File-name hints for testing: "tamper" / "fake" → suspicious, "mismatch" → name variation.

import { QUALITY } from '../config.js';

const clamp = (v, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));

const toDisplayDate = (iso) => {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
};

export function simulateDocumentCheck({ quality, form, fileName = '' }) {
  const hint = fileName.toLowerCase();
  const score = quality.score;
  const readable = score >= QUALITY.readable;
  const suspiciousHint = /tamper|fake|edited/.test(hint);
  const nameVariant = hint.includes('mismatch');

  // Quick relevance check (same rule as the backend): not a PAN card → ask for a re-upload, nothing stored.
  if (readable && /notpan|wrongdoc/.test(hint)) {
    return {
      route: 'RETAKE',
      kind: 'not_pan',
      reason: 'Not a PAN card photo',
      title: 'This is not a PAN card photo · please re-upload',
      body: 'We can only accept a photo of the front of your PAN card. Please upload a clear photo of your PAN card.',
      score,
      sharpness: quality.parts.sharpness,
      docType: 0,
      fieldsRead: [0, 6],
      checks: [0, 5],
      suspicion: 5,
      fields: [],
      ai: 'Quick check: the image is not a PAN card. The customer was asked to upload a PAN card photo.',
      simulated: true,
    };
  }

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
    reason = 'Photo is slightly blurry';
  } else {
    // Accepted photos always go to staff for manual verification.
    route = 'REVIEW';
    kind = 'clear';
    reason = 'Ready for manual verification';
  }

  const ai = !readable
    ? 'Most of the card is blurred, so the name, date of birth and PAN number could not be read reliably.'
    : suspiciousHint
      ? 'Digits in the date of birth use a different font weight and spacing from the rest of the card, which can indicate editing. Recommend checking the original document.'
      : nameVariant
        ? `Image is clear. The ID shows “${idName}” where the form says “${name}”. This is a common name variation, not a sign of tampering.`
        : kind === 'clear'
          ? `Card looks like a PAN card (${docType}% confidence). All key fields were read and match the form. No signs of tampering found.`
          : `Card looks like a PAN card (${docType}% confidence). Blur lowers confidence; ${panRead === pan ? 'name, DOB and PAN number still match the form' : 'one PAN character could not be read'}.`;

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
    simulated: true,
  };
}

/** Stats rows shown to customers and staff. */
/** Staff score panel: image quality, document type and suspicion only. */
export function statRows(v) {
  const color = (x) => (x >= 80 ? '#0B7A50' : x >= 50 ? '#9A5800' : '#BF3328');
  const sus = v.suspicion;
  return [
    { label: 'Image quality', value: v.score, display: `${v.score}%`, color: color(v.score) },
    { label: 'Document type', value: v.docType, display: `${v.docType}%`, color: color(v.docType) },
    sus == null
      ? { label: 'Suspicion score', value: 0, display: 'n/a', color: '#808C9F' }
      : { label: 'Suspicion score', value: sus, display: sus >= 50 ? 'High' : 'Low', color: sus >= 50 ? '#BF3328' : '#0B7A50' },
  ];
}
