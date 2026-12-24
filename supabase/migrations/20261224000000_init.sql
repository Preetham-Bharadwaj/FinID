-- FinID initial schema for Supabase (Postgres).
-- Passwords and emails live in Supabase Auth (auth.users), never in these tables.

create table public.accounts (
  id uuid primary key references auth.users (id) on delete cascade,
  role text not null check (role in ('worker', 'lender')),
  full_name text not null check (length(full_name) between 1 and 100),
  status text not null default 'active' check (status in ('active', 'disabled')),
  created_at timestamptz not null default now()
);

create table public.worker_profiles (
  account_id uuid primary key references public.accounts (id) on delete cascade,
  finid text not null unique check (finid ~ '^FIN-[2-9A-HJ-NP-Z]{4}$'),
  city text not null,
  work_type text not null,
  work_started_on date,
  refreshed_on date,
  updated_at timestamptz not null default now()
);

create table public.lender_profiles (
  account_id uuid primary key references public.accounts (id) on delete cascade,
  organisation_name text not null,
  -- Set by hand in Supabase. There is no institution check in the prototype.
  verified boolean not null default false
);

-- provenance: simulated = demo data, user_entered = typed by the worker,
-- integrated = from a real provider (none exists yet).

create table public.income_records (
  id uuid primary key default gen_random_uuid(),
  worker_id uuid not null references public.worker_profiles (account_id) on delete cascade,
  amount numeric(12, 2) not null check (amount > 0),
  received_on date not null,
  source text not null,
  provenance text not null check (provenance in ('simulated', 'user_entered', 'integrated')),
  created_at timestamptz not null default now()
);
create index income_records_worker_date on public.income_records (worker_id, received_on desc);

create table public.work_activity_records (
  id uuid primary key default gen_random_uuid(),
  worker_id uuid not null references public.worker_profiles (account_id) on delete cascade,
  work_date date not null,
  category text not null,
  rating numeric(2, 1) check (rating between 1 and 5),
  provenance text not null check (provenance in ('simulated', 'user_entered', 'integrated')),
  created_at timestamptz not null default now(),
  unique (worker_id, work_date)
);

create table public.payment_records (
  id uuid primary key default gen_random_uuid(),
  worker_id uuid not null references public.worker_profiles (account_id) on delete cascade,
  label text not null,
  amount numeric(12, 2) not null check (amount > 0),
  due_on date not null,
  paid_on date,
  -- 'missed' is only ever stored from a source record. It is never inferred.
  status text not null check (status in ('paid_on_time', 'paid_late', 'missed', 'pending')),
  provenance text not null check (provenance in ('simulated', 'user_entered', 'integrated')),
  created_at timestamptz not null default now(),
  check ((status in ('paid_on_time', 'paid_late')) = (paid_on is not null))
);
create index payment_records_worker_due on public.payment_records (worker_id, due_on desc);

create table public.score_history (
  id uuid primary key default gen_random_uuid(),
  worker_id uuid not null references public.worker_profiles (account_id) on delete cascade,
  score integer not null check (score between 300 and 900),
  rules_version text not null,
  factors jsonb not null,
  calculated_on date not null,
  created_at timestamptz not null default now(),
  unique (worker_id, calculated_on, rules_version)
);

create table public.consents (
  id uuid primary key default gen_random_uuid(),
  lender_id uuid not null references public.lender_profiles (account_id) on delete cascade,
  -- Null when the requested FinID does not exist. The lender sees an ordinary
  -- pending request either way, so requests cannot be used to discover FinIDs.
  worker_id uuid references public.worker_profiles (account_id) on delete cascade,
  finid text not null,
  status text not null default 'pending'
    check (status in ('pending', 'granted', 'declined', 'revoked', 'replaced')),
  requested_scopes text[] not null
    check (cardinality(requested_scopes) > 0
      and requested_scopes <@ array['income', 'score', 'work', 'payments']),
  granted_scopes text[] check (granted_scopes <@ requested_scopes),
  requested_at timestamptz not null default now(),
  decided_at timestamptz,
  -- For a pending request: when it lapses. For a grant: when access ends.
  expires_at timestamptz not null,
  revoked_at timestamptz,
  check (status <> 'granted' or (worker_id is not null and cardinality(granted_scopes) > 0))
);
create unique index consents_one_pending on public.consents (lender_id, finid) where status = 'pending';
create unique index consents_one_granted on public.consents (lender_id, finid) where status = 'granted';
create index consents_worker on public.consents (worker_id, requested_at desc);

create table public.evaluations (
  id uuid primary key default gen_random_uuid(),
  lender_id uuid not null references public.lender_profiles (account_id) on delete cascade,
  worker_id uuid not null references public.worker_profiles (account_id) on delete cascade,
  consent_id uuid not null references public.consents (id) on delete cascade,
  -- Only what the lender was allowed to see at that moment.
  summary jsonb not null,
  created_at timestamptz not null default now()
);
create index evaluations_lender on public.evaluations (lender_id, created_at desc);

create table public.alerts (
  id uuid primary key default gen_random_uuid(),
  worker_id uuid not null references public.worker_profiles (account_id) on delete cascade,
  type text not null check (type in ('low_activity', 'score_improved', 'payment_missed', 'access_request')),
  title text not null,
  message text not null,
  event_on date not null,
  related_id uuid,
  dedupe_key text not null,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  unique (worker_id, dedupe_key)
);
create index alerts_worker on public.alerts (worker_id, event_on desc, created_at desc);

-- Audit trail: who did what, to whose profile, under which permission.
create table public.access_events (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.accounts (id) on delete set null,
  worker_id uuid references public.worker_profiles (account_id) on delete cascade,
  consent_id uuid references public.consents (id) on delete set null,
  event text not null check (event in (
    'access_requested', 'access_granted', 'access_declined', 'access_revoked',
    'profile_viewed', 'evaluation_saved')),
  created_at timestamptz not null default now()
);
create index access_events_actor on public.access_events (actor_id, event, created_at desc);

-- Only the backend may touch these tables. RLS is on with no policies, and the
-- public Supabase API roles lose their grants, so the browser's anon key
-- cannot read or write anything here even if someone tries.
do $$
declare t text;
begin
  foreach t in array array[
    'accounts', 'worker_profiles', 'lender_profiles', 'income_records',
    'work_activity_records', 'payment_records', 'score_history', 'consents',
    'evaluations', 'alerts', 'access_events'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;
