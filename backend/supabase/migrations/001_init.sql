-- Spark Bank onboarding: database schema for Supabase (Postgres).
-- Run once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.
-- All data in this project is synthetic.

create extension if not exists vector with schema extensions;

-- ---------- Applications ----------
create table if not exists public.applications (
  id            text primary key check (id ~ '^SPK-[0-9]{6}$'),
  token_hash    text not null,                      -- sha256 of the customer's draft token
  status        text not null default 'DRAFT'
                check (status in ('DRAFT','VERIFIED','IN_REVIEW','RETAKE_REQUIRED','APPROVED','CORRECTION_REQUESTED','REJECTED')),
  account       text check (account in ('savings','student','salary')),
  purpose       text,
  branch        text,
  applicant     jsonb,                              -- name, dob, gender, mobile, email, pan, occupation
  address       jsonb,
  selfie        jsonb,                              -- { taken, skipped }
  decision      jsonb,                              -- { state, reason, note, by, at }
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  submitted_at  timestamptz
);
create index if not exists applications_status_idx on public.applications (status);

-- ---------- ID documents (one row per uploaded photo) ----------
create table if not exists public.id_documents (
  id              uuid primary key default gen_random_uuid(),
  application_id  text not null references public.applications(id) on delete cascade,
  storage_path    text,                             -- null when the photo was unreadable (not stored)
  file_name       text,
  mime            text,
  score           int,                              -- image quality 0-100
  sharpness       int,
  parts           jsonb,                            -- sharpness, brightness, glare, resolution
  heatmap         jsonb,                            -- 8x8 blur grid, staff only
  route           text check (route in ('VERIFIED','REVIEW','RETAKE')),
  kind            text,
  reason          text,
  doc_type        int,
  fields_read     int[],
  checks          int[],
  suspicion       int,
  fields          jsonb,
  ai_summary      text,
  ai_model        text,
  simulated       boolean not null default false,
  hx              int,
  hy              int,
  created_at      timestamptz not null default now()
);
create index if not exists id_documents_app_idx on public.id_documents (application_id, created_at desc);

-- ---------- Review queue: a "query" for staff when the AI can't verify an ID ----------
create table if not exists public.review_tasks (
  id              uuid primary key default gen_random_uuid(),
  application_id  text not null references public.applications(id) on delete cascade,
  document_id     uuid references public.id_documents(id) on delete set null,
  status          text not null default 'open' check (status in ('open','decided')),
  created_at      timestamptz not null default now(),
  decided_at      timestamptz
);
create index if not exists review_tasks_status_idx on public.review_tasks (status);

-- ---------- Audit log ----------
create table if not exists public.audit_log (
  id              bigint generated always as identity primary key,
  application_id  text references public.applications(id) on delete cascade,
  actor           text not null,
  action          text not null,
  note            text,
  at              timestamptz not null default now()
);
create index if not exists audit_log_app_idx on public.audit_log (application_id, at);

-- ---------- Staff accounts (admin panel) ----------
create table if not exists public.staff_users (
  id             uuid primary key default gen_random_uuid(),
  username       text not null unique,
  name           text not null,
  role           text not null default 'ID reviewer',
  password_hash  text not null,                     -- bcrypt
  created_at     timestamptz not null default now()
);

-- ---------- Help tickets ----------
create table if not exists public.tickets (
  id               text primary key,
  topic            text not null,
  application_id   text,
  message          text not null,
  attachment_name  text,
  status           text not null default 'open',
  created_at       timestamptz not null default now()
);

-- ---------- Policy knowledge base for RAG ----------
create table if not exists public.policy_chunks (
  id         text primary key,                      -- rule id, e.g. KYC-ID-01
  title      text not null,
  content    text not null,
  embedding  extensions.vector(768)
);

create or replace function public.match_policy(query_embedding extensions.vector(768), match_count int default 4)
returns table (id text, title text, content text, similarity float)
language sql stable
set search_path = public, extensions
as $$
  select p.id, p.title, p.content, 1 - (p.embedding <=> query_embedding) as similarity
  from public.policy_chunks p
  where p.embedding is not null
  order by p.embedding <=> query_embedding
  limit match_count;
$$;

-- ---------- Security: no direct access from browsers ----------
-- RLS on with no policies = the anon/public key can read or write nothing.
-- Only the backend (service-role key, server side only) can access these tables.
alter table public.applications  enable row level security;
alter table public.id_documents  enable row level security;
alter table public.review_tasks  enable row level security;
alter table public.audit_log     enable row level security;
alter table public.staff_users   enable row level security;
alter table public.tickets       enable row level security;
alter table public.policy_chunks enable row level security;
revoke execute on function public.match_policy(extensions.vector, int) from public, anon, authenticated;

-- ---------- Private storage bucket for ID photos ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('id-documents', 'id-documents', false, 5242880, array['image/jpeg'])
on conflict (id) do nothing;
