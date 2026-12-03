begin;
create table academy_private.tuition_policies (
  version text primary key check (length(version) between 1 and 80),
  status text not null default 'draft' check (status in ('draft','published','archived')),
  effective_from date not null,
  effective_until date check (effective_until is null or effective_until >= effective_from),
  configuration jsonb not null check (jsonb_typeof(configuration) = 'object' and not configuration ? 'version'),
  created_at timestamptz not null default now()
);
alter table academy_private.tuition_policies enable row level security;
revoke all on academy_private.tuition_policies from public, anon, authenticated;

insert into academy_private.tuition_policies(version, effective_from, configuration)
values ('tuition-v2-draft-1','2026-12-02', '{
  "products": [],
  "discounts": [{
    "code": "multi_subject",
    "status": "draft",
    "priority": 100,
    "stackable": true,
    "eligibility": {},
    "minimumSubjects": 2,
    "minimumMonths": 1,
    "minimumMinutes": 1,
    "minimumSatang": 0,
    "requiresCode": false,
    "requiresApproval": false,
    "segment": "public",
    "effect": {"type":"volume","tiers":[{"subjects":1,"basisPoints":0},{"subjects":2,"basisPoints":500},{"subjects":3,"basisPoints":1000},{"subjects":4,"basisPoints":1500},{"subjects":5,"basisPoints":2000}]}
  }],
  "stacking": "additive",
  "capBasisPoints": 2500,
  "homeMinimumMinutes": 120,
  "scoreBands": [
    {"minimum":0,"maximum":39,"label":"ควรเสริมพื้นฐาน"},
    {"minimum":40,"maximum":59,"label":"ควรพัฒนาต่อ"},
    {"minimum":60,"maximum":79,"label":"ต่อยอดตามเป้าหมาย"},
    {"minimum":80,"maximum":89,"label":"ฝึกโจทย์ระดับสูง"},
    {"minimum":90,"maximum":100,"label":"ทบทวนและรักษาความแม่นยำ"}
  ]
}'::jsonb);

create function public.academy_tuition_policy_admin() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare v_role text;
begin
  select s.role into v_role from academy_private.staff s where s.user_id=(select auth.uid());
  if v_role is null then raise insufficient_privilege; end if;
  return jsonb_build_object(
    'canPublish', v_role='super_admin',
    'policies', (select coalesce(jsonb_agg(jsonb_build_object(
      'version',p.version,'status',p.status,'effectiveFrom',p.effective_from,'effectiveUntil',p.effective_until,
      'configuration',p.configuration || jsonb_build_object('version',p.version)
    ) order by p.effective_from desc,p.created_at desc),'[]'::jsonb) from academy_private.tuition_policies p)
  );
end $$;

create function public.academy_tuition_policy_save(
  p_version text, p_effective_from date, p_effective_until date, p_configuration jsonb
) returns void language plpgsql security definer set search_path='' as $$
declare v_saved text;
begin
  if not public.academy_is_staff() then raise insufficient_privilege; end if;
  if p_version !~ '^[a-zA-Z0-9._-]{1,80}$' or jsonb_typeof(p_configuration)<>'object'
    or p_configuration ? 'version' or p_configuration->>'stacking' not in ('additive','sequential','best')
    or jsonb_typeof(p_configuration->'products')<>'array'
    or jsonb_typeof(p_configuration->'discounts')<>'array' then
    raise exception 'invalid_tuition_policy';
  end if;
  insert into academy_private.tuition_policies(version,status,effective_from,effective_until,configuration)
  values(p_version,'draft',p_effective_from,p_effective_until,p_configuration)
  on conflict(version) do update set effective_from=excluded.effective_from,
    effective_until=excluded.effective_until,configuration=excluded.configuration
    where academy_private.tuition_policies.status='draft'
  returning version into v_saved;
  if v_saved is null then raise exception 'published_policy_is_immutable'; end if;
  insert into academy_private.audit(actor,event) values(auth.uid(),'tuition_policy_draft:'||p_version);
end $$;

create function public.academy_tuition_policy_publish(p_version text) returns void
language plpgsql security definer set search_path='' as $$
declare v_policy academy_private.tuition_policies%rowtype; v_role text;
begin
  select s.role into v_role from academy_private.staff s where s.user_id=(select auth.uid());
  if v_role is distinct from 'super_admin' then raise insufficient_privilege; end if;
  select p.* into v_policy from academy_private.tuition_policies p where p.version=p_version for update;
  if not found or v_policy.status<>'draft' then raise exception 'draft_policy_required'; end if;
  if exists (
    select 1 from academy_private.tuition_policies other
    where other.status='published' and other.version<>v_policy.version
      and daterange(other.effective_from,other.effective_until,'[]')
        && daterange(v_policy.effective_from,v_policy.effective_until,'[]')
  ) then raise exception 'policy_date_overlap'; end if;
  if exists (
    select 1 from jsonb_array_elements(v_policy.configuration->'products') as item(product)
    where item.product->>'status'='published' and not exists (
      select 1 from public.academy_prices rate
      where rate.code=item.product->>'code' and rate.status='published'
        and rate.kind in ('month','year','package') and rate.valid_from<=v_policy.effective_from
        and (rate.valid_until is null or rate.valid_until>=v_policy.effective_from)
    )
  ) then raise exception 'published_product_requires_valid_price'; end if;
  update academy_private.tuition_policies set status='published' where version=p_version and status='draft';
  insert into academy_private.audit(actor,event) values(auth.uid(),'tuition_policy_published:'||p_version);
end $$;

revoke all on function public.academy_tuition_policy_admin(),
  public.academy_tuition_policy_save(text,date,date,jsonb),
  public.academy_tuition_policy_publish(text) from public,anon;
grant execute on function public.academy_tuition_policy_admin(),
  public.academy_tuition_policy_save(text,date,date,jsonb),
  public.academy_tuition_policy_publish(text) to authenticated;

create function public.academy_tuition_catalog_v2() returns jsonb
language sql stable security definer set search_path='' as $$
  with day as (select (now() at time zone 'Asia/Bangkok')::date as local_date),
  active_rates as (
    select distinct on (p.code) p.id, p.code, p.label, p.amount, p.kind, p.waives_plan, p.updated_at
    from public.academy_prices p, day
    where p.status='published' and p.valid_from <= day.local_date
      and (p.valid_until is null or p.valid_until >= day.local_date)
    order by p.code, p.valid_from desc, p.updated_at desc, p.id desc
  ),
  active_policy as (
    select p.configuration || jsonb_build_object('version',p.version) as policy
    from academy_private.tuition_policies p, day
    where p.status='published' and p.effective_from <= day.local_date
      and (p.effective_until is null or p.effective_until >= day.local_date)
    order by p.effective_from desc, p.created_at desc, p.version desc limit 1
  )
  select jsonb_build_object('prices', (select coalesce(jsonb_agg(to_jsonb(r) order by r.code),'[]') from active_rates r),
    'policy',(select policy from active_policy),'today',(select local_date from day))
$$;
revoke all on function public.academy_tuition_catalog_v2() from public, anon, authenticated;
grant execute on function public.academy_tuition_catalog_v2() to service_role;
commit;
