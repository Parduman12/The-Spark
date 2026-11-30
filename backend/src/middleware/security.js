import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import multer from 'multer';
import { config } from '../config.js';
import { HttpError, badRequest, forbidden, notFound, unauthorized } from '../errors.js';
import { APP_ID } from '../schemas.js';

/* ---------- Validation ---------- */
export const parse = (schema, data) => {
  const r = schema.safeParse(data);
  if (!r.success) {
    const details = r.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
    throw badRequest(details[0]?.message ?? 'Invalid request.', details);
  }
  return r.data;
};

/* ---------- Staff authentication (JWT) ---------- */
export const signStaffToken = (staff) =>
  jwt.sign({ sub: staff.id, name: staff.name, role: staff.role, username: staff.username }, config.jwtSecret, { expiresIn: '8h', issuer: 'spark-onboarding' });

export function requireStaff(req, _res, next) {
  const header = req.get('authorization') ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return next(unauthorized());
  try {
    req.staff = jwt.verify(token, config.jwtSecret, { issuer: 'spark-onboarding' });
    next();
  } catch {
    next(unauthorized('Your session has expired. Please sign in again.'));
  }
}

/* ---------- Customer draft tokens ---------- */
export const newDraftToken = () => crypto.randomBytes(24).toString('base64url');
export const hashToken = (t) => crypto.createHash('sha256').update(t).digest('hex');

/** Loads the application and checks the X-Application-Token header matches it. */
export function requireApplicationToken(store) {
  return async (req, _res, next) => {
    try {
      const id = String(req.params.id ?? '').toUpperCase();
      if (!APP_ID.test(id)) throw badRequest('Invalid application ID.');
      const app = await store.apps.get(id);
      if (!app) throw notFound('Application not found.');
      const token = req.get('x-application-token') ?? '';
      const a = Buffer.from(hashToken(token));
      const b = Buffer.from(app.tokenHash);
      if (!token || a.length !== b.length || !crypto.timingSafeEqual(a, b)) throw forbidden('This application belongs to another session.');
      req.application = app;
      next();
    } catch (e) {
      next(e);
    }
  };
}

/* ---------- Uploads ---------- */
export const uploadImage = multer({
  storage: multer.memoryStorage(), // never written to disk
  limits: { fileSize: config.maxUploadBytes, files: 1, fields: 5 },
  fileFilter: (_req, file, cb) => cb(['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype) ? null : badRequest('Please upload a JPG, PNG or WEBP image.'), true),
}).single('image');

/* ---------- Errors ---------- */
export function errorHandler(err, req, res, _next) {
  if (err instanceof multer.MulterError) {
    const msg = err.code === 'LIMIT_FILE_SIZE' ? `The file is larger than ${config.maxUploadBytes / 1024 / 1024} MB.` : 'Upload failed.';
    return res.status(400).json({ message: msg });
  }
  if (err?.type === 'entity.too.large') return res.status(413).json({ message: 'Request is too large.' });
  if (err?.type === 'entity.parse.failed') return res.status(400).json({ message: 'Invalid JSON.' });
  if (err instanceof HttpError) return res.status(err.status).json({ message: err.message, ...(err.details ? { details: err.details } : {}) });
  console.error(`[${req.method} ${req.path}]`, err);
  return res.status(500).json({ message: 'Something went wrong on our side. Please try again.' });
}
