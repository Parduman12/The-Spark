// Customer-facing API: assistant, help, applications, ID upload, status, tickets.
import crypto from 'node:crypto';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { chat, help } from '../ai/assistant.js';
import { conflict, badRequest, notFound } from '../errors.js';
import { APP_ID, ChatBody, DocForm, SubmitBody, TicketBody } from '../schemas.js';
import { hashToken, newDraftToken, parse, requireApplicationToken, uploadImage } from '../middleware/security.js';
import { verifyIdPhoto } from '../services/verification.js';
import { customerMessage } from '../services/rules.js';
import { SELFIE_MESSAGE, saveSelfie } from '../services/selfie.js';
import { toCustomerStatus } from '../services/cases.js';
import { config } from '../config.js';

const limiter = (max, windowMin = 1) =>
  rateLimit({ windowMs: windowMin * 60_000, limit: config.isTest ? 10_000 : max, standardHeaders: 'draft-8', legacyHeaders: false, message: { message: 'Too many requests. Please wait a moment and try again.' } });

const STATUS_ON_SUBMIT = { VERIFIED: 'VERIFIED', REVIEW: 'IN_REVIEW' };

export function publicRoutes(store) {
  const r = Router();
  const owns = requireApplicationToken(store);

  r.post('/assistant/chat', limiter(20), async (req, res, next) => {
    try {
      const { message, history, context } = parse(ChatBody, req.body);
      res.json(await chat(store, message, { history, context }));
    } catch (e) {
      next(e);
    }
  });

  r.post('/help/chat', limiter(20), async (req, res, next) => {
    try {
      const { message } = parse(ChatBody, req.body);
      res.json(await help(store, message));
    } catch (e) {
      next(e);
    }
  });

  /** Start an application: returns its ID and a secret token the browser keeps for this draft. */
  r.post('/applications', limiter(10), async (_req, res, next) => {
    try {
      const token = newDraftToken();
      for (let attempt = 0; attempt < 5; attempt++) {
        const id = `SPK-${crypto.randomInt(200000, 1000000)}`;
        try {
          await store.apps.create({ id, tokenHash: hashToken(token), status: 'DRAFT' });
          await store.audit.add({ applicationId: id, actor: 'Customer', action: 'Application started' });
          return res.status(201).json({ id, token });
        } catch (e) {
          if (e.code !== 'duplicate') throw e;
        }
      }
      throw conflict('Could not create an application ID. Please try again.');
    } catch (e) {
      next(e);
    }
  });

  /** Upload an ID photo: quality check → AI reading → rules. Customers only get a plain message back. */
  r.post('/applications/:id/documents', limiter(10), owns, uploadImage, async (req, res, next) => {
    try {
      if (!['DRAFT', 'CORRECTION_REQUESTED', 'RETAKE_REQUIRED'].includes(req.application.status)) throw conflict('This application has already been submitted.');
      if (!req.file) throw badRequest('Attach a photo of your ID.');
      let form;
      try {
        form = parse(DocForm, JSON.parse(req.body.form ?? '{}'));
      } catch (e) {
        throw e.status ? e : badRequest('Invalid form data.');
      }
      const doc = await verifyIdPhoto({ store, application: req.application, buffer: req.file.buffer, fileName: req.file.originalname, form });
      res.json(customerMessage(doc));
    } catch (e) {
      next(e);
    }
  });

  /** Upload the live selfie. It is stored privately so staff can compare it with the ID photo. */
  r.post('/applications/:id/selfie', limiter(10), owns, uploadImage, async (req, res, next) => {
    try {
      if (!['DRAFT', 'CORRECTION_REQUESTED', 'RETAKE_REQUIRED'].includes(req.application.status)) throw conflict('This application has already been submitted.');
      if (!req.file) throw badRequest('Attach your selfie.');
      const s = await saveSelfie({ store, application: req.application, buffer: req.file.buffer, fileName: req.file.originalname });
      res.json({ accepted: s.accepted, ...(s.accepted ? SELFIE_MESSAGE.accepted : SELFIE_MESSAGE.rejected) });
    } catch (e) {
      next(e);
    }
  });

  /** Submit the application. If the AI couldn't verify the ID, a review task (query) is created for staff. */
  r.post('/applications/:id/submit', limiter(10), owns, async (req, res, next) => {
    try {
      const app = req.application;
      if (!['DRAFT', 'CORRECTION_REQUESTED', 'RETAKE_REQUIRED'].includes(app.status)) throw conflict('This application has already been submitted.');
      const body = parse(SubmitBody, req.body);
      const doc = await store.docs.latestFor(app.id);
      if (!doc) throw badRequest('Upload a photo of your PAN card before submitting.');
      if (doc.route === 'RETAKE') {
        throw badRequest(doc.kind === 'blur' ? 'Your ID photo was too blurry to read. Please upload a clearer one.' : 'Your last upload was not a PAN card photo. Please upload a photo of your PAN card.');
      }

      if (body.selfie.taken) {
        const selfie = await store.selfies.latestFor(app.id);
        if (!selfie?.accepted) throw badRequest('Please take your selfie again, or choose to verify at a branch.');
      }

      const status = STATUS_ON_SUBMIT[doc.route];
      await store.apps.update(app.id, {
        status,
        account: body.account,
        purpose: body.purpose,
        branch: body.branch,
        applicant: body.personal,
        address: body.address,
        selfie: body.selfie,
        decision: null,
        submittedAt: new Date().toISOString(),
      });
      await store.audit.add({ applicationId: app.id, actor: 'Customer', action: app.status === 'DRAFT' ? 'Application submitted' : 'Application resubmitted' });
      if (status === 'IN_REVIEW') {
        await store.tasks.open(app.id, doc.id);
        await store.audit.add({ applicationId: app.id, actor: 'System', action: `Sent to staff review: ${doc.reason}` });
      }
      res.json({ id: app.id, status });
    } catch (e) {
      next(e);
    }
  });

  /** Public status lookup by application ID: status only, no personal data. */
  r.get('/applications/:id', limiter(30), async (req, res, next) => {
    try {
      const id = String(req.params.id).toUpperCase();
      if (!APP_ID.test(id)) throw badRequest('Application IDs look like SPK-204817.');
      const app = await store.apps.get(id);
      if (!app) throw notFound('We couldn’t find an application with that ID.');
      res.json(toCustomerStatus(app));
    } catch (e) {
      next(e);
    }
  });

  r.post('/tickets', limiter(5), async (req, res, next) => {
    try {
      const t = parse(TicketBody, req.body);
      const ticketId = `SPK-T-${crypto.randomInt(1000, 100000)}`;
      await store.tickets.create({ id: ticketId, topic: t.topic, applicationId: t.appId || null, message: t.message, attachmentName: t.file || null });
      res.status(201).json({ ticketId });
    } catch (e) {
      next(e);
    }
  });

  return r;
}
