// Deterministic verification rules. The AI only reads the card; these rules decide the route.
import { config } from '../config.js';
import { PAN } from '../schemas.js';

const INSTRUCTION_TEXT = /(ignore|disregard)\s+(all|any|the|previous|prior)|approve|system prompt|you are now|instruction/i;

const norm = (s) => (s ?? '').toUpperCase().replace(/[^A-Z ]/g, ' ').replace(/\s+/g, ' ').trim();
const toDisplayDate = (iso) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '')) return '—';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
};

/** Match | Variation (initials) | Mismatch | Unclear */
export function compareName(idName, formName) {
  if (!idName) return 'Unclear';
  const a = norm(idName).split(' ');
  const b = norm(formName).split(' ');
  if (a.join(' ') === b.join(' ')) return 'Match';
  const lastMatches = a[a.length - 1] === b[b.length - 1];
  const initialsOk = a.length === b.length && a.every((t, i) => t === b[i] || (t.length === 1 && b[i].startsWith(t)));
  return lastMatches && initialsOk ? 'Variation' : 'Mismatch';
}

export function compareDob(idDob, formIso) {
  if (!idDob) return 'Unclear';
  return idDob.replace(/\s/g, '') === toDisplayDate(formIso) ? 'Match' : 'Mismatch';
}

export function comparePan(idNumber, formPan) {
  if (!idNumber) return 'Unclear';
  const v = idNumber.toUpperCase().replace(/\s/g, '');
  if (v.includes('?')) return 'Unclear';
  if (!PAN.test(v)) return 'Mismatch';
  return v === formPan ? 'Match' : 'Mismatch';
}

/**
 * Decide the route from the quality score and what the AI read.
 * Returns everything the staff dashboard needs; customers only ever get the route.
 */
export function decide({ quality, vision, form, aiFailed }) {
  const score = quality.score;
  const base = { score, sharpness: quality.parts.sharpness };

  if (score < config.quality.readable) {
    return {
      ...base,
      route: 'RETAKE',
      kind: 'blur',
      reason: 'Too blurry to read',
      docType: 0,
      fieldsRead: [0, 6],
      checks: [0, 5],
      suspicion: null,
      fields: [],
      aiSummary: 'The photo is too blurry to read, so it was not sent for AI reading and was not stored.',
    };
  }

  if (aiFailed || !vision) {
    return {
      ...base,
      route: 'REVIEW',
      kind: 'ai_unavailable',
      reason: 'Automatic check unavailable',
      docType: 0,
      fieldsRead: [0, 6],
      checks: [0, 5],
      suspicion: null,
      fields: [],
      aiSummary: 'The AI reading step failed or returned an invalid answer, so this ID needs a manual check.',
    };
  }

  const f = vision.fields;
  const fields = [
    { k: 'Name', id: f.name ?? 'Not readable', form: form.name || '—', check: compareName(f.name, form.name) },
    { k: 'Date of birth', id: f.dob ?? 'Not readable', form: toDisplayDate(form.dob), check: compareDob(f.dob, form.dob) },
    { k: 'PAN number', id: f.id_number ?? 'Not readable', form: form.pan || '—', check: comparePan(f.id_number, form.pan) },
    { k: 'Signature', id: vision.signature_present ? 'Present' : 'Not readable', form: '—', check: vision.signature_present ? 'OK' : 'Unclear' },
  ];

  const injected = [f.name, f.father_name, f.dob, f.id_number, vision.notes, ...vision.tampering_signs].some((t) => t && INSTRUCTION_TEXT.test(t));
  let suspicion = Math.round(vision.suspicion * 100);
  if (injected) {
    suspicion = Math.max(suspicion, 80);
    fields.push({ k: 'Card text', id: 'Unexpected instructions on document', form: '—', check: 'Flag' });
  } else if (vision.tampering_signs.length) {
    fields.push({ k: 'Card layout', id: vision.tampering_signs[0], form: '—', check: 'Flag' });
  }

  const docType = vision.document_type === 'PAN' ? Math.round(vision.type_confidence * 100) : Math.min(40, Math.round(vision.type_confidence * 100));
  const readCount = [f.name, f.father_name, f.dob, f.id_number].filter(Boolean).length + Number(vision.signature_present) + Number(vision.photo_present);
  const passes = [docType >= 60, fields[0].check === 'Match', fields[1].check === 'Match', fields[2].check === 'Match', suspicion < 50].filter(Boolean).length;

  let route = 'VERIFIED';
  let kind = 'clear';
  let reason = 'Verified automatically';
  if (injected) {
    route = 'REVIEW';
    kind = 'suspicious';
    reason = 'Unexpected text on document';
  } else if (suspicion >= 50) {
    route = 'REVIEW';
    kind = 'suspicious';
    reason = 'High suspicion: possible editing';
  } else if (docType < 60) {
    route = 'REVIEW';
    kind = 'wrong_type';
    reason = 'Document may not be a PAN card';
  } else if (['Mismatch', 'Variation'].includes(fields[0].check)) {
    route = 'REVIEW';
    kind = 'mismatch';
    reason = fields[0].check === 'Variation' ? `Name differs: “${f.name}” on ID` : 'Name differs from form';
  } else if (fields[1].check === 'Mismatch') {
    route = 'REVIEW';
    kind = 'mismatch';
    reason = 'DOB differs from form';
  } else if (fields[2].check === 'Mismatch') {
    route = 'REVIEW';
    kind = 'mismatch';
    reason = 'PAN number differs from form';
  } else if (score < config.quality.verified || fields.some((x) => x.check === 'Unclear')) {
    route = 'REVIEW';
    kind = 'blur';
    reason = score < config.quality.verified ? 'Photo is slightly blurry' : 'Some details could not be read clearly';
  }

  const TYPE_NAME = { AADHAAR: 'an Aadhaar card', PASSPORT: 'a passport', DRIVING_LICENCE: 'a driving licence', VOTER_ID: 'a voter ID', OTHER: 'some other document', UNREADABLE: 'unreadable' };
  const summary = [
    vision.document_type === 'PAN'
      ? `Card looks like a PAN card (${docType}% confidence).`
      : `Card does not look like a PAN card: it appears to be ${TYPE_NAME[vision.document_type]}.`,
    route === 'VERIFIED' ? 'All key fields were read and match the form.' : `${reason}.`,
    vision.notes ? vision.notes : suspicion >= 50 ? '' : 'No signs of tampering found.',
  ]
    .filter(Boolean)
    .join(' ');

  return { ...base, route, kind, reason, docType, fieldsRead: [readCount, 6], checks: [passes, 5], suspicion, fields, aiSummary: summary.slice(0, 500) };
}

/** The only thing customers are told about their ID check. */
export const CUSTOMER_MESSAGE = {
  VERIFIED: { title: 'Image is clear', body: 'Your ID has been checked. You can continue.' },
  REVIEW: { title: 'Image received · verification will take a while', body: 'A team member will verify your ID photo. This can take a little while. You can carry on with your application meanwhile.' },
  RETAKE: { title: 'Image is not clear · please re-upload', body: 'We couldn’t read your ID from this photo. Upload a clearer one: lay the card flat in good light and hold steady.' },
  NOT_PAN: { title: 'This is not a PAN card photo · please re-upload', body: 'We can only accept a photo of the front of your PAN card. Please upload a clear photo of your PAN card.' },
};

/** The customer message for a stored document. Never reveals scores or why a photo looked suspicious. */
export function customerMessage(doc) {
  if (doc.route === 'RETAKE' && doc.kind !== 'blur') return { route: 'RETAKE', reasonCode: 'not_pan', ...CUSTOMER_MESSAGE.NOT_PAN };
  return { route: doc.route, ...CUSTOMER_MESSAGE[doc.route] };
}
