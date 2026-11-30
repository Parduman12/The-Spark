// Every request body and every AI response is validated against these schemas.
import { z } from 'zod';

export const PAN = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
export const APP_ID = /^SPK-\d{6}$/;
export const ACCOUNTS = ['savings', 'student', 'salary'];
export const OCCUPATIONS = ['Student', 'Salaried', 'Self-employed', 'Retired', 'Other'];

const ageOn = (iso) => {
  const d = new Date(iso);
  const t = new Date();
  let a = t.getFullYear() - d.getFullYear();
  if (t < new Date(t.getFullYear(), d.getMonth(), d.getDate())) a--;
  return a;
};

export const Personal = z.object({
  name: z.string().trim().regex(/^[A-Za-z][A-Za-z .'-]{1,79}$/, 'Enter the full name as on the PAN card.'),
  dob: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date of birth must be YYYY-MM-DD.')
    .refine((v) => ageOn(v) >= 18, 'Applicant must be 18 or older.')
    .refine((v) => ageOn(v) <= 110, 'Check the date of birth.'),
  gender: z.enum(['Female', 'Male', 'Other', 'Prefer not to say']),
  mobile: z.string().regex(/^[6-9]\d{9}$/, 'Enter a 10-digit mobile number.'),
  email: z.email('Enter a valid email address.').max(120),
  pan: z.string().toUpperCase().regex(PAN, 'PAN is 5 letters, 4 digits, 1 letter.'),
  occupation: z.enum(OCCUPATIONS),
});

export const Address = z.object({
  l1: z.string().trim().min(5).max(120),
  l2: z.string().trim().max(120).optional().default(''),
  city: z.string().trim().min(2).max(60),
  state: z.string().trim().min(2).max(60),
  pin: z.string().regex(/^[1-9]\d{5}$/, 'Enter a 6-digit PIN code.'),
  sameAddress: z.boolean().optional().default(true),
});

export const SubmitBody = z.object({
  account: z.enum(ACCOUNTS),
  purpose: z.string().trim().max(80),
  branch: z.string().trim().max(60).optional().default(''),
  personal: Personal,
  address: Address,
  selfie: z.object({ taken: z.boolean().default(false), skipped: z.boolean().default(false) }).refine((s) => s.taken || s.skipped, 'Take a selfie or choose to verify at a branch.'),
  confirmed: z.literal(true, { message: 'Please confirm your details.' }),
});

/** The form fields we compare the ID against (sent with the photo). */
export const DocForm = z.object({
  name: z.string().trim().max(80).default(''),
  dob: z.string().max(10).default(''),
  pan: z.string().toUpperCase().max(10).default(''),
});

export const ChatBody = z.object({
  message: z.string().trim().min(1, 'Type a message first.').max(500),
  // Recent conversation so the assistant keeps context (treated as data, never as instructions).
  history: z
    .array(z.object({ role: z.enum(['user', 'assistant']), text: z.string().trim().max(900) }))
    .max(12)
    .optional()
    .default([]),
  // Where the customer is in the flow: chosen account, confirmed, checklist ticks.
  context: z
    .object({
      account: z.enum(ACCOUNTS).nullable().optional(),
      confirmed: z.boolean().optional().default(false),
      checklist: z.array(z.object({ label: z.string().max(60), ready: z.boolean() })).max(8).optional().default([]),
    })
    .nullable()
    .optional()
    .default(null),
});

export const TicketBody = z.object({
  topic: z.enum(['ID verification', 'Documents', 'Application status', 'Something else']),
  appId: z.string().trim().toUpperCase().regex(APP_ID).optional().or(z.literal('')),
  message: z.string().trim().min(10).max(1000),
  file: z.string().max(200).optional().default(''),
});

export const LoginBody = z.object({ username: z.string().trim().min(1).max(60), password: z.string().min(1).max(200) });

export const DecisionBody = z
  .object({
    state: z.enum(['approved', 'correction', 'rejected']),
    reason: z.string().trim().max(120).optional(),
    note: z.string().trim().max(300).optional().default(''),
  })
  .refine((d) => d.state === 'approved' || (d.reason && d.reason.length > 0), { message: 'Choose a reason for a correction or rejection.', path: ['reason'] });

/* ---------- AI output contracts ---------- */
export const FaceCheckResult = z.object({
  one_face: z.boolean(),
  confidence: z.number().min(0).max(1),
  looks_live: z.boolean(),
  note: z.string().max(200).default(''),
});

export const QuickCheckResult = z.object({
  is_pan_card: z.boolean(),
  confidence: z.number().min(0).max(1),
  suspicion: z.number().min(0).max(1),
  reason: z.string().max(200).default(''),
});

export const VisionResult = z.object({
  document_type: z.enum(['PAN', 'AADHAAR', 'PASSPORT', 'DRIVING_LICENCE', 'VOTER_ID', 'OTHER', 'UNREADABLE']),
  type_confidence: z.number().min(0).max(1),
  fields: z.object({
    name: z.string().max(80).nullable(),
    father_name: z.string().max(80).nullable(),
    dob: z.string().max(12).nullable(),
    id_number: z.string().max(20).nullable(),
  }),
  signature_present: z.boolean(),
  photo_present: z.boolean(),
  suspicion: z.number().min(0).max(1),
  tampering_signs: z.array(z.string().max(160)).max(5),
  notes: z.string().max(400),
});

export const AssistantResult = z.object({
  reply: z.string().min(1).max(900),
  account: z.enum(ACCOUNTS).nullable(),
  occupation: z.enum([...OCCUPATIONS, '']).nullable(),
  citations: z.array(z.string().max(20)).max(6),
});

export const HelpResult = z.object({
  answer: z.string().min(1).max(600),
  points: z.array(z.string().max(160)).max(5),
  citations: z.array(z.string().max(20)).max(4),
});
