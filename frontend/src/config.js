// Central settings. The bank is fictional (challenge rule).
export const BANK_NAME = 'Spark Bank';

export const USE_MOCK = (import.meta.env.VITE_USE_MOCK ?? 'true') !== 'false';
// '/api' is forwarded to the backend by the Vite dev server (see vite.config.js).
export const API_URL = import.meta.env.VITE_API_URL ?? '/api';

// Image quality score thresholds (0-100), calibrated on synthetic test cards.
export const QUALITY = { verified: 70, readable: 40 };
export const MAX_UPLOAD_MB = 5;

// Rates and minimum balances are placeholders in the design: fill them in here.
export const ACCOUNTS = [
  {
    id: 'savings',
    tag: 'Most popular',
    tone: 'action',
    name: 'Savings Account',
    short: 'Everyday banking',
    body: 'An everyday account with a debit card, UPI and online banking.',
    formBody: 'Everyday banking with a debit card and UPI.',
    rate: '[RATE]% p.a.',
    min: '₹[AMOUNT]',
    why: ['Works for most people with a PAN card', 'Debit card, UPI and online banking included'],
  },
  {
    id: 'student',
    tag: 'Ages 18–25',
    tone: 'positive',
    name: 'Student Savings',
    short: 'For students, 18–25',
    body: 'For students with a valid student ID or admission letter.',
    formBody: 'Ages 18–25 with a student ID. No minimum balance.',
    rate: '[RATE]% p.a.',
    min: 'None',
    why: ['You’re a student, so there’s no minimum balance', 'Needs a student ID or admission letter on top of your PAN'],
  },
  {
    id: 'salary',
    tag: 'For employees',
    tone: 'brass',
    name: 'Salary Account',
    short: 'Linked to payroll',
    body: 'Linked to your employer’s payroll, with zero balance while salary is credited.',
    formBody: 'Linked to your employer’s payroll.',
    rate: '[RATE]% p.a.',
    min: 'None',
    why: ['Your salary is paid straight into it', 'Zero balance while salary is credited'],
  },
];

export const accountName = (id) => ACCOUNTS.find((a) => a.id === id)?.name ?? 'Savings Account';

export const PAN_PATTERN = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
