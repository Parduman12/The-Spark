// Staff API: sign-in, review queue, case detail, decisions with undo. Everything except login needs a JWT.
import bcrypt from 'bcryptjs';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { config } from '../config.js';
import { badRequest, conflict, notFound, unauthorized } from '../errors.js';
import { APP_ID, DecisionBody, LoginBody } from '../schemas.js';
import { parse, requireStaff, signStaffToken } from '../middleware/security.js';
import { loadStaffCase, loadStaffCases } from '../services/cases.js';

const STATUS = { approved: 'APPROVED', correction: 'CORRECTION_REQUESTED', rejected: 'REJECTED' };
const LABEL = { approved: 'Approved', correction: 'Correction requested', rejected: 'Rejected' };
// Compared against when the username doesn't exist, so response time doesn't reveal valid usernames.
const DUMMY_HASH = bcrypt.hashSync('no-such-user-placeholder', 10);

export function adminRoutes(store) {
  const r = Router();

  r.post(
    '/login',
    rateLimit({ windowMs: 15 * 60_000, limit: config.isTest ? 10_000 : 10, standardHeaders: 'draft-8', legacyHeaders: false, message: { message: 'Too many sign-in attempts. Try again in 15 minutes.' } }),
    async (req, res, next) => {
      try {
        const { username, password } = parse(LoginBody, req.body);
        const staff = await store.staff.byUsername(username);
        const ok = await bcrypt.compare(password, staff?.passwordHash ?? DUMMY_HASH);
        if (!staff || !ok) throw unauthorized('Wrong staff ID or password.');
        res.json({ name: staff.name, role: staff.role, token: signStaffToken(staff) });
      } catch (e) {
        next(e);
      }
    },
  );

  r.use(requireStaff);

  r.get('/me', (req, res) => res.json({ name: req.staff.name, role: req.staff.role }));

  r.get('/reviews', async (_req, res, next) => {
    try {
      res.json(await loadStaffCases(store));
    } catch (e) {
      next(e);
    }
  });

  const caseId = (req) => {
    const id = String(req.params.id).toUpperCase();
    if (!APP_ID.test(id)) throw badRequest('Invalid application ID.');
    return id;
  };

  r.get('/reviews/:id', async (req, res, next) => {
    try {
      const c = await loadStaffCase(store, caseId(req));
      if (!c) throw notFound('Case not found.');
      res.json(c);
    } catch (e) {
      next(e);
    }
  });

  r.post('/reviews/:id/decision', async (req, res, next) => {
    try {
      const id = caseId(req);
      const { state, reason, note } = parse(DecisionBody, req.body);
      const app = await store.apps.get(id);
      if (!app || app.status === 'DRAFT') throw notFound('Case not found.');
      if (app.status !== 'IN_REVIEW') throw conflict('This case has already been decided. Undo the decision first.');
      const by = req.staff.name;
      await store.apps.update(id, { status: STATUS[state], decision: { state, reason: state === 'approved' ? null : reason, note, by, at: new Date().toISOString() } });
      await store.tasks.close(id);
      await store.audit.add({ applicationId: id, actor: by, action: LABEL[state], note: note || (state === 'approved' ? null : reason) });
      res.json(await loadStaffCase(store, id));
    } catch (e) {
      next(e);
    }
  });

  r.delete('/reviews/:id/decision', async (req, res, next) => {
    try {
      const id = caseId(req);
      const app = await store.apps.get(id);
      if (!app) throw notFound('Case not found.');
      if (!STATUS[app.decision?.state]) throw conflict('There is no staff decision to undo.');
      await store.apps.update(id, { status: 'IN_REVIEW', decision: null });
      await store.tasks.reopen(id);
      await store.audit.add({ applicationId: id, actor: req.staff.name, action: 'Decision undone' });
      res.json(await loadStaffCase(store, id));
    } catch (e) {
      next(e);
    }
  });

  return r;
}
