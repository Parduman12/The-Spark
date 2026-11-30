-- Live selfie for face verification. Stored privately; staff compare it with the ID photo.
create table if not exists public.selfies (
  id              uuid primary key default gen_random_uuid(),
  application_id  text not null references public.applications(id) on delete cascade,
  storage_path    text,                              -- null when the photo was rejected (not stored)
  accepted        boolean not null,                  -- passed the quick face check
  reason          text,                              -- why it was rejected or flagged, for staff
  ai_note         text,
  ai_model        text,
  simulated       boolean not null default false,
  created_at      timestamptz not null default now()
);
create index if not exists selfies_app_idx on public.selfies (application_id, created_at desc);
alter table public.selfies enable row level security;
