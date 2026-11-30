// Selfie pipeline: real image check → quick AI face check → store privately → staff compare with the ID photo.
// The AI only checks the selfie is usable; whether it matches the ID is always a staff decision.
import crypto from 'node:crypto';
import sharp from 'sharp';
import { inspect } from './imageQuality.js';
import { faceCheck } from '../ai/vision.js';
import { badRequest } from '../errors.js';
import { config } from '../config.js';

export const SELFIE_MESSAGE = {
  accepted: { title: 'Selfie received', body: 'A team member will compare it with your ID photo. You can continue.' },
  rejected: { title: 'We couldn’t see your face clearly · please retake', body: 'Take a new selfie with just your face in the frame, facing the light, without a mask or sunglasses.' },
};

export async function saveSelfie({ store, application, buffer, fileName, log = console }) {
  try {
    await inspect(buffer);
  } catch {
    throw badRequest('Please upload a JPG, PNG or WEBP photo.');
  }

  // Re-encode as a smaller JPEG: strips EXIF/GPS metadata and normalises orientation.
  const jpeg = await sharp(buffer).rotate().resize({ width: 1000, withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer();

  let accepted = true;
  let reason = 'Selfie received';
  let aiNote = null;
  let model = null;
  let simulated = false;
  try {
    const r = await faceCheck({ jpeg, fileName });
    model = r.model;
    simulated = r.simulated;
    aiNote = r.result.note || null;
    if (!r.result.one_face && r.result.confidence >= config.relevance.minPanConfidence) {
      accepted = false;
      reason = 'No single clear face';
    } else if (!r.result.looks_live) {
      reason = 'May be a photo of a photo or screen';
    }
  } catch (e) {
    // If the AI is unavailable, keep the selfie: staff will check it anyway.
    log.warn?.(`Face check failed for ${application.id}: ${e.message}`);
    reason = 'Automatic face check unavailable';
  }

  let storagePath = null;
  if (accepted) {
    storagePath = `${application.id}/selfie-${crypto.randomUUID()}.jpg`;
    await store.files.put(storagePath, jpeg, 'image/jpeg');
  }

  const row = await store.selfies.insert({ applicationId: application.id, storagePath, accepted, reason, aiNote, aiModel: model, simulated });
  await store.audit.add({
    applicationId: application.id,
    actor: 'System',
    action: accepted ? `Selfie stored for staff face check${reason === 'Selfie received' ? '' : `: ${reason}`}` : `Selfie rejected (${reason}): customer asked to retake`,
  });
  return row;
}
