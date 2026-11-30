// DEMO ONLY (VITE_USE_MOCK=true): a browser-only stand-in for the database.
// It starts empty: there is no sample data. In live mode all data comes from Supabase via the API.

const KEY = 'spark.cases.v3';

export function readCases() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) ?? [];
  } catch {
    return [];
  }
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
