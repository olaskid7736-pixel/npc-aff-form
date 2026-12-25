-- NPC Affidavit / Adult Attestation portal database setup
-- Run once in Supabase SQL Editor for project lpxkjcwppwmuwbcesitj.
-- This table stores customer-readable details and the internal official JSON separately.

create extension if not exists pgcrypto;

create table if not exists public.adult_attestation_submissions (
  id uuid primary key default gen_random_uuid(),
  applicant_name text not null,
  customer_copy jsonb not null default '{}'::jsonb,
  payload jsonb not null,
  warnings jsonb not null default '[]'::jsonb,
  consent_confirmed_at timestamptz,
  status text not null default 'pending_review'
    check (status in ('pending_review', 'approved', 'needs_correction')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists adult_attestation_created_at_idx
  on public.adult_attestation_submissions (created_at desc);

create or replace function public.set_adult_attestation_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists adult_attestation_updated_at on public.adult_attestation_submissions;
create trigger adult_attestation_updated_at
before update on public.adult_attestation_submissions
for each row execute function public.set_adult_attestation_updated_at();

alter table public.adult_attestation_submissions enable row level security;

-- Only the Edge Function (using its server-side service role) inserts submissions.
-- Only the configured admin can read records and update their status.
revoke all on public.adult_attestation_submissions from anon, authenticated;
grant select on public.adult_attestation_submissions to authenticated;
grant update (status) on public.adult_attestation_submissions to authenticated;

drop policy if exists "Only configured admin can read applications" on public.adult_attestation_submissions;
create policy "Only configured admin can read applications"
  on public.adult_attestation_submissions
  for select
  to authenticated
  using (lower(coalesce(auth.jwt() ->> 'email', '')) = 'olaskid7736@gmail.com');

drop policy if exists "Only configured admin can update application status" on public.adult_attestation_submissions;
create policy "Only configured admin can update application status"
  on public.adult_attestation_submissions
  for update
  to authenticated
  using (lower(coalesce(auth.jwt() ->> 'email', '')) = 'olaskid7736@gmail.com')
  with check (lower(coalesce(auth.jwt() ->> 'email', '')) = 'olaskid7736@gmail.com');
