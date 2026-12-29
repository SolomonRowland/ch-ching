-- Ch-Ching database: tables, access rules and the few server functions the app calls.
-- Paste the whole file into Supabase > SQL Editor and press Run. Safe to run again.
--
-- One household holds everything. Each person signs in with their own account and is a member of the
-- household, so both of you read and write the same budget. Nobody outside the household can see any of it.

create extension if not exists pgcrypto;

-- ---------- people and households ----------
create table if not exists public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Our household',
  gross numeric not null default 0,           -- monthly gross income, for formulas that use it
  created_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.members (
  household_id uuid not null references public.households on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  name text not null default '',
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (household_id, user_id)
);

create table if not exists public.invites (
  code text primary key,
  household_id uuid not null references public.households on delete cascade,
  created_by uuid references auth.users on delete cascade,
  expires_at timestamptz not null default now() + interval '14 days',
  used_by uuid references auth.users on delete set null,
  used_at timestamptz
);

-- ---------- privacy policy agreement ----------
-- One row each time a person agrees to a version of the Privacy Policy. Rows are proof, so nobody can change them.
create table if not exists public.consents (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade,
  policy_version text not null,
  agreed_at timestamptz not null default now(),
  platform text not null default '',
  app_version text not null default ''
);

-- The policy version everyone must have agreed to. Raise it when privacy.html changes in a way that matters,
-- and everyone is asked to agree again the next time they open the app.
create or replace function public.current_policy_version() returns text
language sql immutable as $$ select '1.0'::text $$;

-- True when the signed-in person has agreed to the current policy.
create or replace function public.has_consented() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.consents where user_id = auth.uid() and policy_version = public.current_policy_version());
$$;

-- True when the signed-in person belongs to the household and has agreed to the current policy. Every rule below uses it,
-- so nothing in a household can be read or changed until the agreement is on record.
create or replace function public.is_member(hid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.has_consented() and exists (select 1 from public.members where household_id = hid and user_id = auth.uid());
$$;

-- ---------- the budget ----------
-- Ids are made on the phone (so entries can be added offline) and are unique within a household.
create table if not exists public.categories (
  household_id uuid not null references public.households on delete cascade,
  id text not null,
  name text not null,
  mode text not null default 'fixed' check (mode in ('fixed', 'formula', 'save')),
  amount numeric not null default 0,
  goal numeric not null default 0,
  saved numeric not null default 0,
  f jsonb not null default '[]',               -- formula tokens, see js/money.js
  roll boolean not null default false,         -- carry leftover to next month
  warn boolean not null default true,          -- notify at 80%
  sort int not null default 0,
  updated_at timestamptz not null default now(),
  primary key (household_id, id)
);

-- Saving up in a category (Christmas, birthdays): how often, the next date, and when `saved` was last set.
-- Added in 1.3.0. Safe to run again on a database made before then.
alter table public.categories add column if not exists every text not null default 'yearly';
alter table public.categories add column if not exists due date;
alter table public.categories add column if not exists saved_as_of date;

-- Where money sits: checking, savings, investments, cash in the safe. Balance = opening + its entries.
create table if not exists public.accounts (
  household_id uuid not null references public.households on delete cascade,
  id text not null,
  name text not null,
  institution text not null default '',
  kind text not null default 'checking' check (kind in ('checking', 'savings', 'investment', 'cash', 'credit', 'other')),
  opening numeric not null default 0,
  spend_default boolean not null default false,  -- expenses come from here unless you pick another
  deposit_default boolean not null default false,-- income goes here unless you pick another
  website text not null default '',
  phone text not null default '',
  email text not null default '',
  notes text not null default '',
  sort int not null default 0,
  updated_at timestamptz not null default now(),
  primary key (household_id, id)
);

create table if not exists public.entries (
  household_id uuid not null references public.households on delete cascade,
  id text not null,
  date date not null,
  name text not null default '',
  cat text,                                    -- category id, 'inc' income, 'xfer' a move between accounts, null = needs a category
  amt numeric not null,                        -- negative = expense, positive = income
  acct text,                                   -- account it came from or went to
  "to" text,                                   -- for a move: the account it went to
  fund text,                                   -- recurring id, when a save-up bill was paid from what was set aside
  who text not null default '',
  src text not null default 'manual' check (src in ('manual', 'matched', 'imported', 'review', 'recurring')),
  note text not null default '',
  created_by uuid references auth.users on delete set null,
  updated_at timestamptz not null default now(),
  primary key (household_id, id)
);
create index if not exists entries_date on public.entries (household_id, date);

create table if not exists public.recurring (
  household_id uuid not null references public.households on delete cascade,
  id text not null,
  name text not null,
  amt numeric not null,
  every text not null default 'monthly' check (every in ('weekly', 'biweekly', 'semimonthly', 'monthly', 'quarterly', 'semiannual', 'yearly')),
  day int not null default 1,
  start date,
  cat text,
  active boolean not null default true,
  acct text,                                   -- paid from / deposited into
  auto boolean not null default true,          -- logs itself on each date; false = you mark it paid
  post_from date,                              -- logs itself from this date on
  last_posted date,
  open_before int,                             -- pay window, in days around each due date
  remind_before int,
  fee_after int,
  save_up boolean not null default false,      -- set money aside each month for it
  set_aside numeric not null default 0,
  fund_saved numeric not null default 0,       -- set aside so far, as of fund_as_of
  fund_as_of date,
  updated_at timestamptz not null default now(),
  primary key (household_id, id)
);

-- Statement words that file into a category, such as "FUEL STOP" -> Gas & auto.
create table if not exists public.rules (
  household_id uuid not null references public.households on delete cascade,
  id text not null,
  match text not null,
  cat text not null,
  primary key (household_id, id)
);

-- "Can we afford it?" plans.
create table if not exists public.plans (
  household_id uuid not null references public.households on delete cascade,
  id text not null,
  name text not null,
  cost numeric not null,
  by date not null,
  saved numeric not null default 0,
  created_at timestamptz not null default now(),
  primary key (household_id, id)
);

-- The monthly statement check. One row per month; 'done' once the statement has been imported and matched.
create table if not exists public.reconciliations (
  household_id uuid not null references public.households on delete cascade,
  month text not null,                         -- 'YYYY-MM'
  status text not null default 'open' check (status in ('open', 'done')),
  file text not null default '',
  matched int not null default 0,
  added int not null default 0,
  done_by uuid references auth.users on delete set null,
  done_at timestamptz,
  primary key (household_id, month)
);

-- ---------- notifications ----------
create table if not exists public.push_subscriptions (
  endpoint text primary key,
  user_id uuid not null references auth.users on delete cascade,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.notify_prefs (
  user_id uuid primary key references auth.users on delete cascade,
  bills boolean not null default true,         -- bills due tomorrow
  over boolean not null default true,          -- a category reaches 80% or goes over
  reconcile boolean not null default true,     -- monthly statement check
  plans boolean not null default true,         -- a plan falls behind
  hour int not null default 8 check (hour between 0 and 23),
  tz text not null default 'America/Chicago'
);

-- The in-app inbox. Unread rows are the number on the app icon.
create table if not exists public.notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade,
  household_id uuid references public.households on delete cascade,
  kind text not null,
  title text not null,
  body text not null default '',
  key text not null,                           -- stops the same notice twice
  created_at timestamptz not null default now(),
  read_at timestamptz,
  unique (user_id, key)
);

-- ---------- access rules ----------
alter table public.households enable row level security;
alter table public.members enable row level security;
alter table public.invites enable row level security;
alter table public.accounts enable row level security;
alter table public.categories enable row level security;
alter table public.entries enable row level security;
alter table public.recurring enable row level security;
alter table public.rules enable row level security;
alter table public.plans enable row level security;
alter table public.reconciliations enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.notify_prefs enable row level security;
alter table public.notifications enable row level security;
alter table public.consents enable row level security;

drop policy if exists hh_read on public.households;
create policy hh_read on public.households for select using (public.is_member(id));
drop policy if exists hh_edit on public.households;
create policy hh_edit on public.households for update using (public.is_member(id)) with check (public.is_member(id));

drop policy if exists mem_read on public.members;
create policy mem_read on public.members for select using (public.is_member(household_id));
drop policy if exists mem_edit_self on public.members;
create policy mem_edit_self on public.members for update using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists inv_read on public.invites;
create policy inv_read on public.invites for select using (public.is_member(household_id));

do $$ declare t text; begin
  foreach t in array array['accounts', 'categories', 'entries', 'recurring', 'rules', 'plans', 'reconciliations'] loop
    execute format('drop policy if exists %I on public.%I', t || '_all', t);
    execute format('create policy %I on public.%I for all using (public.is_member(household_id)) with check (public.is_member(household_id))', t || '_all', t);
  end loop;
end $$;

drop policy if exists consents_read on public.consents;
create policy consents_read on public.consents for select using (user_id = auth.uid());
-- No insert, update or delete rules: agreements are written only by record_consent() below.

drop policy if exists push_own on public.push_subscriptions;
create policy push_own on public.push_subscriptions for all using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists prefs_own on public.notify_prefs;
create policy prefs_own on public.notify_prefs for all using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists notes_read on public.notifications;
create policy notes_read on public.notifications for select using (user_id = auth.uid());
drop policy if exists notes_mark on public.notifications;
create policy notes_mark on public.notifications for update using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists notes_clear on public.notifications;
create policy notes_clear on public.notifications for delete using (user_id = auth.uid());

-- ---------- server functions the app calls ----------
-- Makes a household with the signed-in person as its owner.
create or replace function public.create_household(hname text, pname text) returns uuid
language plpgsql security definer set search_path = public as $$
declare hid uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  if not public.has_consented() then raise exception 'Agree to the Privacy Policy first'; end if;
  insert into households (name, created_by) values (coalesce(nullif(trim(hname), ''), 'Our household'), auth.uid()) returning id into hid;
  insert into members (household_id, user_id, name, role) values (hid, auth.uid(), coalesce(pname, ''), 'owner');
  return hid;
end $$;

-- A one-time invite code for the household, good for 14 days.
create or replace function public.create_invite(hid uuid) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare c text;
begin
  if not public.is_member(hid) then raise exception 'Not your household'; end if;
  c := upper(substr(encode(gen_random_bytes(6), 'hex'), 1, 8));
  insert into invites (code, household_id, created_by) values (c, hid, auth.uid());
  return c;
end $$;

-- Joins the household behind an invite code.
create or replace function public.join_household(c text, pname text) returns uuid
language plpgsql security definer set search_path = public as $$
declare inv invites;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  if not public.has_consented() then raise exception 'Agree to the Privacy Policy first'; end if;
  select * into inv from invites where code = upper(trim(c)) for update;
  if inv.code is null then raise exception 'That invite code was not found'; end if;
  if inv.used_at is not null and inv.used_by <> auth.uid() then raise exception 'That invite was already used'; end if;
  if inv.expires_at < now() then raise exception 'That invite has expired. Ask for a new one.'; end if;
  insert into members (household_id, user_id, name) values (inv.household_id, auth.uid(), coalesce(pname, ''))
    on conflict (household_id, user_id) do nothing;
  update invites set used_by = auth.uid(), used_at = now() where code = inv.code;
  return inv.household_id;
end $$;

-- Records that the signed-in person agreed to the current Privacy Policy. The time comes from the server.
create or replace function public.record_consent(version text, platform text, app_version text) returns timestamptz
language plpgsql security definer set search_path = public as $$
declare t timestamptz;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  if version is distinct from public.current_policy_version() then raise exception 'Please reload: the Privacy Policy has changed'; end if;
  insert into consents (user_id, policy_version, platform, app_version)
    values (auth.uid(), version, left(coalesce(platform, ''), 80), left(coalesce(app_version, ''), 20)) returning agreed_at into t;
  return t;
end $$;

-- What the app needs to know about the signed-in person's agreement.
create or replace function public.my_consent() returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'current', public.current_policy_version(),
    'agreed', (select json_build_object('version', policy_version, 'at', agreed_at) from public.consents
               where user_id = auth.uid() order by agreed_at desc limit 1),
    'ok', public.has_consented());
$$;

-- Takes the signed-in person out of a household. If nobody is left, the household and all its data are deleted.
-- If the owner leaves and someone stays, the longest-standing member becomes the owner.
create or replace function public.leave_household(hid uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  delete from members where household_id = hid and user_id = auth.uid();
  if not found then raise exception 'Not your household'; end if;
  if not exists (select 1 from members where household_id = hid) then
    delete from households where id = hid;
  elsif not exists (select 1 from members where household_id = hid and role = 'owner') then
    update members set role = 'owner' where household_id = hid
      and user_id = (select user_id from members where household_id = hid order by joined_at limit 1);
  end if;
end $$;

-- Deletes the household and everything in it, for every member. Only the owner can do this.
create or replace function public.delete_household(hid uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from members where household_id = hid and user_id = auth.uid() and role = 'owner') then
    raise exception 'Only the household owner can delete it';
  end if;
  delete from households where id = hid;
end $$;

-- Removes the signed-in person's login. Their memberships, phones, notices and agreements go with it.
-- A household they were the last member of is deleted with all its data; otherwise it stays for the others.
create or replace function public.delete_account() returns void
language plpgsql security definer set search_path = public, auth as $$
declare h uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  for h in select household_id from public.members where user_id = auth.uid() loop
    perform public.leave_household(h);
  end loop;
  delete from auth.users where id = auth.uid();
end $$;

revoke all on function public.create_household(text, text) from public, anon;
revoke all on function public.create_invite(uuid) from public, anon;
revoke all on function public.join_household(text, text) from public, anon;
revoke all on function public.delete_account() from public, anon;
revoke all on function public.record_consent(text, text, text) from public, anon;
revoke all on function public.my_consent() from public, anon;
revoke all on function public.leave_household(uuid) from public, anon;
revoke all on function public.delete_household(uuid) from public, anon;
grant execute on function public.create_household(text, text) to authenticated;
grant execute on function public.create_invite(uuid) to authenticated;
grant execute on function public.join_household(text, text) to authenticated;
grant execute on function public.delete_account() to authenticated;
grant execute on function public.record_consent(text, text, text) to authenticated;
grant execute on function public.my_consent() to authenticated;
grant execute on function public.leave_household(uuid) to authenticated;
grant execute on function public.delete_household(uuid) to authenticated;

-- ---------- live updates, so one phone sees the other's changes right away ----------
do $$ declare t text; begin
  foreach t in array array['accounts', 'categories', 'entries', 'recurring', 'plans', 'reconciliations', 'notifications', 'members'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
