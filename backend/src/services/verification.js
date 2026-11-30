// The ID verification pipeline:
// quality gate → quick PAN check (fast reject) → full AI reading → rules → store → staff review.
// Every photo that passes is stored and sent to staff for manual verification; nothing is auto-approved.
import crypto from 'node:crypto';
import { analyzeImage, inspect, toStorableJpeg } from './imageQuality.js';
import { decide } from './rules.js';
import { quickCheck, readDocument } from '../ai/vision.js';
import { badRequest } from '../errors.js';
import { config } from '../config.js';

const pct = (x) => Math.round(x * 100);

export async function verifyIdPhoto({ store, application, buffer, fileName, form, log = console }) {
  try {
    await inspect(buffer);
  } catch (e) {
    throw badRequest(e.message === 'too_small' ? 'The image is too small. Please upload a larger photo of your ID.' : 'Please upload a JPG, PNG or WEBP image.');
  }

  const quality = await analyzeImage(buffer);
  const readable = quality.score >= config.quality.readable;

  let jpeg = null;
  let vision = null;
  let aiFailed = false;
  let model = null;
  let simulated = false;
  let rejected = null; // set when the quick check says "not a PAN card" or suspicion is too high

  // Unreadable photos never reach the AI and are not stored (saves cost, keeps less personal data).
  if (readable) {
    jpeg = await toStorableJpeg(buffer);

    // Step 1: fast relevance check on a small copy. Irrelevant photos stop here.
    try {
      const q = await quickCheck({ jpeg, fileName });
      model = q.model;
      simulated = q.simulated;
      const notPan = !q.result.is_pan_card && q.result.confidence >= config.relevance.minPanConfidence;
      const tooSuspicious = q.result.suspicion > config.relevance.rejectSuspicion;
      if (notPan || tooSuspicious) {
        rejected = {
          route: 'RETAKE',
          kind: notPan ? 'not_pan' : 'rejected_suspicious',
          reason: notPan ? 'Not a PAN card photo' : `Rejected: suspicion ${pct(q.result.suspicion)}%`,
          docType: q.result.is_pan_card ? pct(q.result.confidence) : 0,
          suspicion: pct(q.result.suspicion),
          aiSummary: `Quick check: ${q.result.reason || (notPan ? 'not a PAN card' : 'image looks fake or edited')}. The customer was asked to upload a PAN card photo; the image was not stored.`,
        };
      }
    } catch (e) {
      // If the quick check fails, continue to the full reading (which has its own fallback to staff).
      log.warn?.(`Quick PAN check failed for ${application.id}: ${e.message}`);
    }

    // Step 2: full reading, only for photos that passed the quick check.
    if (!rejected) {
      try {
        const r = await readDocument({ jpeg, score: quality.score, form, fileName });
        vision = r.result;
        model = r.model;
        simulated = r.simulated;
      } catch (e) {
        aiFailed = true;
        log.warn?.(`AI document check failed for ${application.id}: ${e.message}`);
      }
    }
  }

  let result;
  if (rejected) {
    result = { ...rejected, score: quality.score, sharpness: quality.parts.sharpness, fieldsRead: [0, 6], checks: [0, 5], fields: [] };
  } else {
    result = decide({ quality, vision, form, aiFailed });
    // Accepted photos always go to staff for manual verification.
    if (result.route === 'VERIFIED') result = { ...result, route: 'REVIEW', reason: 'Ready for manual verification' };
  }

  // Store the photo only when it is accepted for staff review.
  let storagePath = null;
  if (jpeg && result.route === 'REVIEW') {
    storagePath = `${application.id}/${crypto.randomUUID()}.jpg`;
    await store.files.put(storagePath, jpeg, 'image/jpeg');
  }

  const doc = await store.docs.insert({
    applicationId: application.id,
    storagePath,
    fileName: (fileName || 'id-photo').slice(0, 120),
    mime: 'image/jpeg',
    score: quality.score,
    sharpness: result.sharpness,
    parts: quality.parts,
    route: result.route,
    kind: result.kind,
    reason: result.reason,
    docType: result.docType,
    fieldsRead: result.fieldsRead,
    checks: result.checks,
    suspicion: result.suspicion,
    fields: result.fields,
    aiSummary: result.aiSummary,
    aiModel: model,
    simulated,
  });

  const action =
    result.route === 'REVIEW'
      ? `ID photo accepted for staff verification: ${result.reason}`
      : result.kind === 'blur'
        ? 'ID photo unreadable: customer asked to re-upload'
        : `ID photo rejected (${result.reason}): customer asked to upload a PAN card`;
  await store.audit.add({ applicationId: application.id, actor: 'System', action });

  return doc;
}
