-- Access rule tests. Run: npm run test:db (needs a local Postgres). Any failed check raises an error.
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'solomon@example.com'),
  ('22222222-2222-2222-2222-222222222222', 'wife@example.com'),
  ('33333333-3333-3333-3333-333333333333', 'stranger@example.com') on conflict do nothing;

set role authenticated;
-- Solomon starts the household and makes an invite.
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
create temp table t_ids (hid uuid, code text);
insert into t_ids (hid) select public.create_household('Rowland household', 'Solomon');
update t_ids set code = public.create_invite(hid);
insert into public.categories (household_id, id, name, amount) select hid, 'groc', 'Groceries', 700 from t_ids;
insert into public.entries (household_id, id, date, name, cat, amt, who) select hid, 'e1', current_date, 'Grocery store', 'groc', -86.41, 'Solomon' from t_ids;

-- A stranger sees nothing and cannot write into the household.
select set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', false);
do $$ begin
  if (select count(*) from public.entries) <> 0 then raise exception 'stranger can read entries'; end if;
  if (select count(*) from public.households) <> 0 then raise exception 'stranger can read households'; end if;
  begin
    insert into public.entries (household_id, id, date, name, amt) select hid, 'x', current_date, 'hack', -1 from t_ids;
    raise exception 'stranger could insert';
  exception when insufficient_privilege then null; when others then if sqlerrm = 'stranger could insert' then raise; end if; end;
  begin perform public.create_invite((select hid from t_ids)); raise exception 'stranger made an invite'; exception when others then if sqlerrm = 'stranger made an invite' then raise; end if; end;
end $$;

-- The wife joins with the code and sees and edits the same budget.
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
select public.join_household((select code from t_ids), 'Wife');
do $$ begin
  if (select count(*) from public.entries) <> 1 then raise exception 'member cannot read entries'; end if;
  if (select count(*) from public.members) <> 2 then raise exception 'member cannot see both members'; end if;
end $$;
insert into public.entries (household_id, id, date, name, cat, amt, who) select hid, 'e2', current_date, 'Coffee', 'groc', -6.75, 'Wife' from t_ids;
update public.categories set amount = 750 where id = 'groc';

-- The same code can't be used by the stranger afterwards.
select set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', false);
do $$ begin
  begin perform public.join_household((select code from t_ids), 'X'); raise exception 'invite reused'; exception when others then if sqlerrm = 'invite reused' then raise; end if; end;
  if (select count(*) from public.entries) <> 0 then raise exception 'stranger got in'; end if;
end $$;

-- Notifications are private to each person.
reset role;
insert into public.notifications (user_id, household_id, kind, title, key) select '11111111-1111-1111-1111-111111111111', hid, 'bill', 'Phone is due tomorrow', 'k1' from t_ids;
set role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
do $$ begin if (select count(*) from public.notifications) <> 0 then raise exception 'saw someone else''s notifications'; end if; end $$;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
do $$ begin
  if (select count(*) from public.notifications) <> 1 then raise exception 'cannot see own notifications'; end if;
  if (select amount from public.categories where id = 'groc') <> 750 then raise exception 'did not see spouse''s change'; end if;
  if (select count(*) from public.entries) <> 2 then raise exception 'did not see spouse''s entry'; end if;
end $$;
reset role;
select 'All access rule checks passed' as result;
