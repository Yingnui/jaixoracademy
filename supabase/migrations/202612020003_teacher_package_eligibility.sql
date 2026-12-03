-- Proposed packages that include teacher access are eligible for the detailed-plan waiver.
update public.academy_prices
set waives_plan=true,updated_at=now()
where code in ('ai_teacher','hybrid_starter','hybrid_smart','hybrid_intensive','hybrid_premium');
