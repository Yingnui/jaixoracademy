begin;
-- Extend existing pilot tables and preserve the published-form eligibility checks.
alter table academy_private.exam_question_versions
  drop constraint exam_question_versions_grade_check,
  add constraint exam_question_versions_grade_check check (grade in ('ป.4','ป.5','ป.6')),
  drop constraint exam_question_versions_subject_code_check,
  add constraint exam_question_versions_subject_code_check check (subject_code in ('math','science','english','thai','social','logic'));
alter table academy_private.exam_learners drop constraint exam_learners_current_grade_check, add constraint exam_learners_current_grade_check check (current_grade in ('ป.4','ป.5','ป.6'));
alter table academy_private.exam_question_sets drop constraint exam_question_sets_grade_check, add constraint exam_question_sets_grade_check check (grade in ('ป.4','ป.5','ป.6'));
alter table academy_private.exam_series drop constraint exam_series_grade_check, add constraint exam_series_grade_check check (grade in ('ป.4','ป.5','ป.6'));
alter table academy_private.exam_attempts drop constraint exam_attempts_grade_check, add constraint exam_attempts_grade_check check (grade in ('ป.4','ป.5','ป.6'));
create or replace function public.academy_exam_start(
  p_school_id uuid,
  p_room_choice_id uuid,
  p_grade text,
  p_phase text default 'before',
  p_series_id uuid default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := (select auth.uid());
  v_learner uuid;
  v_series uuid;
  v_attempt uuid := gen_random_uuid();
  v_core_pair text;
  v_core_set uuid;
  v_set_ids uuid[] := '{}'::uuid[];
  v_pair text;
  v_set uuid;
  v_duration integer;
  v_count integer;
begin
  if v_user is null or not public.academy_is_exam_student() then
    raise insufficient_privilege using message = 'student_account_required';
  end if;
  if p_grade not in ('ป.4', 'ป.5', 'ป.6') or p_phase not in ('before', 'after') then
    raise exception 'invalid_assessment_selection';
  end if;
  select a.learner_id into v_learner from academy_private.exam_learner_accounts a
  join academy_private.exam_learners l on l.id = a.learner_id
  where a.user_id = v_user and a.relationship = 'student' and l.active
  order by a.created_at limit 1;
  if v_learner is null then raise insufficient_privilege using message = 'student_profile_required'; end if;
  update academy_private.exam_attempts set status = 'expired'
  where learner_id = v_learner and status = 'in_progress' and deadline_at <= now();
  if not exists (
    select 1 from academy_private.exam_room_choices r
    where r.id = p_room_choice_id and r.school_id = p_school_id and r.active
  ) then raise exception 'invalid_school_or_room'; end if;

  if p_phase = 'before' then
    if p_series_id is not null then raise exception 'unexpected_series'; end if;
    insert into academy_private.exam_series(learner_id, grade, school_id, room_choice_id, created_by)
    values (v_learner, p_grade, p_school_id, p_room_choice_id, v_user)
    returning id into v_series;
  else
    select s.id into v_series
    from academy_private.exam_series s
    where s.id = p_series_id and s.learner_id = v_learner and s.grade = p_grade
      and s.school_id = p_school_id and s.room_choice_id = p_room_choice_id and s.follow_up_enabled;
    if v_series is null then raise insufficient_privilege using message = 'follow_up_not_enabled'; end if;
    if not exists (
      select 1 from academy_private.exam_attempts a
      where a.series_id = v_series and a.phase = 'before' and a.status = 'submitted'
    ) then raise exception 'before_assessment_required'; end if;
    if exists (select 1 from academy_private.exam_attempts a where a.series_id = v_series and a.phase = 'after' and a.status = 'submitted') then
      raise exception 'follow_up_already_started';
    end if;
  end if;

  if p_phase = 'before' then
    select q.id, q.pair_code into v_core_set, v_core_pair
    from academy_private.exam_question_sets q
    where q.grade = p_grade and q.scope = 'central' and q.phase = 'before' and q.review_status = 'published'
      and not q.is_sample;
  else
    select q.pair_code into v_core_pair
    from academy_private.exam_attempt_sets x
    join academy_private.exam_attempts a on a.id = x.attempt_id
    join academy_private.exam_question_sets q on q.id = x.set_id
    where a.series_id = v_series and a.phase = 'before' and q.scope = 'central'
    limit 1;
    select q.id into v_core_set
    from academy_private.exam_question_sets q
    where q.grade = p_grade and q.scope = 'central' and q.phase = 'after'
      and q.review_status = 'published' and not q.is_sample and q.pair_code = v_core_pair;
  end if;
  if v_core_set is null then raise exception 'assessment_not_available'; end if;
  v_set_ids := array_append(v_set_ids, v_core_set);

  if p_phase = 'before' then
    select q.id into v_set from academy_private.exam_question_sets q
    where q.grade = p_grade and q.scope = 'school_room' and q.school_id = p_school_id
      and q.room_choice_id = p_room_choice_id and q.phase = 'before'
      and q.review_status = 'published' and not q.is_sample;
    if v_set is not null then v_set_ids := array_append(v_set_ids, v_set); end if;
  else
    for v_pair in
      select q.pair_code from academy_private.exam_attempt_sets x
      join academy_private.exam_attempts a on a.id = x.attempt_id
      join academy_private.exam_question_sets q on q.id = x.set_id
      where a.series_id = v_series and a.phase = 'before' and q.scope = 'school_room'
    loop
      select q.id into v_set from academy_private.exam_question_sets q
      where q.grade = p_grade and q.scope = 'school_room' and q.school_id = p_school_id
        and q.room_choice_id = p_room_choice_id and q.phase = 'after'
        and q.review_status = 'published' and not q.is_sample and q.pair_code = v_pair;
      if v_set is null then raise exception 'paired_school_set_not_available'; end if;
      v_set_ids := array_append(v_set_ids, v_set);
    end loop;
    if exists (
      select 1 from academy_private.exam_attempt_items old_item
      join academy_private.exam_attempts old_attempt on old_attempt.id = old_item.attempt_id
      join academy_private.exam_question_versions old_q on old_q.id = old_item.question_version_id
      join academy_private.exam_set_items new_item on new_item.set_id = any(v_set_ids)
      join academy_private.exam_question_versions new_q on new_q.id = new_item.question_version_id
      where old_attempt.series_id = v_series and old_attempt.phase = 'before'
        and old_q.question_id = new_q.question_id
    ) then raise exception 'parallel_forms_must_use_distinct_questions'; end if;
  end if;

  select coalesce(sum(q.duration_minutes), 0) into v_duration
  from academy_private.exam_question_sets q where q.id = any(v_set_ids);
  if v_duration > 180 then raise exception 'assessment_duration_limit_exceeded'; end if;
  select count(*) into v_count from academy_private.exam_set_items i where i.set_id = any(v_set_ids);
  if v_count < 4 then raise exception 'assessment_set_incomplete'; end if;

  insert into academy_private.exam_attempts(id, series_id, learner_id, started_by, grade, school_id,
    room_choice_id, phase, deadline_at, total_questions)
  values (v_attempt, v_series, v_learner, v_user, p_grade, p_school_id,
    p_room_choice_id, p_phase, now() + make_interval(mins => v_duration), v_count);
  insert into academy_private.exam_attempt_sets(attempt_id, set_id)
    select v_attempt, unnest(v_set_ids);
  insert into academy_private.exam_attempt_items(attempt_id, question_version_id, position)
    select v_attempt, i.question_version_id, row_number() over (order by random())::smallint
    from academy_private.exam_set_items i where i.set_id = any(v_set_ids);
  update academy_private.exam_learners set retention_expires_at = greatest(retention_expires_at, now() + interval '365 days')
    where id = v_learner;

  return jsonb_build_object('attemptId', v_attempt, 'seriesId', v_series, 'phase', p_phase,
    'deadlineAt', now() + make_interval(mins => v_duration), 'questionCount', v_count);
end
$$;
create or replace function public.academy_exam_publish_set(p_set_id uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_set academy_private.exam_question_sets%rowtype; v_peer uuid; v_count integer; v_subjects integer;
begin
  if not public.academy_is_staff() then raise insufficient_privilege; end if;
  select * into v_set from academy_private.exam_question_sets where id = p_set_id for update;
  if v_set.id is null or v_set.review_status <> 'approved' or v_set.is_sample then
    raise exception 'set_not_approved_or_is_sample';
  end if;
  select q.id into v_peer from academy_private.exam_question_sets q
  where q.pair_code = v_set.pair_code and q.phase <> v_set.phase
    and q.scope = v_set.scope and q.grade = v_set.grade
    and q.school_id is not distinct from v_set.school_id
    and q.room_choice_id is not distinct from v_set.room_choice_id
    and q.review_status in ('approved', 'published') limit 1;
  if v_peer is null then raise exception 'paired_form_not_approved'; end if;
  if exists (
    select 1 from academy_private.exam_set_items a
    join academy_private.exam_question_versions aq on aq.id = a.question_version_id
    join academy_private.exam_set_items b on b.set_id = v_peer
    join academy_private.exam_question_versions bq on bq.id = b.question_version_id
    where a.set_id = p_set_id and aq.question_id = bq.question_id
  ) or exists (
    select 1 from (
      select q.skill_code, count(*)::integer as n from academy_private.exam_set_items i
      join academy_private.exam_question_versions q on q.id = i.question_version_id
      where i.set_id = p_set_id group by q.skill_code
    ) left_form full join (
      select q.skill_code, count(*)::integer as n from academy_private.exam_set_items i
      join academy_private.exam_question_versions q on q.id = i.question_version_id
      where i.set_id = v_peer group by q.skill_code
    ) right_form using (skill_code)
    where coalesce(left_form.n, 0) <> coalesce(right_form.n, 0)
  ) then raise exception 'paired_form_mismatch'; end if;
  select count(*), count(distinct q.subject_code) into v_count, v_subjects
  from academy_private.exam_set_items i join academy_private.exam_question_versions q on q.id = i.question_version_id
  where i.set_id = p_set_id and q.collection = 'ready' and q.review_status = 'published'
    and q.copyright_status in ('owner_authored', 'licensed', 'public_domain');
  if exists (select 1 from academy_private.exam_set_items i join academy_private.exam_question_versions q on q.id=i.question_version_id
    where i.set_id=p_set_id and (q.grade<>v_set.grade or q.collection<>'ready' or q.review_status<>'published'
    or q.copyright_status='unverified')) or v_count < 4 or (v_set.scope = 'central' and (v_subjects not in (4,6) or
    (select count(distinct q.subject_code) from academy_private.exam_set_items i join academy_private.exam_question_versions q on q.id=i.question_version_id
    where i.set_id=p_set_id and q.subject_code in ('math','science','thai','english'))<>4)) then raise exception 'set_content_incomplete'; end if;
  update academy_private.exam_question_sets set review_status = 'published', published_at = now() where id = p_set_id;
  insert into academy_private.audit(actor, event) values ((select auth.uid()), 'exam_set_published');
  return true;
end
$$;
create or replace function public.academy_exam_student_result(p_attempt_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_result jsonb;
begin
  select jsonb_build_object(
    'attemptId', a.id, 'seriesId', a.series_id, 'phase', a.phase, 'grade', a.grade,
    'submittedAt', a.submitted_at, 'totalQuestions', a.total_questions,
    'correctQuestions', a.correct_questions,
    'followUpEnabled', s.follow_up_enabled, 'school', sch.label, 'room', r.label,
    'schoolId', a.school_id, 'roomChoiceId', a.room_choice_id,
    'percent', case when a.total_questions = 0 then 0 else round(100.0 * a.correct_questions / a.total_questions, 1) end,
    'subjects', coalesce((
      select jsonb_agg(jsonb_build_object('subject', subject_code, 'total', total, 'correct', correct)
        order by subject_code)
      from (
        select q.subject_code, count(*)::integer as total, count(*) filter (where i.is_correct)::integer as correct
        from academy_private.exam_attempt_items i
        join academy_private.exam_question_versions q on q.id = i.question_version_id
        where i.attempt_id = a.id group by q.subject_code
      ) scores
    ), '[]'::jsonb),
    'skills', coalesce((select jsonb_agg(jsonb_build_object('subject', t.subject_code, 'label', t.skill_label,
      'total', t.n, 'correct', case when t.n >= 3 then t.correct end) order by t.subject_code,t.skill_label)
      from (select q.subject_code, q.skill_code, min(q.skill_label) as skill_label, count(*) as n,
        count(*) filter (where i.is_correct) as correct from academy_private.exam_attempt_items i
        join academy_private.exam_question_versions q on q.id=i.question_version_id
        where i.attempt_id=a.id group by q.subject_code,q.skill_code) t), '[]'::jsonb),
    'notice', 'ผลนี้ใช้วางแผนการเรียน ไม่ได้ทำนายโอกาสสอบติด'
  ) into v_result
  from academy_private.exam_attempts a
  join academy_private.exam_series s on s.id = a.series_id
  join academy_private.exam_schools sch on sch.id = a.school_id
  join academy_private.exam_room_choices r on r.id = a.room_choice_id
  join academy_private.exam_learner_accounts x on x.learner_id = a.learner_id
  where a.id = p_attempt_id and a.status = 'submitted'
    and x.user_id = (select auth.uid()) and x.relationship = 'student';
  if v_result is null then raise insufficient_privilege using message = 'submitted_result_not_available'; end if;
  return v_result;
end
$$;

create or replace function public.academy_factory_queue(p_item jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare
  v_id uuid;
  v_options jsonb;
  v_skill text:=trim(p_item->>'skill');
  v_prompt text:=trim(p_item->>'prompt');
  v_key integer:=(p_item->>'answer')::integer;
begin
  if not public.academy_is_staff() then raise insufficient_privilege; end if;
  if jsonb_typeof(p_item->'options') is distinct from 'array' then raise exception 'invalid_options'; end if;
  if jsonb_array_length(p_item->'options')<>4 or v_key is null or v_key not between 0 and 3
    or v_prompt is null or length(v_prompt) not between 5 and 3000
    or exists(select 1 from jsonb_array_elements(p_item->'options') as t(v) where jsonb_typeof(v)<>'string')
    or exists(select 1 from jsonb_array_elements_text(p_item->'options') as t(v) where length(trim(v)) not between 1 and 500)
    or (select count(distinct lower(trim(v))) from jsonb_array_elements_text(p_item->'options') as t(v))<>4 then
    raise exception 'invalid_item';
  end if;
  select jsonb_agg(jsonb_build_object('id',(i-1)::text,'text',trim(v)) order by i) into v_options
  from jsonb_array_elements_text(p_item->'options') with ordinality as t(v,i);
  -- Derive the revision identity from its content so a submission retry is idempotent.
  v_id:=md5('academy-factory-v1:'||p_item::text)::uuid;
  insert into academy_private.exam_question_versions
  (question_id,version,collection,grade,subject_code,topic,skill_code,skill_label,difficulty,question_type,
   prompt,options,correct_answer,explanation,estimated_seconds,source,copyright_status,review_status)
  values (v_id,1,'ready','ป.'||(p_item->>'grade'),p_item->>'subject',v_skill,
      (p_item->>'subject')||'.'||substr(encode(sha256(convert_to(lower(v_skill),'UTF8')),'hex'),1,16),
      v_skill,(p_item->>'difficulty')::smallint,'multiple_choice',jsonb_build_object('question',v_prompt),
      v_options,jsonb_build_object('option_id',v_key::text),trim(p_item->>'explanation'),90,
      'Jaixora Academy editorial submission','unverified','draft')
  on conflict (question_id,version) do nothing;
  if found then insert into academy_private.audit(actor,event,record_id)
    values(auth.uid(),'factory_queued',v_id); end if;
  return v_id;
end $$;
revoke all on function public.academy_factory_queue(jsonb) from public,anon;
grant execute on function public.academy_factory_queue(jsonb) to authenticated;

create function public.academy_campaign_overview()
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_summary jsonb;
begin
  if not public.academy_is_staff() then raise insufficient_privilege; end if;
  select coalesce(jsonb_agg(to_jsonb(c) order by c.campaign),'[]'::jsonb) into v_summary from (
    select campaign_code as campaign,count(*) as issued,count(redeemed_at) as redeemed,
      count(started_at) as started,count(completed_at) as completed,
      round(100.0*count(completed_at)/nullif(count(started_at),0),1) as completion_percent
    from academy_private.exam_access_codes group by campaign_code
  ) c;
  return v_summary;
end $$;
revoke all on function public.academy_campaign_overview() from public,anon;
grant execute on function public.academy_campaign_overview() to authenticated;
create or replace function public.academy_exam_submit(p_attempt_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_status text; v_learner uuid; v_total integer; v_correct integer;
begin
  select a.learner_id,a.status into v_learner,v_status from academy_private.exam_attempts a
  join academy_private.exam_learner_accounts x on x.learner_id = a.learner_id
  where a.id = p_attempt_id and a.status in ('in_progress','submitted')
    and x.user_id = (select auth.uid()) and x.relationship = 'student'
  for update of a;
  if v_learner is null then raise insufficient_privilege using message = 'attempt_not_available'; end if;

  if v_status = 'submitted' then return public.academy_exam_student_result(p_attempt_id); end if;
  update academy_private.exam_attempt_items i set is_correct = case
    when i.response is null then false
    when q.question_type = 'fill_blank' then exists (
      select 1 from jsonb_array_elements_text(q.correct_answer->'accepted') answer
      where lower(trim(answer)) = lower(trim(i.response->>'text'))
    )
    else i.response = q.correct_answer
  end
  from academy_private.exam_question_versions q
  where i.attempt_id = p_attempt_id and q.id = i.question_version_id;

  select count(*)::integer, count(*) filter (where is_correct)::integer
    into v_total, v_correct from academy_private.exam_attempt_items where attempt_id = p_attempt_id;
  update academy_private.exam_attempts set status = 'submitted', submitted_at = least(deadline_at, now()),
    total_questions = v_total, correct_questions = v_correct
  where id = p_attempt_id;
  update academy_private.exam_learners set retention_expires_at = greatest(retention_expires_at, now() + interval '365 days')
    where id = v_learner;
  return public.academy_exam_student_result(p_attempt_id);
end
$$;
create or replace function public.academy_exam_question_items(p_attempt_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_result jsonb;
begin
  select jsonb_build_object(
    'attemptId', a.id, 'seriesId', a.series_id, 'grade', a.grade, 'phase', a.phase,
    'status', a.status, 'deadlineAt', a.deadline_at,
    'school', s.label, 'room', r.label,
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', i.id, 'position', i.position, 'subject', q.subject_code, 'topic', q.topic,
        'skillCode', q.skill_code, 'skillLabel', q.skill_label, 'type', q.question_type,
        'prompt', q.prompt, 'options', coalesce((select jsonb_agg(o order by md5(i.id::text || (o->>'id'))) from jsonb_array_elements(q.options) o),'[]'::jsonb), 'imageAssetPath', q.image_asset_path,
        'estimatedSeconds', q.estimated_seconds, 'flagged', i.is_flagged,
        'answered', i.response is not null, 'response', i.response
      ) order by i.position)
      from academy_private.exam_attempt_items i
      join academy_private.exam_question_versions q on q.id = i.question_version_id
      where i.attempt_id = a.id
    ), '[]'::jsonb)
  ) into v_result
  from academy_private.exam_attempts a
  join academy_private.exam_learners l on l.id = a.learner_id
  join academy_private.exam_schools s on s.id = a.school_id
  join academy_private.exam_room_choices r on r.id = a.room_choice_id
  where a.id = p_attempt_id and a.status = 'in_progress' and a.deadline_at > now()
    and exists (select 1 from academy_private.exam_learner_accounts x
      where x.user_id = (select auth.uid()) and x.learner_id = l.id and x.relationship = 'student');
  if v_result is null then raise insufficient_privilege using message = 'attempt_not_available'; end if;
  return v_result;
end
$$;
create or replace function public.academy_exam_save_answer(p_attempt_id uuid, p_item_id uuid, p_response jsonb)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_type text; v_options jsonb;
begin
  if jsonb_typeof(p_response) <> 'object' or (select auth.uid()) is null then
    raise exception 'invalid_answer';
  end if;
  select q.question_type, q.options into v_type, v_options
  from academy_private.exam_attempt_items i
  join academy_private.exam_attempts a on a.id = i.attempt_id
  join academy_private.exam_question_versions q on q.id = i.question_version_id
  join academy_private.exam_learner_accounts x on x.learner_id = a.learner_id
  where a.id = p_attempt_id and i.id = p_item_id and a.status = 'in_progress'
    and a.deadline_at > now() and x.user_id = (select auth.uid()) and x.relationship = 'student' for update of a;
  if v_type is null then raise insufficient_privilege using message = 'attempt_or_item_not_available'; end if;
  if v_type in ('multiple_choice', 'reading_comprehension', 'image_based') then
    if (select count(*) from jsonb_object_keys(p_response)) <> 1 or not exists (
      select 1 from jsonb_array_elements(v_options) o where o->>'id' = p_response->>'option_id'
    ) then raise exception 'invalid_option'; end if;
  elsif v_type = 'true_false' then
    if (select count(*) from jsonb_object_keys(p_response)) <> 1 or jsonb_typeof(p_response->'value') <> 'boolean' then
      raise exception 'invalid_true_false'; end if;
  elsif v_type = 'fill_blank' then
    if (select count(*) from jsonb_object_keys(p_response)) <> 1 or length(trim(coalesce(p_response->>'text', ''))) > 500 then
      raise exception 'invalid_text_answer'; end if;
  else
    raise exception 'unsupported_question_type';
  end if;
  update academy_private.exam_attempt_items i set response = p_response
  from academy_private.exam_attempts a
  where i.id = p_item_id and i.attempt_id = a.id and a.id = p_attempt_id and a.status = 'in_progress';
  return true;
end
$$;
create or replace function public.academy_exam_review_page(p_page integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_result jsonb;
begin
  if not academy_private.academy_can_review_questions() then raise insufficient_privilege; end if;
  select coalesce(jsonb_agg(jsonb_build_object('questionId', q.question_id, 'versionId', q.id,
    'version', q.version, 'collection', q.collection, 'grade', q.grade, 'subject', q.subject_code,
    'topic', q.topic, 'skillCode', q.skill_code, 'skillLabel', q.skill_label, 'difficulty', q.difficulty,
    'type', q.question_type, 'prompt', q.prompt, 'options', q.options, 'correctAnswer', q.correct_answer,
    'explanation', q.explanation, 'estimatedSeconds', q.estimated_seconds, 'curriculumRef', q.curriculum_ref,
    'source', q.source, 'copyrightStatus', q.copyright_status, 'reviewStatus', q.review_status,
    'imageAssetPath', q.image_asset_path) order by q.created_at desc,q.id), '[]'::jsonb)
  into v_result from (
    select * from academy_private.exam_question_versions
    where review_status <> 'archived'
    order by created_at desc,id limit 25 offset (25 * greatest(0,least(coalesce(p_page,1),10000)-1))
  ) q;
  return v_result;
end
$$;
revoke all on function public.academy_exam_review_page(integer) from public,anon;
grant execute on function public.academy_exam_review_page(integer) to authenticated;
commit;
