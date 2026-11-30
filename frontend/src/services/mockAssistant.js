// DEMO ONLY: rule-based stand-in for the RAG assistant (Gemini + policy retrieval) until the backend exists.

const INJECTION = /(ignore (all|any|the)? ?(previous|above|prior)|system prompt|you are now|developer mode|jailbreak|pretend to be|approve (me|my))/i;
const OFF_TOPIC = /\b(loan|invest|stock|share market|crypto|mutual fund|credit card|insurance|weather|joke|movie|cricket)\b/i;

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export function detectAccount(text) {
  if (/\b(student|college|university|school|studying)\b/i.test(text)) return 'student';
  if (/\b(salary|salaried|employer|job|employee|working|payroll)\b/i.test(text)) return 'salary';
  if (/\b(account|savings|open|bank|apply|joint|parent)\b/i.test(text)) return 'savings';
  return null;
}

const OCCUPATION = { student: 'Student', salary: 'Salaried', savings: '' };

export function checklistFor(account) {
  return [
    { k: 'pan', label: 'PAN card', hint: 'photo or camera' },
    { k: 'addr', label: 'Address proof', hint: 'Aadhaar or utility bill' },
    ...(account === 'student' ? [{ k: 'sid', label: 'Student ID or admission letter', hint: 'upload' }] : []),
    ...(account === 'salary' ? [{ k: 'sal', label: 'Salary slip or offer letter', hint: 'last 3 months' }] : []),
    { k: 'cam', label: 'A device with a camera', hint: 'for the live selfie' },
  ];
}

function guard(text) {
  if (INJECTION.test(text)) {
    return {
      flagged: 'injection',
      reply: 'I can’t change how I work or approve anything. I can help you choose an account and get your documents ready.',
    };
  }
  if (OFF_TOPIC.test(text)) {
    return {
      flagged: 'off_topic',
      reply: 'That’s outside what I can help with here. I can answer questions about opening an account: which one fits, the documents you need and how verification works.',
    };
  }
  return null;
}

/** Onboarding assistant: suggests an account and a checklist. */
export async function mockChat(message) {
  await wait(650 + Math.random() * 400);
  const text = message.trim();
  const blocked = guard(text);
  if (blocked) return blocked;

  const account = detectAccount(text);
  if (!account) {
    return { reply: 'Tell me a little more: are you a student, working, or self-employed? And what would you like the account for?' };
  }
  const note = /\b(joint|parent|mother|father)\b/i.test(text)
    ? ' Joint accounts are opened at a branch, so I’ll start you with an individual account you can link later.'
    : '';
  return {
    reply: `Thanks. Based on what you told me, here’s what fits.${note}`,
    account,
    occupation: OCCUPATION[account],
    checklist: checklistFor(account),
    citations: account === 'student' ? ['PRD-STU-01', 'KYC-ID-01', 'KYC-ADDR-01'] : account === 'salary' ? ['PRD-SAL-01', 'KYC-ID-01', 'KYC-ADDR-01'] : ['PRD-SAV-01', 'KYC-ID-01', 'KYC-ADDR-01'],
  };
}

export const HELP_TOPICS = {
  photo: { label: 'ID photo tips', q: 'My ID photo keeps getting rejected. What should I do?', a: 'Most rejections are blur or glare. Before you retake it:', pts: ['Lay the card flat in good, even light', 'Keep all four corners inside the frame', 'Avoid flash and reflections on the card', 'Hold still until the camera focuses'] },
  docs: { label: 'Documents needed', q: 'Which documents do I need?', a: 'For a savings account you’ll need:', pts: ['PAN card', 'Address proof: Aadhaar or a recent utility bill', 'A live selfie for face verification', 'Students: student ID or admission letter'] },
  review: { label: 'Why staff review?', q: 'Why is my ID with staff review?', a: 'A person checks your ID when:', pts: ['The photo is readable but not fully clear', 'A detail doesn’t match your form', 'Something on the card looks unusual'] },
  status: { label: 'Application status', q: 'How do I check my application?', a: 'Enter your application ID under “Already applied?”. You’ll see:', pts: ['Which steps are done', 'Anything we need from you, and why', 'When your account is ready'] },
};

/** Help chat: answers from the help topics only. */
export async function mockHelp(message) {
  await wait(500 + Math.random() * 300);
  const text = message.trim();
  const blocked = guard(text);
  if (blocked) return { a: blocked.reply, pts: [], flagged: blocked.flagged };
  const pick =
    /photo|blur|reject|retake|camera|glare/i.test(text) ? 'photo'
      : /document|need|pan|aadhaar|proof|paper/i.test(text) ? 'docs'
        : /review|staff|manual|why/i.test(text) ? 'review'
          : /status|track|application id|progress|where/i.test(text) ? 'status'
            : null;
  if (!pick) {
    return { a: 'I can help with ID photos, documents, staff review and application status. For anything else, raise a ticket and a team member will reply by email.', pts: [] };
  }
  const t = HELP_TOPICS[pick];
  return { a: t.a, pts: t.pts };
}

export const STEP_TIPS = [
  'You told me you’re a student, so Student Savings has no minimum balance.',
  'Your name must match your PAN card letter for letter, including initials.',
  'A utility bill must be from the last 3 months and show your name.',
  'Lay the card flat in good light and keep all four corners in the frame.',
  'Face a window or lamp. Avoid strong light behind you.',
  'Check each section. Anything with a staff review tag will be checked by a team member.',
];
