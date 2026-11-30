// Selfie pipeline: real image check → store privately → staff compare it with the ID photo.
// There is no AI check on the selfie: face verification is done entirely by staff in the admin panel.
import crypto from 'node:crypto';
import sharp from 'sharp';
import { inspect } from './imageQuality.js';
import { badRequest } from '../errors.js';

export const SELFIE_MESSAGE = {
  title: 'Selfie received',
  body: 'A team member will compare it with your ID photo. You can continue.',
};

export async function saveSelfie({ store, application, buffer }) {
  try {
    await inspect(buffer);
  } catch {
    throw badRequest('Please upload a JPG, PNG or WEBP photo.');
  }

  // Re-encode as a smaller JPEG: strips EXIF/GPS metadata and normalises orientation.
  const jpeg = await sharp(buffer).rotate().resize({ width: 1000, withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer();
  const storagePath = `${application.id}/selfie-${crypto.randomUUID()}.jpg`;
  await store.files.put(storagePath, jpeg, 'image/jpeg');

  const row = await store.selfies.insert({ applicationId: application.id, storagePath, accepted: true, reason: 'Waiting for staff face check', aiNote: null, aiModel: null, simulated: false });
  await store.audit.add({ applicationId: application.id, actor: 'System', action: 'Selfie stored for staff face check' });
  return row;
}
