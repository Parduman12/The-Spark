// Shapes stored records into the views the frontend expects.
// Staff get everything (ID photo, selfie, scores, AI summary). Customers get status only.

export function toStaffCase(app, doc, audit = [], imageUrl = null, selfie = null, selfieUrl = null) {
  return {
    id: app.id,
    createdAt: app.submittedAt ?? app.createdAt,
    updatedAt: app.updatedAt,
    account: app.account,
    purpose: app.purpose,
    branch: app.branch,
    applicant: app.applicant,
    address: app.address,
    doc: 'PAN card',
    // What the customer chose, plus the stored selfie (if any) for the staff face check.
    selfie: {
      taken: Boolean(app.selfie?.taken),
      skipped: Boolean(app.selfie?.skipped),
      image: selfie?.accepted ? selfieUrl : null,
      note: selfie ? [selfie.reason, selfie.aiNote].filter(Boolean).join(' · ') : null,
      simulated: Boolean(selfie?.simulated),
    },
    status: app.status,
    decision: app.decision,
    audit: audit.map(({ at, actor, action, note }) => ({ at, actor, action, note })),
    verification: doc
      ? {
          route: doc.route,
          kind: doc.kind,
          reason: doc.reason,
          quality: { score: doc.score, parts: doc.parts },
          image: imageUrl,
          score: doc.score,
          sharpness: doc.sharpness,
          docType: doc.docType,
          fieldsRead: doc.fieldsRead,
          checks: doc.checks,
          suspicion: doc.suspicion,
          ai: doc.aiSummary,
          fields: doc.fields,
          simulated: doc.simulated,
        }
      : null,
  };
}

/** Customer-safe status: no personal data, no scores, no internal reasons. */
export function toCustomerStatus(app) {
  const showDecision = ['CORRECTION_REQUESTED', 'REJECTED'].includes(app.status);
  return {
    id: app.id,
    account: app.account,
    status: app.status,
    createdAt: app.createdAt,
    selfie: { taken: Boolean(app.selfie?.taken), skipped: Boolean(app.selfie?.skipped) },
    decision: showDecision && app.decision ? { reason: app.decision.reason ?? null, note: app.decision.note ?? null } : null,
  };
}

export async function loadStaffCases(store) {
  const apps = await store.apps.listSubmitted();
  const ids = apps.map((a) => a.id);
  const [docs, selfies, audit] = await Promise.all([store.docs.latestForMany(ids), store.selfies.latestForMany(ids), store.audit.forApps(ids)]);
  const paths = [...Object.values(docs), ...Object.values(selfies)].map((d) => d.storagePath).filter(Boolean);
  const urls = await store.files.signedUrls(paths);
  return apps.map((a) => {
    const d = docs[a.id];
    const s = selfies[a.id];
    return toStaffCase(a, d, audit[a.id], d?.storagePath ? urls[d.storagePath] ?? null : null, s, s?.storagePath ? urls[s.storagePath] ?? null : null);
  });
}

export async function loadStaffCase(store, id) {
  const app = await store.apps.get(id);
  if (!app || app.status === 'DRAFT') return null;
  const [doc, selfie, audit] = await Promise.all([store.docs.latestFor(id), store.selfies.latestFor(id), store.audit.forApps([id])]);
  const paths = [doc?.storagePath, selfie?.storagePath].filter(Boolean);
  const urls = paths.length ? await store.files.signedUrls(paths) : {};
  return toStaffCase(app, doc, audit[id], doc?.storagePath ? urls[doc.storagePath] ?? null : null, selfie, selfie?.storagePath ? urls[selfie.storagePath] ?? null : null);
}
