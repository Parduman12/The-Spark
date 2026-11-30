// DEMO ONLY: localStorage stand-in for MongoDB until the backend exists. All records are synthetic.

const KEY = 'spark.cases.v2';
const minsAgo = (m) => new Date(Date.now() - m * 60000).toISOString();

const F = (k, id, form, check) => ({ k, id, form, check });

function seedCase(c) {
  const createdAt = minsAgo(c.mins);
  return {
    id: c.id,
    seeded: true,
    createdAt,
    updatedAt: createdAt,
    account: c.account,
    purpose: 'Savings and everyday spending',
    branch: c.city,
    applicant: { name: c.name, dob: c.dob, gender: '', mobile: '9876500000', email: `${c.name.split(' ')[0].toLowerCase()}@example.com`, pan: c.pan, occupation: c.occupation },
    address: { l1: 'Flat 12, Green Park Apartments', l2: '', city: c.city, state: 'Delhi', pin: '110016', proofType: 'Aadhaar card' },
    doc: c.doc,
    verification: {
      route: c.route ?? 'REVIEW',
      kind: c.kind,
      reason: c.reason,
      quality: null,
      image: null,
      sharpness: c.q,
      score: c.q,
      docType: c.dt,
      fieldsRead: c.fr,
      checks: c.ck,
      suspicion: c.sus,
      ai: c.ai,
      fields: c.fields,
      hx: c.hx,
      hy: c.hy,
      simulated: true,
    },
    selfie: { taken: true, simulated: true },
    status: c.status ?? 'IN_REVIEW',
    decision: null,
    audit: [
      { at: createdAt, actor: 'Customer', action: 'Application submitted' },
      { at: createdAt, actor: 'System', action: c.route === 'VERIFIED' ? 'ID verified automatically' : `Sent to staff review: ${c.reason}` },
    ],
  };
}

const SEED = [
  seedCase({ id: 'SPK-204817', mins: 12, name: 'Aarav Sharma', dob: '2005-03-14', pan: 'ABCDE1234F', occupation: 'Student', account: 'student', city: 'New Delhi', doc: 'PAN card', reason: 'Blurry lower-right corner', kind: 'blur', q: 62, dt: 96, fr: [5, 6], ck: [4, 5], sus: 18, hx: 88, hy: 85,
    ai: 'Card is a PAN card (96% confidence). Blur in the lower-right affects the signature only; name, DOB and PAN number were read and match the form. No signs of tampering found.',
    fields: [F('Name', 'AARAV SHARMA', 'Aarav Sharma', 'Match'), F('Date of birth', '14/03/2005', '14/03/2005', 'Match'), F('PAN number', 'ABCDE1234F', 'ABCDE1234F', 'Match'), F('Signature', 'Not readable', '—', 'Unclear')] }),
  seedCase({ id: 'SPK-204803', mins: 25, name: 'Meera Iyer', dob: '1998-11-02', pan: 'FGHIJ5678K', occupation: 'Salaried', account: 'savings', city: 'Chennai', doc: 'PAN card', reason: 'Name differs: “M. Iyer” on ID', kind: 'mismatch', q: 88, dt: 98, fr: [6, 6], ck: [4, 5], sus: 12, hx: 50, hy: 50,
    ai: 'Image is clear. The ID shows an initial (“M. IYER”) where the form says “Meera Iyer”. This is a common name variation, not a sign of tampering.',
    fields: [F('Name', 'M. IYER', 'Meera Iyer', 'Variation'), F('Date of birth', '02/11/1998', '02/11/1998', 'Match'), F('PAN number', 'FGHIJ5678K', 'FGHIJ5678K', 'Match'), F('Father’s name', 'S. IYER', 'Suresh Iyer', 'Variation')] }),
  seedCase({ id: 'SPK-204799', mins: 41, name: 'Rohan Das', dob: '1996-07-21', pan: 'KLMNO9012P', occupation: 'Salaried', account: 'salary', city: 'Kolkata', doc: 'PAN card', reason: 'High suspicion: DOB font differs', kind: 'suspicious', q: 84, dt: 91, fr: [6, 6], ck: [3, 5], sus: 71, hx: 50, hy: 48,
    ai: 'Digits in the date of birth use a different font weight and spacing from the rest of the card, which can indicate editing. Recommend checking the original document.',
    fields: [F('Name', 'ROHAN DAS', 'Rohan Das', 'Match'), F('Date of birth', '21/07/1996', '21/07/1996', 'Unclear'), F('PAN number', 'KLMNO9012P', 'KLMNO9012P', 'Match'), F('Card layout', 'Font mismatch in DOB', '—', 'Flag')] }),
  seedCase({ id: 'SPK-204791', mins: 62, name: 'Fatima Khan', dob: '2001-09-09', pan: 'PQRSA4821L', occupation: 'Self-employed', account: 'savings', city: 'New Delhi', doc: 'Aadhaar card', reason: 'Low light, readable', kind: 'blur', q: 58, dt: 94, fr: [5, 6], ck: [4, 5], sus: 9, hx: 30, hy: 40,
    ai: 'Photo is dark but text is readable. Address and name match the form. Last digits of the Aadhaar number are faint; first 8 digits match.',
    fields: [F('Name', 'FATIMA KHAN', 'Fatima Khan', 'Match'), F('Date of birth', '09/09/2001', '09/09/2001', 'Match'), F('Aadhaar (last 4)', '4?21', '4821', 'Unclear'), F('Address', 'Lajpat Nagar, Delhi', 'Lajpat Nagar, Delhi', 'Match')] }),
  seedCase({ id: 'SPK-204786', mins: 125, name: 'Kabir Singh', dob: '2004-05-06', pan: 'QRSTU3456V', occupation: 'Student', account: 'student', city: 'Chandigarh', doc: 'PAN card', reason: 'DOB differs from form', kind: 'mismatch', q: 79, dt: 97, fr: [6, 6], ck: [4, 5], sus: 22, hx: 50, hy: 50,
    ai: 'Date of birth on the ID (05/06/2004) differs from the form (06/05/2004). Day and month look swapped on the form; likely a typing error.',
    fields: [F('Name', 'KABIR SINGH', 'Kabir Singh', 'Match'), F('Date of birth', '05/06/2004', '06/05/2004', 'Mismatch'), F('PAN number', 'QRSTU3456V', 'QRSTU3456V', 'Match'), F('Signature', 'Present', '—', 'OK')] }),
  seedCase({ id: 'SPK-204772', mins: 190, name: 'Ananya Rao', dob: '2000-01-30', pan: 'WXYZA7890A', occupation: 'Salaried', account: 'savings', city: 'Bengaluru', doc: 'PAN card', reason: 'Glare over PAN number', kind: 'blur', q: 66, dt: 95, fr: [5, 6], ck: [4, 5], sus: 15, hx: 60, hy: 35,
    ai: 'Light glare covers part of the PAN number. Visible characters match the form; one character is unreadable.',
    fields: [F('Name', 'ANANYA RAO', 'Ananya Rao', 'Match'), F('Date of birth', '30/01/2000', '30/01/2000', 'Match'), F('PAN number', 'WXYZ?7890A', 'WXYZA7890A', 'Unclear'), F('Signature', 'Present', '—', 'OK')] }),
  seedCase({ id: 'SPK-204760', mins: 240, route: 'VERIFIED', status: 'VERIFIED', name: 'Ishaan Verma', dob: '1999-12-01', pan: 'LMNOP2468Q', occupation: 'Salaried', account: 'salary', city: 'Pune', doc: 'PAN card', reason: 'Verified automatically', kind: 'clear', q: 93, dt: 98, fr: [6, 6], ck: [5, 5], sus: 4, hx: 50, hy: 50,
    ai: 'Clear PAN card. All fields read and match the form. No signs of tampering.',
    fields: [F('Name', 'ISHAAN VERMA', 'Ishaan Verma', 'Match'), F('Date of birth', '01/12/1999', '01/12/1999', 'Match'), F('PAN number', 'LMNOP2468Q', 'LMNOP2468Q', 'Match'), F('Signature', 'Present', '—', 'OK')] }),
];

export function readCases() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // fall through to seed
  }
  localStorage.setItem(KEY, JSON.stringify(SEED));
  return SEED;
}

export function writeCases(cases) {
  try {
    localStorage.setItem(KEY, JSON.stringify(cases));
  } catch {
    // Storage full: drop stored images from older cases and retry.
    const slim = cases.map((c, i) => (i > 3 && c.verification?.image ? { ...c, verification: { ...c.verification, image: null } } : c));
    localStorage.setItem(KEY, JSON.stringify(slim));
  }
}

export function upsertCase(record) {
  const cases = readCases();
  const i = cases.findIndex((c) => c.id === record.id);
  if (i >= 0) cases[i] = record;
  else cases.unshift(record);
  writeCases(cases);
  return record;
}

export const findCase = (id) => readCases().find((c) => c.id === id) ?? null;
