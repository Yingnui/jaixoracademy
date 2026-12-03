begin;

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('academy-exam-assets', 'academy-exam-assets', false, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create table academy_private.exam_schools (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  label text not null check (length(trim(label)) between 1 and 120),
  active boolean not null default false,
  created_at timestamptz not null default now()
);

create table academy_private.exam_room_choices (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references academy_private.exam_schools(id) on delete cascade,
  code text not null,
  label text not null check (length(trim(label)) between 1 and 120),
  active boolean not null default false,
  requires_staff_confirmation boolean not null default true,
  unique (school_id, code)
);

create table academy_private.exam_learners (
  id uuid primary key default gen_random_uuid(),
  guardian_user_id uuid not null references auth.users(id) on delete cascade,
  nickname text not null check (length(trim(nickname)) between 1 and 40),
  current_grade text not null check (current_grade in ('ป.5', 'ป.6')),
  created_at timestamptz not null default now(),
  retention_expires_at timestamptz not null default now() + interval '365 days',
  active boolean not null default true
);

create table academy_private.exam_learner_accounts (
  user_id uuid not null references auth.users(id) on delete cascade,
  learner_id uuid not null references academy_private.exam_learners(id) on delete cascade,
  relationship text not null check (relationship in ('student', 'guardian')),
  created_at timestamptz not null default now(),
  primary key (user_id, learner_id, relationship)
);

create index exam_learner_accounts_user on academy_private.exam_learner_accounts(user_id, relationship);
create index exam_learner_accounts_learner on academy_private.exam_learner_accounts(learner_id);
create unique index exam_student_single_profile on academy_private.exam_learner_accounts(user_id)
  where relationship = 'student';

create table academy_private.exam_staff (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('tutor', 'reviewer')),
  active boolean not null default true,
  can_review_questions boolean not null default false,
  created_at timestamptz not null default now()
);

create table academy_private.exam_tutor_assignments (
  tutor_user_id uuid not null references academy_private.exam_staff(user_id) on delete cascade,
  learner_id uuid not null references academy_private.exam_learners(id) on delete cascade,
  assigned_at timestamptz not null default now(),
  primary key (tutor_user_id, learner_id)
);

create index exam_tutor_assignments_learner on academy_private.exam_tutor_assignments(learner_id, tutor_user_id);

create table academy_private.exam_question_sets (
  id uuid primary key default gen_random_uuid(),
  set_code text not null unique,
  title text not null check (length(trim(title)) between 1 and 160),
  grade text not null check (grade in ('ป.5', 'ป.6')),
  scope text not null check (scope in ('central', 'school_room')),
  school_id uuid references academy_private.exam_schools(id),
  room_choice_id uuid references academy_private.exam_room_choices(id),
  phase text not null check (phase in ('before', 'after')),
  pair_code text not null,
  duration_minutes smallint not null check (duration_minutes between 5 and 180),
  review_status text not null default 'draft' check (review_status in ('draft', 'review', 'approved', 'published', 'archived')),
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  published_at timestamptz,
  check ((scope = 'central' and school_id is null and room_choice_id is null)
    or (scope = 'school_room' and school_id is not null and room_choice_id is not null)),
  unique (pair_code, phase)
);

create index exam_question_sets_match on academy_private.exam_question_sets
  (grade, scope, school_id, room_choice_id, phase, review_status);

create table academy_private.exam_question_versions (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null,
  version smallint not null check (version > 0),
  collection text not null check (collection in ('sample', 'ready')),
  grade text not null check (grade in ('ป.5', 'ป.6')),
  subject_code text not null check (subject_code in ('math', 'science', 'thai', 'english')),
  topic text not null check (length(trim(topic)) between 1 and 120),
  skill_code text not null check (skill_code ~ '^[a-z][a-z0-9_.-]{1,79}$'),
  skill_label text not null check (length(trim(skill_label)) between 1 and 120),
  difficulty smallint not null check (difficulty between 1 and 5),
  question_type text not null check (question_type in ('multiple_choice', 'true_false', 'fill_blank', 'reading_comprehension', 'image_based')),
  prompt jsonb not null check (jsonb_typeof(prompt) = 'object'),
  options jsonb not null default '[]'::jsonb check (jsonb_typeof(options) = 'array'),
  correct_answer jsonb not null check (jsonb_typeof(correct_answer) = 'object'),
  explanation text not null check (length(trim(explanation)) between 1 and 2000),
  estimated_seconds smallint not null check (estimated_seconds between 10 and 1800),
  curriculum_ref text,
  source text not null check (length(trim(source)) between 1 and 240),
  copyright_status text not null check (copyright_status in ('owner_authored', 'licensed', 'public_domain', 'unverified')),
  image_asset_path text check (image_asset_path is null or image_asset_path !~ '(^/|\.\.|\\|\?|#)'),
  review_status text not null default 'draft' check (review_status in ('draft', 'review', 'approved', 'published', 'archived')),
  created_at timestamptz not null default now(),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  unique (question_id, version),
  check (
    (question_type in ('multiple_choice', 'reading_comprehension', 'image_based')
      and jsonb_array_length(options) >= 2
      and correct_answer ? 'option_id'
      and jsonb_typeof(correct_answer->'option_id') = 'string'
      and correct_answer - 'option_id' = '{}'::jsonb)
    or (question_type = 'true_false'
      and jsonb_typeof(correct_answer->'value') = 'boolean'
      and correct_answer - 'value' = '{}'::jsonb)
    or (question_type = 'fill_blank'
      and jsonb_typeof(correct_answer->'accepted') = 'array'
      and jsonb_array_length(correct_answer->'accepted') > 0
      and correct_answer - 'accepted' = '{}'::jsonb)
  )
);

create index exam_question_versions_bank on academy_private.exam_question_versions
  (collection, grade, subject_code, review_status, skill_code);

create function academy_private.protect_published_question() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    if old.review_status in ('published', 'archived') then
      raise exception 'published_question_versions_are_immutable';
    end if;
    return old;
  end if;
  if old.review_status = 'archived' then
    raise exception 'archived_question_versions_are_immutable';
  end if;
  if old.review_status = 'published' and row(
    new.question_id, new.version, new.collection, new.grade, new.subject_code, new.topic,
    new.skill_code, new.skill_label, new.difficulty, new.question_type, new.prompt,
    new.options, new.correct_answer, new.explanation, new.estimated_seconds,
    new.curriculum_ref, new.source, new.copyright_status, new.image_asset_path
  ) is distinct from row(
    old.question_id, old.version, old.collection, old.grade, old.subject_code, old.topic,
    old.skill_code, old.skill_label, old.difficulty, old.question_type, old.prompt,
    old.options, old.correct_answer, old.explanation, old.estimated_seconds,
    old.curriculum_ref, old.source, old.copyright_status, old.image_asset_path
  ) then
    raise exception 'published_question_versions_are_immutable';
  end if;
  return new;
end
$$;

create trigger protect_published_question
before update or delete on academy_private.exam_question_versions
for each row execute function academy_private.protect_published_question();

create table academy_private.exam_set_items (
  set_id uuid not null references academy_private.exam_question_sets(id) on delete cascade,
  question_version_id uuid not null references academy_private.exam_question_versions(id),
  position smallint not null check (position > 0),
  primary key (set_id, question_version_id),
  unique (set_id, position)
);

create table academy_private.exam_series (
  id uuid primary key default gen_random_uuid(),
  learner_id uuid not null references academy_private.exam_learners(id) on delete cascade,
  grade text not null check (grade in ('ป.5', 'ป.6')),
  school_id uuid not null references academy_private.exam_schools(id),
  room_choice_id uuid not null references academy_private.exam_room_choices(id),
  follow_up_enabled boolean not null default false,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create index exam_series_learner on academy_private.exam_series(learner_id, created_at desc);

create table academy_private.exam_attempts (
  id uuid primary key default gen_random_uuid(),
  series_id uuid not null references academy_private.exam_series(id) on delete cascade,
  learner_id uuid not null references academy_private.exam_learners(id) on delete cascade,
  started_by uuid not null references auth.users(id),
  grade text not null check (grade in ('ป.5', 'ป.6')),
  school_id uuid not null references academy_private.exam_schools(id),
  room_choice_id uuid not null references academy_private.exam_room_choices(id),
  phase text not null check (phase in ('before', 'after')),
  status text not null default 'in_progress' check (status in ('in_progress', 'submitted', 'expired')),
  started_at timestamptz not null default now(),
  deadline_at timestamptz not null,
  submitted_at timestamptz,
  total_questions integer not null default 0 check (total_questions >= 0),
  correct_questions integer not null default 0 check (correct_questions >= 0 and correct_questions <= total_questions),
  unique (id, learner_id)
);

create index exam_attempts_learner on academy_private.exam_attempts(learner_id, started_at desc);
create unique index exam_attempts_active_phase on academy_private.exam_attempts(learner_id, phase)
  where status = 'in_progress';

create table academy_private.exam_attempt_sets (
  attempt_id uuid not null references academy_private.exam_attempts(id) on delete cascade,
  set_id uuid not null references academy_private.exam_question_sets(id),
  primary key (attempt_id, set_id)
);

create table academy_private.exam_attempt_items (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references academy_private.exam_attempts(id) on delete cascade,
  question_version_id uuid not null references academy_private.exam_question_versions(id),
  position smallint not null check (position > 0),
  response jsonb,
  is_flagged boolean not null default false,
  is_correct boolean not null default false,
  unique (attempt_id, position),
  unique (attempt_id, question_version_id)
);

create index exam_attempt_items_attempt on academy_private.exam_attempt_items(attempt_id, position);

create table academy_private.exam_priorities (
  attempt_id uuid not null references academy_private.exam_attempts(id) on delete cascade,
  skill_code text not null,
  rank smallint not null check (rank between 1 and 3),
  selected_by uuid not null references auth.users(id),
  selected_at timestamptz not null default now(),
  primary key (attempt_id, skill_code),
  unique (attempt_id, rank)
);

revoke all on all tables in schema academy_private from public, anon, authenticated;
revoke all on all sequences in schema academy_private from public, anon, authenticated;
alter table academy_private.exam_schools enable row level security;
alter table academy_private.exam_room_choices enable row level security;
alter table academy_private.exam_learners enable row level security;
alter table academy_private.exam_learner_accounts enable row level security;
alter table academy_private.exam_staff enable row level security;
alter table academy_private.exam_tutor_assignments enable row level security;
alter table academy_private.exam_question_sets enable row level security;
alter table academy_private.exam_question_versions enable row level security;
alter table academy_private.exam_set_items enable row level security;
alter table academy_private.exam_series enable row level security;
alter table academy_private.exam_attempts enable row level security;
alter table academy_private.exam_attempt_sets enable row level security;
alter table academy_private.exam_attempt_items enable row level security;
alter table academy_private.exam_priorities enable row level security;

insert into academy_private.exam_schools(id, code, label, active) values
  ('d1000000-0000-7000-8000-000000000001', 'saraburi-wittayakhom', 'โรงเรียนสระบุรีวิทยาคม', true);

insert into academy_private.exam_room_choices(id, school_id, code, label, active, requires_staff_confirmation) values
  ('d2000000-0000-7000-8000-000000000001', 'd1000000-0000-7000-8000-000000000001', 'general', 'ห้องเรียนทั่วไป', true, true),
  ('d2000000-0000-7000-8000-000000000002', 'd1000000-0000-7000-8000-000000000001', 'special_unspecified', 'ห้องเรียนพิเศษ (ยืนยันประเภทกับครู)', true, true),
  ('d2000000-0000-7000-8000-000000000003', 'd1000000-0000-7000-8000-000000000001', 'undecided', 'ยังไม่แน่ใจ', true, true);

insert into academy_private.exam_question_sets(id, set_code, title, grade, scope, phase, pair_code, duration_minutes, review_status, is_sample) values
  ('d3000000-0000-7000-8000-000000000001', 'sample-central-p5-before', 'ตัวอย่างแบบวัดกลาง ป.5 ก่อนเรียน', 'ป.5', 'central', 'before', 'central-p5', 60, 'draft', true),
  ('d3000000-0000-7000-8000-000000000002', 'sample-central-p5-after', 'ตัวอย่างแบบวัดกลาง ป.5 หลังเรียน', 'ป.5', 'central', 'after', 'central-p5', 60, 'draft', true),
  ('d3000000-0000-7000-8000-000000000003', 'sample-central-p6-before', 'ตัวอย่างแบบวัดกลาง ป.6 ก่อนเรียน', 'ป.6', 'central', 'before', 'central-p6', 60, 'draft', true),
  ('d3000000-0000-7000-8000-000000000004', 'sample-central-p6-after', 'ตัวอย่างแบบวัดกลาง ป.6 หลังเรียน', 'ป.6', 'central', 'after', 'central-p6', 60, 'draft', true);

insert into academy_private.exam_question_versions
  (id, question_id, version, collection, grade, subject_code, topic, skill_code, skill_label, difficulty,
   question_type, prompt, options, correct_answer, explanation, estimated_seconds, curriculum_ref, source, copyright_status, review_status)
values
  ('d5000000-0000-7000-8000-000000000001','d4000000-0000-7000-8000-000000000001',1,'sample','ป.5','math','การหารจำนวนเท่า ๆ กัน','math.equal_sharing','แบ่งจำนวนเท่า ๆ กัน',1,'multiple_choice',
   '{"question":"มีดินสอ 24 แท่ง แบ่งให้เพื่อน 6 คนเท่า ๆ กัน แต่ละคนได้กี่แท่ง?"}',
   '[{"id":"a","text":"3 แท่ง"},{"id":"b","text":"4 แท่ง"},{"id":"c","text":"5 แท่ง"},{"id":"d","text":"6 แท่ง"}]',
   '{"option_id":"b"}','หารจำนวนสิ่งของทั้งหมดด้วยจำนวนคน: 24 ÷ 6 = 4',75,'','โจทย์ตัวอย่างแต่งใหม่โดย Jaixora Academy เพื่อสาธิตระบบ ไม่ใช่ข้อสอบโรงเรียน','owner_authored','draft'),
  ('d5000000-0000-7000-8000-000000000002','d4000000-0000-7000-8000-000000000002',1,'sample','ป.5','science','การสังเกตและเปรียบเทียบ','science.compare_observations','เปรียบเทียบผลจากการสังเกต',1,'true_false',
   '{"question":"ต้นถั่วที่ได้รับน้ำสม่ำเสมอมีใบเพิ่มขึ้น ส่วนอีกต้นไม่ได้รับน้ำ ข้อสรุปที่ยุติธรรมควรอาศัยการสังเกตหลายวัน"}',
   '[]','{"value":true}','การสังเกตต่อเนื่องช่วยลดการสรุปจากเหตุการณ์ครั้งเดียว',90,'','โจทย์ตัวอย่างแต่งใหม่โดย Jaixora Academy เพื่อสาธิตระบบ ไม่ใช่ข้อสอบโรงเรียน','owner_authored','draft'),
  ('d5000000-0000-7000-8000-000000000003','d4000000-0000-7000-8000-000000000003',1,'sample','ป.5','thai','ใจความสำคัญ','thai.main_idea','จับใจความสำคัญจากข้อความ',1,'reading_comprehension',
   '{"passage":"ฝนช่วยรดน้ำต้นไม้ในสวนทุกเช้า เมื่อมีดอกบาน เธอสังเกตเห็นผึ้งบินมาหาน้ำหวาน","question":"ข้อความนี้กล่าวถึงเรื่องใดเป็นสำคัญ?"}',
   '[{"id":"a","text":"การดูแลสวนและสิ่งที่เกิดขึ้นเมื่อดอกไม้บาน"},{"id":"b","text":"การเดินทางของฝน"},{"id":"c","text":"ชนิดของเครื่องมือทำสวน"},{"id":"d","text":"สภาพอากาศในฤดูหนาว"}]',
   '{"option_id":"a"}','ใจความหลักคือการดูแลสวนและเหตุการณ์ที่ตามมา',100,'','โจทย์ตัวอย่างแต่งใหม่โดย Jaixora Academy เพื่อสาธิตระบบ ไม่ใช่ข้อสอบโรงเรียน','owner_authored','draft'),
  ('d5000000-0000-7000-8000-000000000004','d4000000-0000-7000-8000-000000000004',1,'sample','ป.5','english','Context clues','english.context_clues','เดาความหมายจากคำรอบข้าง',1,'multiple_choice',
   '{"question":"Mina was thirsty, so she drank a glass of water. What does thirsty mean?"}',
   '[{"id":"a","text":"ต้องการน้ำ"},{"id":"b","text":"ง่วงนอน"},{"id":"c","text":"กำลังวิ่ง"},{"id":"d","text":"รู้สึกหนาว"}]',
   '{"option_id":"a"}','The sentence links being thirsty with drinking water.',75,'','โจทย์ตัวอย่างแต่งใหม่โดย Jaixora Academy เพื่อสาธิตระบบ ไม่ใช่ข้อสอบโรงเรียน','owner_authored','draft'),
  ('d5000000-0000-7000-8000-000000000005','d4000000-0000-7000-8000-000000000005',1,'sample','ป.5','math','การคูณและการประมาณ','math.equal_sharing','แบ่งจำนวนเท่า ๆ กัน',2,'multiple_choice',
   '{"question":"ลูกปัด 35 เม็ด แบ่งใส่ถุง 5 ถุงเท่า ๆ กัน แต่ละถุงมีลูกปัดกี่เม็ด?"}',
   '[{"id":"a","text":"5 เม็ด"},{"id":"b","text":"6 เม็ด"},{"id":"c","text":"7 เม็ด"},{"id":"d","text":"8 เม็ด"}]',
   '{"option_id":"c"}','35 ÷ 5 = 7',75,'','โจทย์ตัวอย่างแต่งใหม่โดย Jaixora Academy เพื่อสาธิตระบบ ไม่ใช่ข้อสอบโรงเรียน','owner_authored','draft'),
  ('d5000000-0000-7000-8000-000000000006','d4000000-0000-7000-8000-000000000006',1,'sample','ป.5','science','การสังเกตและเปรียบเทียบ','science.compare_observations','เปรียบเทียบผลจากการสังเกต',2,'multiple_choice',
   '{"question":"นักเรียนต้องการเปรียบเทียบว่ากระดาษชนิดใดดูดซับน้ำได้มากกว่า ควรทำอย่างไร?"}',
   '[{"id":"a","text":"ใช้กระดาษแต่ละชนิดขนาดเท่ากันและหยดน้ำปริมาณเท่ากัน"},{"id":"b","text":"ใช้กระดาษคนละขนาดและหยดน้ำไม่เท่ากัน"},{"id":"c","text":"เลือกดูจากสีของกระดาษ"},{"id":"d","text":"ถามเพื่อนเพียงคนเดียว"}]',
   '{"option_id":"a"}','ควรควบคุมขนาดกระดาษและปริมาณน้ำให้เหมือนกันเพื่อเปรียบเทียบ',110,'','โจทย์ตัวอย่างแต่งใหม่โดย Jaixora Academy เพื่อสาธิตระบบ ไม่ใช่ข้อสอบโรงเรียน','owner_authored','draft'),
  ('d5000000-0000-7000-8000-000000000007','d4000000-0000-7000-8000-000000000007',1,'sample','ป.5','thai','ใจความสำคัญ','thai.main_idea','จับใจความสำคัญจากข้อความ',2,'reading_comprehension',
   '{"passage":"ชุมชนช่วยกันแยกขยะก่อนนำไปทิ้ง กระดาษและขวดที่ใช้ซ้ำได้ถูกส่งไปคัดแยก ทำให้มีขยะเหลือน้อยลง","question":"เหตุใดชุมชนจึงแยกขยะ?"}',
   '[{"id":"a","text":"เพื่อให้ขยะมีจำนวนมากขึ้น"},{"id":"b","text":"เพื่อคัดวัสดุที่ใช้ซ้ำได้และลดขยะ"},{"id":"c","text":"เพื่อเปลี่ยนสีของขวด"},{"id":"d","text":"เพื่อให้ทุกคนทิ้งขยะที่บ้าน"}]',
   '{"option_id":"b"}','ข้อความบอกว่าคัดวัสดุใช้ซ้ำและช่วยให้ขยะเหลือน้อยลง',100,'','โจทย์ตัวอย่างแต่งใหม่โดย Jaixora Academy เพื่อสาธิตระบบ ไม่ใช่ข้อสอบโรงเรียน','owner_authored','draft'),
  ('d5000000-0000-7000-8000-000000000008','d4000000-0000-7000-8000-000000000008',1,'sample','ป.5','english','Context clues','english.context_clues','เดาความหมายจากคำรอบข้าง',2,'reading_comprehension',
   '{"passage":"The path was slippery after the rain, so Ben walked slowly.","question":"What does slippery mean?"}',
   '[{"id":"a","text":"Easy to slide on"},{"id":"b","text":"Very loud"},{"id":"c","text":"Full of flowers"},{"id":"d","text":"Always dry"}]',
   '{"option_id":"a"}','The sentence says Ben walked slowly after rain because the path was slippery.',100,'','โจทย์ตัวอย่างแต่งใหม่โดย Jaixora Academy เพื่อสาธิตระบบ ไม่ใช่ข้อสอบโรงเรียน','owner_authored','draft'),
  ('d5000000-0000-7000-8000-000000000009','d4000000-0000-7000-8000-000000000009',1,'sample','ป.6','math','เศษส่วนของจำนวน','math.equal_sharing','แบ่งจำนวนเท่า ๆ กัน',2,'multiple_choice',
   '{"question":"น้ำผลไม้ 3 ลิตรแบ่งใส่ขวดเท่า ๆ กัน 6 ขวด แต่ละขวดมีน้ำผลไม้กี่ลิตร?"}',
   '[{"id":"a","text":"1/3 ลิตร"},{"id":"b","text":"1/2 ลิตร"},{"id":"c","text":"2/3 ลิตร"},{"id":"d","text":"3/4 ลิตร"}]',
   '{"option_id":"b"}','3 ÷ 6 = 1/2 ลิตรต่อขวด',90,'','โจทย์ตัวอย่างแต่งใหม่โดย Jaixora Academy เพื่อสาธิตระบบ ไม่ใช่ข้อสอบโรงเรียน','owner_authored','draft'),
  ('d5000000-0000-7000-8000-000000000010','d4000000-0000-7000-8000-000000000010',1,'sample','ป.6','science','การออกแบบการทดลอง','science.compare_observations','เปรียบเทียบผลจากการสังเกต',2,'true_false',
   '{"question":"ถ้าต้องการทดสอบผลของแสงต่อการเจริญของพืช ควรใช้พืชชนิดเดียวกันและให้น้ำเท่ากัน โดยเปลี่ยนเฉพาะปริมาณแสง"}',
   '[]','{"value":true}','การเปลี่ยนทีละปัจจัยช่วยให้พิจารณาผลของแสงได้ชัดขึ้น',100,'','โจทย์ตัวอย่างแต่งใหม่โดย Jaixora Academy เพื่อสาธิตระบบ ไม่ใช่ข้อสอบโรงเรียน','owner_authored','draft'),
  ('d5000000-0000-7000-8000-000000000011','d4000000-0000-7000-8000-000000000011',1,'sample','ป.6','thai','ใจความสำคัญ','thai.main_idea','จับใจความสำคัญจากข้อความ',2,'reading_comprehension',
   '{"passage":"ห้องสมุดโรงเรียนจัดมุมหนังสือหมุนเวียน นักเรียนสามารถนำหนังสือที่อ่านแล้วมาแลกกับเล่มใหม่ วิธีนี้ช่วยให้หนังสือหลายเล่มมีผู้อ่านมากขึ้น","question":"จุดประสงค์สำคัญของมุมหนังสือหมุนเวียนคืออะไร?"}',
   '[{"id":"a","text":"เพิ่มการแบ่งปันและการเข้าถึงหนังสือ"},{"id":"b","text":"ลดเวลาพักกลางวัน"},{"id":"c","text":"จำกัดจำนวนผู้ยืม"},{"id":"d","text":"เก็บหนังสือไว้ในห้องเดียว"}]',
   '{"option_id":"a"}','การแลกเปลี่ยนช่วยให้หนังสือถูกอ่านโดยนักเรียนมากขึ้น',110,'','โจทย์ตัวอย่างแต่งใหม่โดย Jaixora Academy เพื่อสาธิตระบบ ไม่ใช่ข้อสอบโรงเรียน','owner_authored','draft'),
  ('d5000000-0000-7000-8000-000000000012','d4000000-0000-7000-8000-000000000012',1,'sample','ป.6','english','Context clues','english.context_clues','เดาความหมายจากคำรอบข้าง',2,'multiple_choice',
   '{"question":"The glass is fragile, so please carry it carefully. What does fragile mean?"}',
   '[{"id":"a","text":"Easy to break"},{"id":"b","text":"Very heavy"},{"id":"c","text":"Made of paper"},{"id":"d","text":"Full of water"}]',
   '{"option_id":"a"}','The instruction to carry it carefully suggests it may break easily.',90,'','โจทย์ตัวอย่างแต่งใหม่โดย Jaixora Academy เพื่อสาธิตระบบ ไม่ใช่ข้อสอบโรงเรียน','owner_authored','draft'),
  ('d5000000-0000-7000-8000-000000000013','d4000000-0000-7000-8000-000000000013',1,'sample','ป.6','math','ร้อยละและการแบ่งจำนวน','math.equal_sharing','แบ่งจำนวนเท่า ๆ กัน',3,'multiple_choice',
   '{"question":"หนังสือราคา 240 บาทลดราคา 25% ราคาหลังลดเท่าไร?"}',
   '[{"id":"a","text":"160 บาท"},{"id":"b","text":"180 บาท"},{"id":"c","text":"200 บาท"},{"id":"d","text":"215 บาท"}]',
   '{"option_id":"b"}','25% ของ 240 คือ 60 บาท ดังนั้น 240 − 60 = 180 บาท',120,'','โจทย์ตัวอย่างแต่งใหม่โดย Jaixora Academy เพื่อสาธิตระบบ ไม่ใช่ข้อสอบโรงเรียน','owner_authored','draft'),
  ('d5000000-0000-7000-8000-000000000014','d4000000-0000-7000-8000-000000000014',1,'sample','ป.6','science','การออกแบบการทดลอง','science.compare_observations','เปรียบเทียบผลจากการสังเกต',3,'multiple_choice',
   '{"question":"ต้องการเปรียบเทียบการละลายของน้ำตาลในน้ำอุณหภูมิต่างกัน ควรควบคุมสิ่งใดให้เท่ากัน?"}',
   '[{"id":"a","text":"ชนิดและปริมาณน้ำตาล ปริมาณน้ำ และวิธีคน"},{"id":"b","text":"เปลี่ยนทั้งชนิดน้ำตาลและปริมาณน้ำ"},{"id":"c","text":"ใช้แก้วต่างขนาดและคนไม่เท่ากัน"},{"id":"d","text":"ไม่ต้องวัดอุณหภูมิ"}]',
   '{"option_id":"a"}','ควบคุมตัวแปรอื่นให้เหมือนกันเพื่อดูผลของอุณหภูมิ',120,'','โจทย์ตัวอย่างแต่งใหม่โดย Jaixora Academy เพื่อสาธิตระบบ ไม่ใช่ข้อสอบโรงเรียน','owner_authored','draft'),
  ('d5000000-0000-7000-8000-000000000015','d4000000-0000-7000-8000-000000000015',1,'sample','ป.6','thai','ใจความสำคัญ','thai.main_idea','จับใจความสำคัญจากข้อความ',3,'reading_comprehension',
   '{"passage":"โรงเรียนทดลองปลูกผักในภาชนะที่ใช้ซ้ำได้ นักเรียนบันทึกการเติบโตและแบ่งผลผลิตให้โรงอาหาร โครงการนี้ช่วยให้เรียนรู้ทั้งการดูแลพืชและการใช้ทรัพยากรอย่างคุ้มค่า","question":"ข้อความเน้นประโยชน์ใดของโครงการ?"}',
   '[{"id":"a","text":"ได้เรียนรู้การปลูกพืชและใช้ทรัพยากรคุ้มค่า"},{"id":"b","text":"ลดจำนวนวิชาเรียน"},{"id":"c","text":"สร้างภาชนะใหม่ทุกวัน"},{"id":"d","text":"ทำให้โรงอาหารปิดเร็วขึ้น"}]',
   '{"option_id":"a"}','ข้อความระบุการเรียนรู้เรื่องพืชและการใช้ทรัพยากรอย่างคุ้มค่า',120,'','โจทย์ตัวอย่างแต่งใหม่โดย Jaixora Academy เพื่อสาธิตระบบ ไม่ใช่ข้อสอบโรงเรียน','owner_authored','draft'),
  ('d5000000-0000-7000-8000-000000000016','d4000000-0000-7000-8000-000000000016',1,'sample','ป.6','english','Context clues','english.context_clues','เดาความหมายจากคำรอบข้าง',3,'reading_comprehension',
   '{"passage":"The instructions were concise, with only a few clear steps.","question":"What does concise mean?"}',
   '[{"id":"a","text":"Brief and clear"},{"id":"b","text":"Long and confusing"},{"id":"c","text":"Written in another language"},{"id":"d","text":"Missing all steps"}]',
   '{"option_id":"a"}','The phrase “only a few clear steps” explains concise.',110,'','โจทย์ตัวอย่างแต่งใหม่โดย Jaixora Academy เพื่อสาธิตระบบ ไม่ใช่ข้อสอบโรงเรียน','owner_authored','draft');

insert into academy_private.exam_set_items(set_id, question_version_id, position) values
  ('d3000000-0000-7000-8000-000000000001','d5000000-0000-7000-8000-000000000001',1),
  ('d3000000-0000-7000-8000-000000000001','d5000000-0000-7000-8000-000000000002',2),
  ('d3000000-0000-7000-8000-000000000001','d5000000-0000-7000-8000-000000000003',3),
  ('d3000000-0000-7000-8000-000000000001','d5000000-0000-7000-8000-000000000004',4),
  ('d3000000-0000-7000-8000-000000000002','d5000000-0000-7000-8000-000000000005',1),
  ('d3000000-0000-7000-8000-000000000002','d5000000-0000-7000-8000-000000000006',2),
  ('d3000000-0000-7000-8000-000000000002','d5000000-0000-7000-8000-000000000007',3),
  ('d3000000-0000-7000-8000-000000000002','d5000000-0000-7000-8000-000000000008',4),
  ('d3000000-0000-7000-8000-000000000003','d5000000-0000-7000-8000-000000000009',1),
  ('d3000000-0000-7000-8000-000000000003','d5000000-0000-7000-8000-000000000010',2),
  ('d3000000-0000-7000-8000-000000000003','d5000000-0000-7000-8000-000000000011',3),
  ('d3000000-0000-7000-8000-000000000003','d5000000-0000-7000-8000-000000000012',4),
  ('d3000000-0000-7000-8000-000000000004','d5000000-0000-7000-8000-000000000013',1),
  ('d3000000-0000-7000-8000-000000000004','d5000000-0000-7000-8000-000000000014',2),
  ('d3000000-0000-7000-8000-000000000004','d5000000-0000-7000-8000-000000000015',3),
  ('d3000000-0000-7000-8000-000000000004','d5000000-0000-7000-8000-000000000016',4);

create or replace function public.academy_is_exam_student()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from academy_private.exam_learner_accounts a
    join academy_private.exam_learners l on l.id = a.learner_id
    where a.user_id = (select auth.uid()) and a.relationship = 'student' and l.active
  )
$$;

create or replace function public.academy_is_exam_staff()
returns boolean language sql stable security definer set search_path = '' as $$
  select public.academy_is_staff() or exists (
    select 1 from academy_private.exam_staff s
    where s.user_id = (select auth.uid()) and s.active
  )
$$;

create or replace function academy_private.academy_can_review_learner(p_learner_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.academy_is_staff() or exists (
    select 1 from academy_private.exam_staff s
    join academy_private.exam_tutor_assignments a on a.tutor_user_id = s.user_id
    where s.user_id = (select auth.uid()) and s.active and s.role = 'tutor'
      and a.learner_id = p_learner_id
  )
$$;

create or replace function academy_private.academy_can_review_questions()
returns boolean language sql stable security definer set search_path = '' as $$
  select public.academy_is_staff() or exists (
    select 1 from academy_private.exam_staff s
    where s.user_id = (select auth.uid()) and s.active and s.can_review_questions
  )
$$;

create or replace function public.academy_exam_targets()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'schools', coalesce((
      select jsonb_agg(jsonb_build_object('id', s.id, 'label', s.label) order by s.label)
      from academy_private.exam_schools s where s.active
    ), '[]'::jsonb),
    'roomChoices', coalesce((
      select jsonb_agg(jsonb_build_object('id', r.id, 'schoolId', r.school_id, 'label', r.label,
        'requiresConfirmation', r.requires_staff_confirmation) order by r.label)
      from academy_private.exam_room_choices r where r.active
    ), '[]'::jsonb)
  )
$$;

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
  if p_grade not in ('ป.5', 'ป.6') or p_phase not in ('before', 'after') then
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
        'prompt', q.prompt, 'options', q.options, 'imageAssetPath', q.image_asset_path,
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
    and a.deadline_at > now() and x.user_id = (select auth.uid()) and x.relationship = 'student';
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

create or replace function public.academy_exam_flag(p_attempt_id uuid, p_item_id uuid, p_flagged boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  update academy_private.exam_attempt_items i set is_flagged = p_flagged
  from academy_private.exam_attempts a, academy_private.exam_learner_accounts x
  where i.id = p_item_id and i.attempt_id = a.id and a.id = p_attempt_id and a.status = 'in_progress'
    and a.deadline_at > now()
    and x.learner_id = a.learner_id and x.user_id = (select auth.uid()) and x.relationship = 'student';
  if not found then raise insufficient_privilege using message = 'attempt_or_item_not_available'; end if;
  return true;
end
$$;

create or replace function public.academy_exam_submit(p_attempt_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_learner uuid; v_total integer; v_correct integer;
begin
  update academy_private.exam_attempts a set status = 'expired'
  where a.id = p_attempt_id and a.status = 'in_progress' and a.deadline_at <= now()
    and exists (select 1 from academy_private.exam_learner_accounts x
      where x.learner_id = a.learner_id and x.user_id = (select auth.uid()) and x.relationship = 'student');
  select a.learner_id into v_learner from academy_private.exam_attempts a
  join academy_private.exam_learner_accounts x on x.learner_id = a.learner_id
  where a.id = p_attempt_id and a.status = 'in_progress'
    and a.deadline_at > now()
    and x.user_id = (select auth.uid()) and x.relationship = 'student'
  for update of a;
  if v_learner is null then raise insufficient_privilege using message = 'attempt_not_available'; end if;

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
  update academy_private.exam_attempts set status = 'submitted', submitted_at = now(),
    total_questions = v_total, correct_questions = v_correct
  where id = p_attempt_id;
  update academy_private.exam_learners set retention_expires_at = greatest(retention_expires_at, now() + interval '365 days')
    where id = v_learner;
  return public.academy_exam_student_result(p_attempt_id);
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

create or replace function public.academy_exam_teacher_attempts(p_limit integer default 50)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_result jsonb;
begin
  if not public.academy_is_exam_staff() then raise insufficient_privilege; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'attemptId', a.id, 'seriesId', a.series_id, 'learnerId', l.id, 'nickname', l.nickname,
    'grade', a.grade, 'school', s.label, 'room', r.label, 'phase', a.phase,
    'status', a.status, 'submittedAt', a.submitted_at, 'totalQuestions', a.total_questions,
    'correctQuestions', a.correct_questions
  ) order by a.started_at desc), '[]'::jsonb) into v_result
  from (
    select x.* from academy_private.exam_attempts x
    where public.academy_is_staff() or academy_private.academy_can_review_learner(x.learner_id)
    order by x.started_at desc limit greatest(1, least(coalesce(p_limit, 50), 100))
  ) a
  join academy_private.exam_learners l on l.id = a.learner_id
  join academy_private.exam_schools s on s.id = a.school_id
  join academy_private.exam_room_choices r on r.id = a.room_choice_id;
  return v_result;
end
$$;

create or replace function public.academy_exam_teacher_report(p_attempt_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_result jsonb;
begin
  select jsonb_build_object(
    'attempt', jsonb_build_object('attemptId', a.id, 'seriesId', a.series_id,
      'learnerId', l.id, 'nickname', l.nickname, 'grade', a.grade, 'phase', a.phase,
      'school', s.label, 'room', r.label, 'status', a.status, 'totalQuestions', a.total_questions,
      'correctQuestions', a.correct_questions),
    'skills', coalesce((
      select jsonb_agg(jsonb_build_object('subject', x.subject_code, 'skillCode', x.skill_code,
        'skillLabel', x.skill_label, 'topic', x.topic, 'itemCount', x.item_count,
        'correctCount', x.correct_count, 'accuracy', round(100.0 * x.correct_count / nullif(x.item_count, 0), 1),
        'confidence', case when x.item_count >= 3 then 'ข้อมูลเพียงพอสำหรับทบทวน' else 'ควรเช็กเพิ่ม' end,
        'recommendedPriority', x.priority) order by x.priority)
      from (
        select grouped.*, row_number() over (order by (grouped.correct_count::numeric / nullif(grouped.item_count,0)), grouped.skill_code) as priority
        from (
          select q.subject_code, q.skill_code, min(q.skill_label) as skill_label, min(q.topic) as topic,
            count(*)::integer as item_count, count(*) filter (where i.is_correct)::integer as correct_count
          from academy_private.exam_attempt_items i
          join academy_private.exam_question_versions q on q.id = i.question_version_id
          where i.attempt_id = a.id group by q.subject_code, q.skill_code
        ) grouped
      ) x
    ), '[]'::jsonb),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object('position', i.position, 'subject', q.subject_code,
        'topic', q.topic, 'skillCode', q.skill_code, 'skillLabel', q.skill_label,
        'type', q.question_type, 'prompt', q.prompt, 'options', q.options,
        'response', i.response, 'correctAnswer', q.correct_answer, 'explanation', q.explanation,
        'isCorrect', i.is_correct, 'flagged', i.is_flagged) order by i.position)
      from academy_private.exam_attempt_items i
      join academy_private.exam_question_versions q on q.id = i.question_version_id
      where i.attempt_id = a.id
    ), '[]'::jsonb),
    'priorities', coalesce((
      select jsonb_agg(jsonb_build_object('skillCode', p.skill_code, 'rank', p.rank) order by p.rank)
      from academy_private.exam_priorities p where p.attempt_id = a.id
    ), '[]'::jsonb)
  ) into v_result
  from academy_private.exam_attempts a
  join academy_private.exam_learners l on l.id = a.learner_id
  join academy_private.exam_schools s on s.id = a.school_id
  join academy_private.exam_room_choices r on r.id = a.room_choice_id
  where a.id = p_attempt_id and a.status = 'submitted'
    and academy_private.academy_can_review_learner(a.learner_id);
  if v_result is null then raise insufficient_privilege using message = 'teacher_report_not_available'; end if;
  return v_result;
end
$$;

create or replace function public.academy_exam_save_priorities(p_attempt_id uuid, p_skill_codes text[])
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_learner uuid; v_codes text[]; v_count integer;
begin
  select learner_id into v_learner from academy_private.exam_attempts
  where id = p_attempt_id and status = 'submitted';
  if v_learner is null or not academy_private.academy_can_review_learner(v_learner) then
    raise insufficient_privilege using message = 'teacher_report_not_available';
  end if;
  select coalesce(array_agg(code order by rank), '{}'::text[]), count(*) into v_codes, v_count
  from (
    select distinct code, min(ord) as rank from unnest(coalesce(p_skill_codes, '{}'::text[])) with ordinality x(code, ord)
    group by code
  ) selected;
  if v_count <> 3 then raise exception 'exactly_three_priority_skills_required'; end if;
  if exists (
    select 1 from unnest(v_codes) code
    where not exists (select 1 from academy_private.exam_attempt_items i
      join academy_private.exam_question_versions q on q.id = i.question_version_id
      where i.attempt_id = p_attempt_id and q.skill_code = code)
  ) then raise exception 'skill_not_in_attempt'; end if;
  delete from academy_private.exam_priorities where attempt_id = p_attempt_id;
  insert into academy_private.exam_priorities(attempt_id, skill_code, rank, selected_by)
    select p_attempt_id, code, ord::smallint, (select auth.uid())
    from unnest(v_codes) with ordinality x(code, ord);
  return true;
end
$$;

create or replace function public.academy_exam_enable_followup(p_series_id uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_learner uuid;
begin
  select learner_id into v_learner from academy_private.exam_series where id = p_series_id;
  if v_learner is null or not academy_private.academy_can_review_learner(v_learner) then
    raise insufficient_privilege using message = 'teacher_series_not_available';
  end if;
  if not exists (select 1 from academy_private.exam_attempts where series_id = p_series_id and phase = 'before' and status = 'submitted') then
    raise exception 'before_assessment_required';
  end if;
  update academy_private.exam_series set follow_up_enabled = true where id = p_series_id;
  insert into academy_private.audit(actor, event, record_id)
  values ((select auth.uid()), 'exam_followup_enabled', p_series_id);
  return true;
end
$$;

create or replace function public.academy_exam_compare(p_series_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_learner uuid; v_before uuid; v_after uuid; v_result jsonb; v_overlap boolean;
begin
  select learner_id into v_learner from academy_private.exam_series where id = p_series_id;
  if v_learner is null or not academy_private.academy_can_review_learner(v_learner) then
    raise insufficient_privilege using message = 'teacher_series_not_available';
  end if;
  select id into v_before from academy_private.exam_attempts
    where series_id = p_series_id and phase = 'before' and status = 'submitted' order by submitted_at desc limit 1;
  select id into v_after from academy_private.exam_attempts
    where series_id = p_series_id and phase = 'after' and status = 'submitted' order by submitted_at desc limit 1;
  if v_before is null or v_after is null then raise exception 'both_assessments_required'; end if;
  select exists (
    select 1 from academy_private.exam_attempt_items bi
    join academy_private.exam_question_versions bq on bq.id = bi.question_version_id
    join academy_private.exam_attempt_items ai on ai.attempt_id = v_after
    join academy_private.exam_question_versions aq on aq.id = ai.question_version_id and aq.question_id = bq.question_id
    where bi.attempt_id = v_before
  ) into v_overlap;
  select jsonb_build_object('seriesId', p_series_id, 'beforeAttemptId', v_before, 'afterAttemptId', v_after,
    'skills', coalesce(jsonb_agg(jsonb_build_object('subject', coalesce(b.subject_code, p.subject_code),
      'skillCode', coalesce(b.skill_code, p.skill_code), 'skillLabel', coalesce(b.skill_label, p.skill_label),
      'beforeCount', coalesce(b.item_count, 0), 'afterCount', coalesce(p.item_count, 0),
      'beforeAccuracy', case when b.item_count > 0 then round(100.0 * b.correct_count / b.item_count, 1) end,
      'afterAccuracy', case when p.item_count > 0 then round(100.0 * p.correct_count / p.item_count, 1) end,
      'changePoints', case when coalesce(b.item_count, 0) >= 3 and coalesce(p.item_count, 0) >= 3 and not v_overlap
        then round(100.0 * p.correct_count / p.item_count - 100.0 * b.correct_count / b.item_count, 1) end,
      'status', case when coalesce(b.item_count, 0) >= 3 and coalesce(p.item_count, 0) >= 3 and not v_overlap
        then 'เปรียบเทียบได้' else 'ควรเช็กเพิ่ม' end)
      order by coalesce(b.skill_code, p.skill_code)), '[]'::jsonb),
    'notice', 'เปรียบเทียบผลการทำโจทย์คนละชุดที่จับคู่ทักษะ ไม่ได้ทำนายผลการสอบเข้า'
  ) into v_result
  from (
    select q.subject_code, q.skill_code, min(q.skill_label) skill_label,
      count(*)::integer item_count, count(*) filter (where i.is_correct)::integer correct_count
    from academy_private.exam_attempt_items i
    join academy_private.exam_question_versions q on q.id = i.question_version_id
    where i.attempt_id = v_before group by q.subject_code, q.skill_code
  ) b
  full join (
    select q.subject_code, q.skill_code, min(q.skill_label) skill_label,
      count(*)::integer item_count, count(*) filter (where i.is_correct)::integer correct_count
    from academy_private.exam_attempt_items i
    join academy_private.exam_question_versions q on q.id = i.question_version_id
    where i.attempt_id = v_after group by q.subject_code, q.skill_code
  ) p on p.skill_code = b.skill_code;
  return v_result;
end
$$;

create or replace function public.academy_exam_review_queue(p_limit integer default 50)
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
    'imageAssetPath', q.image_asset_path) order by q.created_at desc), '[]'::jsonb)
  into v_result from (
    select * from academy_private.exam_question_versions
    where review_status <> 'archived'
    order by created_at desc limit greatest(1, least(coalesce(p_limit, 50), 100))
  ) q;
  return v_result;
end
$$;

create or replace function public.academy_exam_review_question(p_question_id uuid, p_version smallint, p_action text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_status text; v_collection text; v_copyright text;
begin
  if not academy_private.academy_can_review_questions() then raise insufficient_privilege; end if;
  select review_status, collection, copyright_status into v_status, v_collection, v_copyright
  from academy_private.exam_question_versions where question_id = p_question_id and version = p_version
  for update;
  if v_status is null then raise exception 'question_not_found'; end if;
  if p_action = 'review' and v_status = 'draft' then v_status := 'review';
  elsif p_action = 'approve' and v_status = 'review' then v_status := 'approved';
  elsif p_action = 'publish' and v_status = 'approved' and v_collection = 'ready'
    and v_copyright in ('owner_authored', 'licensed', 'public_domain') and public.academy_is_staff() then v_status := 'published';
  elsif p_action = 'archive' and v_status = 'published' and public.academy_is_staff() then v_status := 'archived';
  else raise exception 'invalid_question_review_transition'; end if;
  update academy_private.exam_question_versions set review_status = v_status,
    reviewed_by = (select auth.uid()), reviewed_at = now()
  where question_id = p_question_id and version = p_version;
  insert into academy_private.audit(actor, event) values ((select auth.uid()), 'exam_question_' || p_action);
  return true;
end
$$;

create or replace function public.academy_exam_review_sets(p_limit integer default 50)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_result jsonb;
begin
  if not academy_private.academy_can_review_questions() then raise insufficient_privilege; end if;
  select coalesce(jsonb_agg(jsonb_build_object('setId', q.id, 'setCode', q.set_code,
    'title', q.title, 'grade', q.grade, 'scope', q.scope, 'school', s.label,
    'room', r.label, 'phase', q.phase, 'pairCode', q.pair_code, 'durationMinutes', q.duration_minutes,
    'reviewStatus', q.review_status, 'isSample', q.is_sample,
    'questionCount', stats.question_count, 'subjects', stats.subjects)
    order by q.created_at desc), '[]'::jsonb) into v_result
  from (
    select * from academy_private.exam_question_sets
    where review_status <> 'archived'
    order by created_at desc limit greatest(1, least(coalesce(p_limit, 50), 100))
  ) q
  left join academy_private.exam_schools s on s.id = q.school_id
  left join academy_private.exam_room_choices r on r.id = q.room_choice_id
  left join lateral (
    select count(*)::integer as question_count,
      coalesce(array_agg(distinct v.subject_code order by v.subject_code), '{}'::text[]) as subjects
    from academy_private.exam_set_items i
    join academy_private.exam_question_versions v on v.id = i.question_version_id
    where i.set_id = q.id
  ) stats on true;
  return v_result;
end
$$;

create or replace function public.academy_exam_review_set(p_set_id uuid, p_action text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_status text;
begin
  if not academy_private.academy_can_review_questions() then raise insufficient_privilege; end if;
  select review_status into v_status
  from academy_private.exam_question_sets where id = p_set_id for update;
  if v_status is null then raise exception 'set_not_found'; end if;
  if p_action = 'review' and v_status = 'draft' then v_status := 'review';
  elsif p_action = 'approve' and v_status = 'review' then
    if exists (
      select 1 from academy_private.exam_set_items i
      join academy_private.exam_question_versions q on q.id = i.question_version_id
      where i.set_id = p_set_id and q.review_status not in ('approved', 'published')
    ) then raise exception 'questions_need_review_first'; end if;
    v_status := 'approved';
  elsif p_action = 'archive' and v_status = 'published' and public.academy_is_staff() then v_status := 'archived';
  else raise exception 'invalid_set_review_transition'; end if;
  update academy_private.exam_question_sets set review_status = v_status,
    published_at = case when v_status = 'archived' then published_at else null end
  where id = p_set_id;
  insert into academy_private.audit(actor, event, record_id)
  values ((select auth.uid()), 'exam_set_' || p_action, p_set_id);
  return true;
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
  if v_count < 4 or (v_set.scope = 'central' and v_subjects <> 4) then raise exception 'set_content_incomplete'; end if;
  update academy_private.exam_question_sets set review_status = 'published', published_at = now() where id = p_set_id;
  insert into academy_private.audit(actor, event) values ((select auth.uid()), 'exam_set_published');
  return true;
end
$$;

create or replace function public.academy_exam_clone_sample_pair(
  p_source_set_id uuid,
  p_scope text,
  p_school_id uuid default null,
  p_room_choice_id uuid default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_source academy_private.exam_question_sets%rowtype;
  v_peer uuid;
  v_pair text := 'ready-' || replace(gen_random_uuid()::text, '-', '');
  v_before uuid := gen_random_uuid();
  v_after uuid := gen_random_uuid();
  v_new_version uuid;
  v_new_question uuid;
  v_item record;
  v_school text;
  v_room text;
  v_phase text;
  v_source_id uuid;
  v_target_id uuid;
begin
  if not academy_private.academy_can_review_questions() then raise insufficient_privilege; end if;
  if p_scope not in ('central', 'school_room') then raise exception 'invalid_set_scope'; end if;
  select * into v_source from academy_private.exam_question_sets
  where id = p_source_set_id and scope = 'central' and phase = 'before' and is_sample;
  if v_source.id is null then raise exception 'sample_source_not_available'; end if;
  select id into v_peer from academy_private.exam_question_sets
  where pair_code = v_source.pair_code and phase = 'after' and scope = 'central' and is_sample;
  if v_peer is null then raise exception 'sample_pair_not_available'; end if;
  if p_scope = 'central' and (p_school_id is not null or p_room_choice_id is not null) then
    raise exception 'central_set_must_not_have_school';
  end if;
  if p_scope = 'school_room' then
    select s.label, r.label into v_school, v_room
    from academy_private.exam_schools s join academy_private.exam_room_choices r on r.school_id = s.id
    where s.id = p_school_id and r.id = p_room_choice_id and s.active and r.active;
    if v_school is null then raise exception 'invalid_school_or_room'; end if;
  end if;

  insert into academy_private.exam_question_sets(
    set_code, title, grade, scope, school_id, room_choice_id, phase, pair_code,
    duration_minutes, review_status, is_sample
  ) values (
    v_pair || '-before',
    case when p_scope = 'central' then 'ร่างแบบวัดกลาง ' || v_source.grade || ' ก่อนเรียน'
      else 'ร่างชุดเสริม ' || v_source.grade || ' ก่อนเรียน · ' || v_school || ' · ' || v_room end,
    v_source.grade, p_scope, p_school_id, p_room_choice_id, 'before', v_pair,
    v_source.duration_minutes, 'draft', false
  ) returning id into v_before;
  insert into academy_private.exam_question_sets(
    set_code, title, grade, scope, school_id, room_choice_id, phase, pair_code,
    duration_minutes, review_status, is_sample
  ) values (
    v_pair || '-after',
    case when p_scope = 'central' then 'ร่างแบบวัดกลาง ' || v_source.grade || ' หลังเรียน'
      else 'ร่างชุดเสริม ' || v_source.grade || ' หลังเรียน · ' || v_school || ' · ' || v_room end,
    v_source.grade, p_scope, p_school_id, p_room_choice_id, 'after', v_pair,
    v_source.duration_minutes, 'draft', false
  ) returning id into v_after;

  foreach v_phase in array array['before', 'after'] loop
    v_source_id := case when v_phase = 'before' then v_source.id else v_peer end;
    v_target_id := case when v_phase = 'before' then v_before else v_after end;
    for v_item in
      select i.position, q.* from academy_private.exam_set_items i
      join academy_private.exam_question_versions q on q.id = i.question_version_id
      where i.set_id = v_source_id order by i.position
    loop
      v_new_question := gen_random_uuid();
      v_new_version := gen_random_uuid();
      insert into academy_private.exam_question_versions(
        id, question_id, version, collection, grade, subject_code, topic, skill_code,
        skill_label, difficulty, question_type, prompt, options, correct_answer,
        explanation, estimated_seconds, curriculum_ref, source, copyright_status,
        image_asset_path, review_status
      ) values (
        v_new_version, v_new_question, 1, 'ready', v_item.grade, v_item.subject_code,
        v_item.topic, v_item.skill_code, v_item.skill_label, v_item.difficulty,
        v_item.question_type, v_item.prompt, v_item.options, v_item.correct_answer,
        v_item.explanation, v_item.estimated_seconds, v_item.curriculum_ref,
        'สำเนาร่างจากตัวอย่างแต่งใหม่ ต้องตรวจคำถาม เฉลย แหล่งที่มา และสิทธิ์ก่อนเปิดใช้',
        v_item.copyright_status, v_item.image_asset_path, 'draft'
      );
      insert into academy_private.exam_set_items(set_id, question_version_id, position)
      values (v_target_id, v_new_version, v_item.position);
    end loop;
  end loop;
  insert into academy_private.audit(actor, event, record_id)
  values ((select auth.uid()), 'exam_sample_pair_cloned', v_before);
  return jsonb_build_object('pairCode', v_pair, 'beforeSetId', v_before, 'afterSetId', v_after);
end
$$;

create or replace function public.academy_exam_asset_allowed(p_attempt_id uuid, p_item_id uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare v_path text;
begin
  select q.image_asset_path into v_path
  from academy_private.exam_attempt_items i
  join academy_private.exam_attempts a on a.id = i.attempt_id
  join academy_private.exam_question_versions q on q.id = i.question_version_id
  join academy_private.exam_learner_accounts x on x.learner_id = a.learner_id
  where a.id = p_attempt_id and i.id = p_item_id and a.status = 'in_progress'
    and x.user_id = (select auth.uid()) and x.relationship = 'student';
  if v_path is null then raise insufficient_privilege using message = 'exam_asset_not_available'; end if;
  return v_path;
end
$$;

revoke all on function public.academy_is_exam_student(), public.academy_is_exam_staff(),
  public.academy_exam_start(uuid, uuid, text, text, uuid),
  public.academy_exam_question_items(uuid), public.academy_exam_save_answer(uuid, uuid, jsonb),
  public.academy_exam_flag(uuid, uuid, boolean), public.academy_exam_submit(uuid),
  public.academy_exam_student_result(uuid), public.academy_exam_teacher_attempts(integer),
  public.academy_exam_teacher_report(uuid), public.academy_exam_save_priorities(uuid, text[]),
  public.academy_exam_enable_followup(uuid), public.academy_exam_compare(uuid),
  public.academy_exam_review_queue(integer), public.academy_exam_review_question(uuid, smallint, text),
  public.academy_exam_review_sets(integer), public.academy_exam_review_set(uuid, text),
  public.academy_exam_publish_set(uuid), public.academy_exam_clone_sample_pair(uuid, text, uuid, uuid),
  public.academy_exam_asset_allowed(uuid, uuid)
from public, anon, authenticated;
revoke all on function public.academy_exam_targets() from public;
grant execute on function public.academy_exam_targets() to anon, authenticated;
grant execute on function public.academy_is_exam_student(), public.academy_is_exam_staff(),
  public.academy_exam_start(uuid, uuid, text, text, uuid),
  public.academy_exam_question_items(uuid), public.academy_exam_save_answer(uuid, uuid, jsonb),
  public.academy_exam_flag(uuid, uuid, boolean), public.academy_exam_submit(uuid),
  public.academy_exam_student_result(uuid), public.academy_exam_teacher_attempts(integer),
  public.academy_exam_teacher_report(uuid), public.academy_exam_save_priorities(uuid, text[]),
  public.academy_exam_enable_followup(uuid), public.academy_exam_compare(uuid),
  public.academy_exam_review_queue(integer), public.academy_exam_review_question(uuid, smallint, text),
  public.academy_exam_review_sets(integer), public.academy_exam_review_set(uuid, text),
  public.academy_exam_publish_set(uuid), public.academy_exam_clone_sample_pair(uuid, text, uuid, uuid),
  public.academy_exam_asset_allowed(uuid, uuid)
to authenticated;
create or replace function academy_private.retention() returns void language plpgsql security definer set search_path = '' as $$
begin
  with expired as (delete from public.academy_leads where expires_at <= now() returning id)
    insert into academy_private.audit(event, record_id) select 'expired', id from expired;
  delete from academy_private.limits where expires_at <= now();
  update academy_private.exam_attempts set status = 'expired'
    where status = 'in_progress' and deadline_at <= now();
  delete from academy_private.exam_attempts where submitted_at < now() - interval '365 days';
  delete from academy_private.exam_learners where retention_expires_at <= now();
  delete from academy_private.exam_series s where s.created_at < now() - interval '365 days'
    and not exists (select 1 from academy_private.exam_attempts a
      where a.series_id = s.id and coalesce(a.submitted_at, a.started_at) >= now() - interval '365 days');
  delete from academy_private.audit where occurred_at < now() - interval '365 days';
end
$$;

create or replace function public.academy_exam_delete_learner(p_learner_id uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null or not exists (
    select 1 from academy_private.exam_learners l
    where l.id = p_learner_id and l.guardian_user_id = (select auth.uid())
  ) then
    raise insufficient_privilege using message = 'guardian_profile_required';
  end if;
  insert into academy_private.audit(actor, event, record_id)
  values ((select auth.uid()), 'exam_learner_erased', p_learner_id);
  delete from academy_private.exam_learners where id = p_learner_id;
  return true;
end
$$;

revoke all on function public.academy_exam_delete_learner(uuid) from public, anon, authenticated;
grant execute on function public.academy_exam_delete_learner(uuid) to authenticated;

commit;
