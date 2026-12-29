-- Access rule tests. Run: npm run test:db (needs a local Postgres). Any failed check raises an error.
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'solomon@example.com'),
  ('22222222-2222-2222-2222-222222222222', 'wife@example.com'),
  ('33333333-3333-3333-3333-333333333333', 'stranger@example.com') on conflict do nothing;

set role authenticated;
-- Solomon starts the household and makes an invite.
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
create temp table t_ids (hid uuid, code text);
-- Nothing can be started before the Privacy Policy is agreed to.
do $$ begin
  begin perform public.create_household('Too soon', 'Solomon'); raise exception 'household made without agreement'; exception when others then if sqlerrm = 'household made without agreement' then raise; end if; end;
  begin perform public.record_consent('0.9', 'Test', '1.4.0'); raise exception 'old policy version accepted'; exception when others then if sqlerrm = 'old policy version accepted' then raise; end if; end;
  begin insert into public.consents (user_id, policy_version) values (auth.uid(), '1.0'); raise exception 'consent written directly'; exception when others then if sqlerrm = 'consent written directly' then raise; end if; end;
end $$;
select public.record_consent('1.0', 'Test browser', '1.4.0');
do $$ begin
  if not (public.my_consent() ->> 'ok')::boolean then raise exception 'agreement not seen'; end if;
  begin update public.consents set policy_version = '9'; exception when others then null; end;
  if (select policy_version from public.consents limit 1) <> '1.0' then raise exception 'agreement was changed'; end if;
end $$;
insert into t_ids (hid) select public.create_household('Rowland household', 'Solomon');
update t_ids set code = public.create_invite(hid);
insert into public.categories (household_id, id, name, amount) select hid, 'groc', 'Groceries', 700 from t_ids;
insert into public.accounts (household_id, id, name, institution, kind, opening, spend_default) select hid, 'chk', 'Checking', 'Resource Bank', 'checking', 2000, true from t_ids;
insert into public.recurring (household_id, id, name, amt, every, day, start, cat, acct, auto, open_before, remind_before, fee_after, save_up, set_aside, fund_saved, fund_as_of) select hid, 'w', 'Waterman city bill', -80, 'quarterly', 31, current_date, 'groc', 'chk', false, 20, 10, 5, true, 25, 50, current_date from t_ids;
insert into public.entries (household_id, id, date, name, cat, amt, who, acct) select hid, 'e1', current_date, 'Grocery store', 'groc', -86.41, 'Solomon', 'chk' from t_ids;

-- A stranger sees nothing and cannot write into the household.
select set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', false);
do $$ begin
  if (select count(*) from public.entries) <> 0 then raise exception 'stranger can read entries'; end if;
  if (select count(*) from public.accounts) <> 0 then raise exception 'stranger can read accounts'; end if;
  if (select count(*) from public.households) <> 0 then raise exception 'stranger can read households'; end if;
  begin
    insert into public.entries (household_id, id, date, name, amt) select hid, 'x', current_date, 'hack', -1 from t_ids;
    raise exception 'stranger could insert';
  exception when insufficient_privilege then null; when others then if sqlerrm = 'stranger could insert' then raise; end if; end;
  begin perform public.create_invite((select hid from t_ids)); raise exception 'stranger made an invite'; exception when others then if sqlerrm = 'stranger made an invite' then raise; end if; end;
end $$;

-- The wife joins with the code and sees and edits the same budget.
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
select public.record_consent('1.0', 'Test phone', '1.4.0');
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
  if (select count(*) from public.accounts) <> 1 then raise exception 'spouse cannot see accounts'; end if;
end $$;

-- When the policy changes, a member who hasn't agreed to the new one sees nothing until they do.
reset role;
delete from public.consents where user_id = '22222222-2222-2222-2222-222222222222';
set role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
do $$ begin
  if (select count(*) from public.entries) <> 0 then raise exception 'read data without agreeing'; end if;
  if (public.my_consent() ->> 'ok')::boolean then raise exception 'agreement shown that does not exist'; end if;
end $$;
select public.record_consent('1.0', 'Test phone', '1.4.0');
do $$ begin if (select count(*) from public.entries) <> 2 then raise exception 'agreeing did not restore access'; end if; end $$;

-- Only the owner can delete the household. The owner leaving hands the household to the spouse.
do $$ begin
  begin perform public.delete_household((select hid from t_ids)); raise exception 'member deleted household'; exception when others then if sqlerrm = 'member deleted household' then raise; end if; end;
end $$;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
select public.leave_household((select hid from t_ids));
do $$ begin if (select count(*) from public.entries) <> 0 then raise exception 'still sees data after leaving'; end if; end $$;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
do $$ begin
  if (select role from public.members where user_id = auth.uid()) <> 'owner' then raise exception 'spouse not made owner'; end if;
  if (select count(*) from public.entries) <> 2 then raise exception 'data lost when one member left'; end if;
end $$;

-- The last member deleting their account deletes the household and everything in it.
select public.delete_account();
reset role;
do $$ begin
  if exists (select 1 from public.households where id = (select hid from t_ids)) then raise exception 'household left behind'; end if;
  if exists (select 1 from public.entries) or exists (select 1 from public.categories) or exists (select 1 from public.recurring) then raise exception 'budget data left behind'; end if;
  if exists (select 1 from auth.users where id = '22222222-2222-2222-2222-222222222222') then raise exception 'account not deleted'; end if;
  if exists (select 1 from public.consents where user_id = '22222222-2222-2222-2222-222222222222') then raise exception 'agreements left behind'; end if;
end $$;

-- An owner can delete a household outright.
set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
select public.delete_household(public.create_household('Second try', 'Solomon'));
reset role;
do $$ begin if exists (select 1 from public.households) then raise exception 'household not deleted'; end if; end $$;
select 'All access rule checks passed' as result;
