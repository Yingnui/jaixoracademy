begin;
create schema academy_private;
revoke all on schema academy_private from public, anon, authenticated;
create table academy_private.staff (
 user_id uuid primary key references auth.users on delete cascade,
 role text not null check (role in ('admin','super_admin'))
);
create table public.academy_prices (
 id uuid primary key default gen_random_uuid(),
 code text not null check(code ~ '^[a-z][a-z0-9_]{0,59}$'),
 label text not null check(length(trim(label)) between 1 and 100),
 kind text not null check(kind in ('hour','month','year','package','once','discount','area')),
 amount numeric(12,2) not null check(amount>=0 and (kind<>'discount' or amount<=100)),
 waives_plan boolean not null default false,
 status text not null default 'draft' check(status in ('draft','published','archived')),
 valid_from date not null default ((now() at time zone 'Asia/Bangkok')::date),
 valid_until date, check(valid_until is null or valid_until>=valid_from),
 updated_at timestamptz not null default now()
);
create index academy_prices_code on public.academy_prices(code,valid_from desc);
create table public.academy_leads (
 id uuid primary key, created_at timestamptz not null default now(),
 data jsonb not null, consent_version text not null, consent_text text not null,
 stage text not null default 'New Inquiry' check(stage in ('New Inquiry','Contacted','Assessment Scheduled','Assessment Completed','Learning Plan Proposed','Trial Lesson','Enrolled','Active','Inactive')),
 selection jsonb, quote jsonb, quote_state text not null default 'requested' check(quote_state in ('requested','approved','sent')),
 expires_at timestamptz not null default now()+interval '180 days'
);
create index academy_leads_created on public.academy_leads(created_at desc,id);
create table academy_private.limits (key text primary key, uses int not null, expires_at timestamptz not null);
create table academy_private.audit (id bigint generated always as identity primary key,actor uuid,event text not null,record_id uuid,occurred_at timestamptz not null default now());
alter table public.academy_prices enable row level security;
alter table public.academy_leads enable row level security;
alter table academy_private.staff enable row level security;
alter table academy_private.audit enable row level security;
alter table academy_private.limits enable row level security;
create function public.academy_is_staff() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from academy_private.staff where user_id=(select auth.uid()))
$$;
revoke all on function public.academy_is_staff() from public,anon;
grant execute on function public.academy_is_staff() to authenticated;
revoke all on public.academy_leads,public.academy_prices from public,anon,authenticated;
grant select on public.academy_prices to anon,authenticated;
grant select on public.academy_leads to authenticated;
create policy published_prices on public.academy_prices for select to anon,authenticated using
 (status='published' and valid_from <= (now() at time zone 'Asia/Bangkok')::date and (valid_until is null or valid_until >= (now() at time zone 'Asia/Bangkok')::date));
create policy staff_prices on public.academy_prices for select to authenticated using ((select public.academy_is_staff()));
create policy staff_leads on public.academy_leads for select to authenticated using ((select public.academy_is_staff()));
create function public.academy_limit(p_key text,p_max int,p_seconds int) returns boolean
 language plpgsql security definer set search_path='' as $$
declare n int;
begin
 insert into academy_private.limits as l values(p_key,1,now()+make_interval(secs=>p_seconds))
 on conflict (key) do update set uses=case when l.expires_at<=now() then 1 else l.uses+1 end,
 expires_at=case when l.expires_at<=now() then excluded.expires_at else l.expires_at end returning uses into n;
 return n<=p_max;
end $$;
create function public.academy_intake(p_id uuid,p_data jsonb,p_version text,p_consent text,p_selection jsonb,p_quote jsonb)
returns void language plpgsql security definer set search_path='' as $$
begin
 insert into public.academy_leads(id,data,consent_version,consent_text,selection,quote)
 values(p_id,p_data,p_version,p_consent,p_selection,p_quote) on conflict(id) do nothing;
 if found then insert into academy_private.audit(event,record_id) values('intake',p_id); end if;
end $$;
revoke all on function public.academy_limit(text,int,int),public.academy_intake(uuid,jsonb,text,text,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.academy_limit(text,int,int),public.academy_intake(uuid,jsonb,text,text,jsonb,jsonb) to service_role;
create function public.academy_manage(p_id uuid,p_action text,p_value text default '') returns void
language plpgsql security definer set search_path='' as $$
begin
 if not public.academy_is_staff() then raise insufficient_privilege; end if;
 case p_action
 when 'stage' then update public.academy_leads set stage=p_value where id=p_id;
 when 'approve' then update public.academy_leads set quote_state='approved' where id=p_id and quote_state='requested' and quote is not null and not (quote->>'travelPending')::boolean;
 when 'sent' then update public.academy_leads set quote_state='sent' where id=p_id and quote_state='approved';
 when 'erase' then delete from public.academy_leads where id=p_id;
 else raise exception 'unsupported operation';
 end case;
 if not found then raise exception 'no matching record'; end if;
 insert into academy_private.audit(actor,event,record_id) values(auth.uid(),p_action,p_id);
end $$;
create function public.academy_price_save(p jsonb) returns void language plpgsql security definer set search_path='' as $$
declare k uuid=coalesce((p->>'id')::uuid,gen_random_uuid());
begin
 if not public.academy_is_staff() then raise insufficient_privilege; end if;
 insert into public.academy_prices(id,code,label,kind,amount,waives_plan,status,valid_from,valid_until)
 values(k,p->>'code',p->>'label',p->>'kind',(p->>'amount')::numeric,(p->>'waives_plan')::boolean,p->>'status',(p->>'valid_from')::date,(p->>'valid_until')::date)
 on conflict(id) do update set label=excluded.label,amount=excluded.amount,waives_plan=excluded.waives_plan,status=excluded.status,valid_from=excluded.valid_from,valid_until=excluded.valid_until,updated_at=now();
 insert into academy_private.audit(actor,event,record_id) values(auth.uid(),'price_'||(p->>'status'),k);
end $$;
create function public.academy_export(p_offset int) returns setof public.academy_leads language plpgsql security definer set search_path='' as $$
begin
 if not public.academy_is_staff() then raise insufficient_privilege; end if;
 insert into academy_private.audit(actor,event) values(auth.uid(),'export');
 return query select * from public.academy_leads order by created_at,id limit 500 offset greatest(p_offset,0);
end $$;
revoke all on function public.academy_manage(uuid,text,text),public.academy_price_save(jsonb),public.academy_export(int) from public,anon;
grant execute on function public.academy_manage(uuid,text,text),public.academy_price_save(jsonb),public.academy_export(int) to authenticated;
create function academy_private.retention() returns void language plpgsql security definer set search_path='' as $$
begin
 with expired as (delete from public.academy_leads where expires_at<=now() returning id)
 insert into academy_private.audit(event,record_id) select 'expired',id from expired;
 delete from academy_private.limits where expires_at<=now();
 delete from academy_private.audit where occurred_at<now()-interval '365 days';
end $$;
revoke all on function academy_private.retention() from public,anon,authenticated;
commit;
