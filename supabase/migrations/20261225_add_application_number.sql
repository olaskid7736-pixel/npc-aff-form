-- Permanent sequential application numbers.
-- Existing rows are numbered oldest-first; the dashboard still displays newest-first.
begin;
lock table public.adult_attestation_submissions in access exclusive mode;

create sequence if not exists public.adult_attestation_application_number_seq;
alter table public.adult_attestation_submissions
  add column if not exists application_number bigint;

with numbered as (
  select id, row_number() over (order by created_at asc, id asc) as serial_no
  from public.adult_attestation_submissions
  where application_number is null
)
update public.adult_attestation_submissions a
set application_number = numbered.serial_no
from numbered
where a.id = numbered.id;

select setval(
  'public.adult_attestation_application_number_seq',
  coalesce((select max(application_number) from public.adult_attestation_submissions), 0) + 1,
  false
);

alter table public.adult_attestation_submissions
  alter column application_number
  set default nextval('public.adult_attestation_application_number_seq');
alter table public.adult_attestation_submissions
  alter column application_number set not null;

create unique index if not exists adult_attestation_application_number_uidx
  on public.adult_attestation_submissions (application_number);
grant usage, select on sequence public.adult_attestation_application_number_seq to service_role;
commit;
