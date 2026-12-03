begin;

create table academy_private.exam_access_codes (
  id uuid primary key default gen_random_uuid(),
  code_hash text not null unique check (code_hash ~ '^[a-f0-9]{64}$'),
  campaign_code text not null check (campaign_code ~ '^[a-z0-9][a-z0-9_.-]{1,39}$'),
  status text not null default 'active'
    check (status in ('active', 'redeemed', 'started', 'completed', 'expired', 'cancelled')),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  redeemed_by uuid references auth.users(id),
  learner_id uuid references academy_private.exam_learners(id) on delete cascade,
  redeemed_at timestamptz,
  attempt_id uuid,
  started_at timestamptz,
  completed_at timestamptz,
  check ((redeemed_by is null and learner_id is null and redeemed_at is null)
      or (redeemed_by is not null and learner_id is not null and redeemed_at is not null))
);

create index exam_access_codes_campaign on academy_private.exam_access_codes(campaign_code, created_at desc);
create index exam_access_codes_redeemed on academy_private.exam_access_codes(redeemed_by, status, expires_at);
alter table academy_private.exam_access_codes enable row level security;
revoke all on academy_private.exam_access_codes from public, anon, authenticated;

alter table academy_private.exam_attempts
  add column access_code_id uuid references academy_private.exam_access_codes(id);
alter table academy_private.exam_access_codes
  add constraint exam_access_codes_attempt_fk foreign key (attempt_id)
  references academy_private.exam_attempts(id) on delete set null;
create unique index exam_access_codes_attempt on academy_private.exam_access_codes(attempt_id)
  where attempt_id is not null;

create or replace function public.academy_exam_issue_access_code(
  p_code_hash text,
  p_campaign_code text,
  p_valid_days smallint
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  v_expires timestamptz;
  v_campaign text := lower(trim(coalesce(p_campaign_code, '')));
begin
  if not public.academy_is_staff() then raise insufficient_privilege; end if;
  if p_code_hash !~ '^[a-f0-9]{64}$' or v_campaign !~ '^[a-z0-9][a-z0-9_.-]{1,39}$'
     or p_valid_days not between 1 and 30 then
    raise exception 'invalid_exam_access_code';
  end if;
  v_expires := now() + make_interval(days => p_valid_days);
  insert into academy_private.exam_access_codes(code_hash, campaign_code, created_by, expires_at)
  values (p_code_hash, v_campaign, (select auth.uid()), v_expires)
  returning id into v_id;
  insert into academy_private.audit(actor, event, record_id)
  values ((select auth.uid()), 'exam_access_code_issued', v_id);
  return jsonb_build_object('id', v_id, 'campaignCode', v_campaign, 'expiresAt', v_expires);
end
$$;

create or replace function public.academy_exam_redeem_access_code(p_code_hash text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := (select auth.uid());
  v_learner uuid;
  v_code academy_private.exam_access_codes%rowtype;
begin
  if v_user is null or not public.academy_is_exam_student() then
    raise insufficient_privilege using message = 'student_account_required';
  end if;
  if p_code_hash !~ '^[a-f0-9]{64}$' then raise exception 'invalid_exam_access_code'; end if;
  select a.learner_id into v_learner
  from academy_private.exam_learner_accounts a
  join academy_private.exam_learners l on l.id = a.learner_id
  where a.user_id = v_user and a.relationship = 'student' and l.active
  order by a.created_at limit 1;
  if v_learner is null then
    raise insufficient_privilege using message = 'student_profile_required';
  end if;
  select * into v_code from academy_private.exam_access_codes
  where code_hash = p_code_hash for update;
  if not found then raise exception 'exam_access_code_unavailable'; end if;
  if v_code.status in ('redeemed', 'started', 'completed')
     and v_code.redeemed_by = v_user and v_code.learner_id = v_learner then
    return jsonb_build_object('id', v_code.id, 'status', v_code.status,
      'expiresAt', v_code.expires_at, 'attemptId', v_code.attempt_id);
  end if;
  if v_code.status <> 'active' or v_code.expires_at <= now() then
    raise exception 'exam_access_code_unavailable';
  end if;
  if exists (
    select 1 from academy_private.exam_access_codes c
    where c.redeemed_by = v_user and c.id <> v_code.id and c.status in ('redeemed', 'started')
  ) then
    raise exception 'exam_access_code_already_in_use';
  end if;
  update academy_private.exam_access_codes
  set status = 'redeemed', redeemed_by = v_user, learner_id = v_learner, redeemed_at = now()
  where id = v_code.id;
  insert into academy_private.audit(actor, event, record_id)
  values (v_user, 'exam_access_code_redeemed', v_code.id);
  return jsonb_build_object('id', v_code.id, 'status', 'redeemed',
    'expiresAt', v_code.expires_at, 'attemptId', null);
end
$$;

create or replace function public.academy_exam_access_codes(p_limit integer default 50)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_result jsonb;
begin
  if not public.academy_is_staff() then raise insufficient_privilege; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', x.id, 'campaignCode', x.campaign_code,
    'status', case when x.status = 'active' and x.expires_at <= now() then 'expired' else x.status end,
    'createdAt', x.created_at, 'expiresAt', x.expires_at, 'redeemedAt', x.redeemed_at
  ) order by x.created_at desc), '[]'::jsonb) into v_result
  from (
    select c.* from academy_private.exam_access_codes c
    order by c.created_at desc limit greatest(1, least(coalesce(p_limit, 50), 100))
  ) x;
  return v_result;
end
$$;

create or replace function public.academy_exam_cancel_access_code(p_code_id uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not public.academy_is_staff() then raise insufficient_privilege; end if;
  update academy_private.exam_access_codes set status = 'cancelled'
  where id = p_code_id and status = 'active';
  if not found then return false; end if;
  insert into academy_private.audit(actor, event, record_id)
  values ((select auth.uid()), 'exam_access_code_cancelled', p_code_id);
  return true;
end
$$;

create or replace function academy_private.attach_exam_access_code()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_code academy_private.exam_access_codes%rowtype;
begin
  select * into v_code from academy_private.exam_access_codes c
  where c.redeemed_by = new.started_by and c.learner_id = new.learner_id
    and c.status = 'redeemed' and c.expires_at > now()
  order by c.redeemed_at, c.created_at limit 1 for update;
  if not found then
    raise insufficient_privilege using message = 'exam_access_code_required';
  end if;
  new.access_code_id := v_code.id;
  update academy_private.exam_access_codes
  set status = 'started', started_at = now()
  where id = v_code.id;
  return new;
end
$$;

create trigger attach_exam_access_code
before insert on academy_private.exam_attempts
for each row execute function academy_private.attach_exam_access_code();

create or replace function academy_private.link_exam_access_attempt()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.access_code_id is not null then
    update academy_private.exam_access_codes set attempt_id = new.id
    where id = new.access_code_id and status = 'started';
  end if;
  return new;
end
$$;

create trigger link_exam_access_attempt
after insert on academy_private.exam_attempts
for each row execute function academy_private.link_exam_access_attempt();

create or replace function academy_private.finish_exam_access_code()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.access_code_id is not null and old.status is distinct from new.status then
    if new.status = 'submitted' then
      update academy_private.exam_access_codes
      set status = 'completed', completed_at = coalesce(new.submitted_at, now())
      where id = new.access_code_id and status = 'started';
    elsif new.status = 'expired' then
      update academy_private.exam_access_codes
      set status = 'expired'
      where id = new.access_code_id and status = 'started';
    end if;
  end if;
  return new;
end
$$;

create trigger finish_exam_access_code
after update of status on academy_private.exam_attempts
for each row execute function academy_private.finish_exam_access_code();

revoke all on function public.academy_exam_issue_access_code(text, text, smallint),
  public.academy_exam_redeem_access_code(text), public.academy_exam_access_codes(integer),
  public.academy_exam_cancel_access_code(uuid) from public, anon, authenticated;
grant execute on function public.academy_exam_issue_access_code(text, text, smallint),
  public.academy_exam_redeem_access_code(text), public.academy_exam_access_codes(integer),
  public.academy_exam_cancel_access_code(uuid) to authenticated;

commit;
