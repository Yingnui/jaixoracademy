import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { after, describe, it } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
const db = new PGlite();
const readMigration = async (name) =>
  readFile(resolve(process.cwd(), "supabase/migrations/" + name), "utf8");
await db.exec(
  "create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls; create schema auth; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$; grant usage on schema auth to authenticated; create schema storage; create table storage.buckets(id text primary key, name text not null, public boolean not null, file_size_limit bigint, allowed_mime_types text[])",
);
for (const name of [
  "202612020001_academy_intake.sql",
  "202612020002_proposed_rates.sql",
  "202612020003_teacher_package_eligibility.sql",
  "202612020004_diagnostic_assessments.sql",
  "202612020005_tuition_policy.sql",
  "202612020006_exam_access_codes.sql",
  "202612030007_national_bank.sql",
])
  await db.exec(await readMigration(name));
after(async () => db.close());
describe("Academy database access boundaries", () => {
  it("limits anonymous access to published rates and denies lead reads or price writes", async () => {
    const count = await db.transaction(async (tx) => {
      await tx.exec("set local role anon");
      return (await tx.query("select count(*)::int as n from public.academy_prices")).rows[0].n;
    });
    assert.equal(count, 19);
    await assert.rejects(() =>
      db.transaction(async (tx) => {
        await tx.exec("set local role anon");
        await tx.query("select count(*) from public.academy_leads");
      }),
    );
    await assert.rejects(() =>
      db.transaction(async (tx) => {
        await tx.exec("set local role anon");
        await tx.query(
          "insert into public.academy_prices(code,label,kind,amount) values('forged','Forged','hour',1)",
        );
      }),
    );
  });
  it("admits an inquiry through the service-only function and is idempotent", async () => {
    const id = "019b0000-0000-7000-8000-000000000001";
    await assert.rejects(() =>
      db.transaction(async (tx) => {
        await tx.exec("set local role anon");
        await tx.query("select public.academy_intake($1,'{}','v','consent',null,null)", [id]);
      }),
    );
    await db.transaction(async (tx) => {
      await tx.exec("set local role service_role");
      await tx.query("select public.academy_intake($1,$2::jsonb,$3,$4,$5::jsonb,$6::jsonb)", [
        id,
        JSON.stringify({
          parent: "ผู้ปกครอง",
          phone: "0642425244",
          nickname: "ตัวอย่าง",
          grade: "ป.5",
        }),
        "intake-th-v1",
        "consent",
        JSON.stringify({}),
        JSON.stringify({ monthly: 0 }),
      ]);
      await tx.query("select public.academy_intake($1,$2::jsonb,$3,$4,$5::jsonb,$6::jsonb)", [
        id,
        JSON.stringify({ parent: "duplicate" }),
        "intake-th-v1",
        "consent",
        JSON.stringify({}),
        JSON.stringify({ monthly: 0 }),
      ]);
    });
    assert.equal(
      (await db.query("select count(*)::int as n from public.academy_leads")).rows[0].n,
      1,
    );
  });
  it("enforces per-key request limits and keeps the counter function private", async () => {
    await assert.rejects(() =>
      db.transaction(async (tx) => {
        await tx.exec("set local role anon");
        await tx.query("select public.academy_limit('blocked',2,600)");
      }),
    );
    const result = await db.transaction(async (tx) => {
      await tx.exec("set local role service_role");
      const calls = [];
      for (let i = 0; i < 3; i++)
        calls.push(
          (await tx.query("select public.academy_limit('test-key',2,600)")).rows[0].academy_limit,
        );
      return calls;
    });
    assert.deepEqual(result, [true, true, false]);
  });
  it("allows only staff to read all leads and audits status changes", async () => {
    const staff = "019b0000-0000-7000-8000-000000000002",
      other = "019b0000-0000-7000-8000-000000000003";
    await db.query("insert into auth.users(id) values($1),($2)", [staff, other]);
    await db.query(
      "insert into public.academy_leads(id,data,consent_version,consent_text) values($1,'{}','v','consent'),($2,'{}','v','consent')",
      [staff, other],
    );
    await db.query("insert into academy_private.staff(user_id,role) values($1,'admin')", [staff]);
    const visible = await db.transaction(async (tx) => {
      await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [staff]);
      await tx.exec("set local role authenticated");
      const rows = await tx.query("select id from public.academy_leads");
      assert.equal(rows.rows.length, 3);
      assert.deepEqual(
        rows.rows.map((row) => row.id).sort(),
        [staff, other, "019b0000-0000-7000-8000-000000000001"].sort(),
      );
      await tx.query("select public.academy_manage($1,'stage','Contacted')", [staff]);

      return (await tx.query("select stage from public.academy_leads where id=$1", [staff])).rows[0]
        .stage;
    });
    assert.equal(visible, "Contacted");
    assert.equal(
      (
        await db.query(
          "select count(*)::int as n from academy_private.audit where actor=$1 and event='stage'",
          [staff],
        )
      ).rows[0].n,
      1,
    );
    const denied = await db.transaction(async (tx) => {
      await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [other]);
      await tx.exec("set local role authenticated");
      return (await tx.query("select count(*)::int as n from public.academy_leads")).rows[0].n;
    });
    assert.equal(denied, 0);
    await assert.rejects(() =>
      db.transaction(async (tx) => {
        await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [other]);
        await tx.exec("set local role authenticated");
        await tx.query("select public.academy_manage($1,'stage','Active')", [other]);
      }),
    );
  });
  it("blocks quote approval while the home travel fee needs confirmation", async () => {
    const user = "019b0000-0000-7000-8000-000000000005",
      lead = "019b0000-0000-7000-8000-000000000004";
    await db.query("insert into auth.users(id) values($1)", [user]);
    await db.query("insert into academy_private.staff(user_id,role) values($1,'admin')", [user]);
    await db.query(
      "insert into public.academy_leads(id,data,consent_version,consent_text,quote) values($1,'{}','v','ok',$2::jsonb)",
      [lead, JSON.stringify({ travelPending: true })],
    );
    await assert.rejects(() =>
      db.transaction(async (tx) => {
        await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [user]);
        await tx.exec("set local role authenticated");
        await tx.query("select public.academy_manage($1,'approve','')", [lead]);
      }),
    );
  });

  it("keeps tuition policy data private and exposes only the safe server catalog", async () => {
    assert.equal(
      (await db.query("select count(*)::int as n from public.academy_prices")).rows[0].n,
      19,
      "the additive tuition policy migration must not alter published prices",
    );
    await assert.rejects(() =>
      db.transaction(async (tx) => {
        await tx.exec("set local role anon");
        await tx.query("select * from academy_private.tuition_policies");
      }),
    );
    await assert.rejects(() =>
      db.transaction(async (tx) => {
        await tx.exec("set local role authenticated");
        await tx.query("select * from academy_private.tuition_policies");
      }),
    );
    await assert.rejects(() =>
      db.transaction(async (tx) => {
        await tx.exec("set local role anon");
        await tx.query("select public.academy_tuition_catalog_v2()");
      }),
    );
    const catalog = await db.transaction(async (tx) => {
      await tx.exec("set local role service_role");
      return (await tx.query("select public.academy_tuition_catalog_v2() as value")).rows[0].value;
    });
    assert.equal(catalog.prices.length, 19);
    assert.equal(catalog.policy, null, "draft discounts and entitlements are not public");
    assert.equal(
      catalog.today,
      new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Bangkok",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date()),
    );
  });

  it("allows staff to save draft policy and restricts publication to super admins", async () => {
    const admin = "019b0000-0000-7000-8000-000000000020";
    const superAdmin = "019b0000-0000-7000-8000-000000000021";
    await db.query("insert into auth.users(id) values($1),($2)", [admin, superAdmin]);
    await db.query(
      "insert into academy_private.staff(user_id,role) values($1,'admin'),($2,'super_admin')",
      [admin, superAdmin],
    );
    const config = JSON.stringify({
      products: [],
      discounts: [],
      stacking: "additive",
      capBasisPoints: 2500,
      homeMinimumMinutes: 120,
    });
    const asUser = (user, action) =>
      db.transaction(async (tx) => {
        await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [user]);
        await tx.exec("set local role authenticated");
        return action(tx);
      });
    const adminView = await asUser(admin, (tx) =>
      tx.query("select public.academy_tuition_policy_admin() as value"),
    );
    assert.equal(adminView.rows[0].value.canPublish, false);
    await asUser(admin, (tx) =>
      tx.query("select public.academy_tuition_policy_save($1,$2::date,null,$3::jsonb)", [
        "integration-draft",
        "2026-12-02",
        config,
      ]),
    );
    assert.equal(
      (
        await db.query(
          "select status from academy_private.tuition_policies where version='integration-draft'",
        )
      ).rows[0].status,
      "draft",
    );
    await assert.rejects(() =>
      asUser(admin, (tx) =>
        tx.query("select public.academy_tuition_policy_publish('integration-draft')"),
      ),
    );
    await asUser(superAdmin, (tx) =>
      tx.query("select public.academy_tuition_policy_publish('integration-draft')"),
    );
    assert.equal(
      (
        await db.query(
          "select status from academy_private.tuition_policies where version='integration-draft'",
        )
      ).rows[0].status,
      "published",
    );
    assert.equal(
      (
        await db.query(
          "select count(*)::int as n from academy_private.audit where event='tuition_policy_published:integration-draft'",
        )
      ).rows[0].n,
      1,
    );
  });

  it("runs the student-to-teacher assessment flow without exposing keys or another learner's results", async () => {
    const student = "019b0000-0000-7000-8000-000000000010";
    const otherStudent = "019b0000-0000-7000-8000-000000000011";
    const tutor = "019b0000-0000-7000-8000-000000000012";
    const guardian = "019b0000-0000-7000-8000-000000000015";
    const admin = "019b0000-0000-7000-8000-000000000016";
    const learner = "019b0000-0000-7000-8000-000000000013";
    const otherLearner = "019b0000-0000-7000-8000-000000000014";
    const school = "d1000000-0000-7000-8000-000000000001";
    const room = "d2000000-0000-7000-8000-000000000001";
    const beforeCentral = "e3000000-0000-7000-8000-000000000001";
    const afterCentral = "e3000000-0000-7000-8000-000000000002";
    const beforeRoom = "e3000000-0000-7000-8000-000000000003";
    const afterRoom = "e3000000-0000-7000-8000-000000000004";
    const asUser = (user, action) =>
      db.transaction(async (tx) => {
        await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [user]);
        await tx.exec("set local role authenticated");
        return action(tx);
      });
    await db.query("insert into auth.users(id) values($1),($2),($3),($4),($5)", [
      student,
      otherStudent,
      tutor,
      guardian,
      admin,
    ]);
    await db.query("insert into academy_private.staff(user_id,role) values($1,'admin')", [admin]);
    await db.query(
      "insert into academy_private.exam_learners(id,guardian_user_id,nickname,current_grade) values($1,$2,'น้องทดสอบ','ป.5'),($3,$4,'นักเรียนอีกคน','ป.5')",
      [learner, guardian, otherLearner, guardian],
    );
    await db.query(
      "insert into academy_private.exam_learner_accounts(user_id,learner_id,relationship) values($1,$2,'student'),($3,$4,'student')",
      [student, learner, otherStudent, otherLearner],
    );
    await db.query(
      "insert into academy_private.exam_staff(user_id,role,active,can_review_questions) values($1,'tutor',true,true)",
      [tutor],
    );
    await db.query(
      "insert into academy_private.exam_tutor_assignments(tutor_user_id,learner_id) values($1,$2)",
      [tutor, learner],
    );
    const firstCodeHash = "a".repeat(64);
    const followUpCodeHash = "b".repeat(64);
    const issued = await asUser(admin, (tx) =>
      tx.query(
        "select public.academy_exam_issue_access_code($1,'pilot-2570',7::smallint) as result",
        [firstCodeHash],
      ),
    );
    assert.ok(issued.rows[0].result.id);
    assert.equal(issued.rows[0].result.campaignCode, "pilot-2570");
    await assert.rejects(() =>
      asUser(student, (tx) =>
        tx.query("select public.academy_exam_issue_access_code($1,'pilot-2570',7::smallint)", [
          "c".repeat(64),
        ]),
      ),
    );
    await assert.rejects(() =>
      db.transaction(async (tx) => {
        await tx.exec("set local role anon");
        await tx.query("select * from academy_private.exam_access_codes");
      }),
    );
    const reviewQueue = await asUser(tutor, (tx) =>
      tx.query("select public.academy_exam_review_queue(50) as result"),
    );
    assert.equal(reviewQueue.rows[0].result.length, 16);
    assert.equal(reviewQueue.rows[0].result[0].collection, "sample");
    assert.equal("correctAnswer" in reviewQueue.rows[0].result[0], true);
    await assert.rejects(() =>
      asUser(student, (tx) => tx.query("select public.academy_exam_review_queue(50)")),
    );
    await asUser(tutor, (tx) =>
      tx.query("select public.academy_exam_review_question($1::uuid,1::smallint,'review'::text)", [
        "d4000000-0000-7000-8000-000000000001",
      ]),
    );
    await asUser(tutor, (tx) =>
      tx.query("select public.academy_exam_review_question($1::uuid,1::smallint,'approve'::text)", [
        "d4000000-0000-7000-8000-000000000001",
      ]),
    );
    await assert.rejects(() =>
      asUser(tutor, (tx) =>
        tx.query(
          "select public.academy_exam_review_question($1::uuid,1::smallint,'publish'::text)",
          ["d4000000-0000-7000-8000-000000000001"],
        ),
      ),
    );
    const reviewSets = await asUser(tutor, (tx) =>
      tx.query("select public.academy_exam_review_sets(50) as result"),
    );
    assert.equal(reviewSets.rows[0].result.length, 4);
    await asUser(tutor, (tx) =>
      tx.query("select public.academy_exam_review_set($1::uuid,'review'::text)", [
        "d3000000-0000-7000-8000-000000000001",
      ]),
    );
    await assert.rejects(() =>
      asUser(tutor, (tx) =>
        tx.query("select public.academy_exam_review_set($1::uuid,'approve'::text)", [
          "d3000000-0000-7000-8000-000000000001",
        ]),
      ),
    );
    await assert.rejects(() =>
      asUser(student, (tx) =>
        tx.query(
          "select public.academy_exam_clone_sample_pair($1::uuid,'central'::text,null,null)",
          ["d3000000-0000-7000-8000-000000000001"],
        ),
      ),
    );
    const cloned = await asUser(tutor, (tx) =>
      tx.query(
        "select public.academy_exam_clone_sample_pair($1::uuid,'school_room'::text,$2::uuid,$3::uuid) as result",
        ["d3000000-0000-7000-8000-000000000001", school, room],
      ),
    );
    const pair = cloned.rows[0].result;
    assert.ok(pair.beforeSetId && pair.afterSetId && pair.pairCode.startsWith("ready-"));
    assert.equal(
      (
        await db.query(
          "select count(*)::int as n from academy_private.exam_set_items where set_id = any($1::uuid[])",
          [[pair.beforeSetId, pair.afterSetId]],
        )
      ).rows[0].n,
      8,
    );
    assert.equal(
      (
        await db.query(
          "select count(*)::int as n from academy_private.exam_question_versions q join academy_private.exam_set_items i on i.question_version_id=q.id where i.set_id = any($1::uuid[]) and q.collection='ready' and q.review_status='draft'",
          [[pair.beforeSetId, pair.afterSetId]],
        )
      ).rows[0].n,
      8,
    );
    await assert.rejects(() =>
      asUser(student, (tx) =>
        tx.query("select public.academy_exam_start($1,$2,'ป.5','before',null)", [school, room]),
      ),
    );
    await db.query(
      "insert into academy_private.exam_question_sets(id,set_code,title,grade,scope,phase,pair_code,duration_minutes,review_status,is_sample,school_id,room_choice_id) values " +
        "($1,'test-central-before','ชุดทดสอบกลางก่อนเรียน','ป.5','central','before','test-central-p5',30,'published',false,null,null)," +
        "($2,'test-central-after','ชุดทดสอบกลางหลังเรียน','ป.5','central','after','test-central-p5',30,'published',false,null,null)," +
        "($3,'test-room-before','ชุดทดสอบเสริมก่อนเรียน','ป.5','school_room','before','test-room-p5',15,'published',false,$4,$5)," +
        "($6,'test-room-after','ชุดทดสอบเสริมหลังเรียน','ป.5','school_room','after','test-room-p5',15,'published',false,$4,$5)",
      [beforeCentral, afterCentral, beforeRoom, school, room, afterRoom],
    );
    const versions = [];
    const setItems = [];
    const subjects = [
      ["math", "คณิตศาสตร์", "math.test_skill"],
      ["science", "วิทยาศาสตร์", "science.test_skill"],
      ["thai", "ภาษาไทย", "thai.test_skill"],
      ["english", "ภาษาอังกฤษ", "english.test_skill"],
    ];
    let seq = 1;
    for (const [phase, centralSet] of [
      ["before", beforeCentral],
      ["after", afterCentral],
    ]) {
      for (const [subject, label, skill] of subjects) {
        const questionId = `e4000000-0000-7000-8000-${String(seq).padStart(12, "0")}`;
        const versionId = `e5000000-0000-7000-8000-${String(seq).padStart(12, "0")}`;
        versions.push([versionId, questionId, subject, label, skill]);
        setItems.push([
          centralSet,
          versionId,
          subjects.indexOf(subjects.find((x) => x[0] === subject)) + 1,
        ]);
        seq++;
      }
      const questionId = `e4000000-0000-7000-8000-${String(seq).padStart(12, "0")}`;
      const versionId = `e5000000-0000-7000-8000-${String(seq).padStart(12, "0")}`;
      versions.push([
        versionId,
        questionId,
        "math",
        "คณิตศาสตร์",
        "math.room_skill",
        phase === "before" ? beforeRoom : afterRoom,
        "ทักษะเสริมตามห้อง",
      ]);
      setItems.push([phase === "before" ? beforeRoom : afterRoom, versionId, 1]);
      seq++;
    }
    for (const [versionId, questionId, subject, label, skill] of versions) {
      await db.query(
        'insert into academy_private.exam_question_versions(id,question_id,version,collection,grade,subject_code,topic,skill_code,skill_label,difficulty,question_type,prompt,options,correct_answer,explanation,estimated_seconds,source,copyright_status,review_status) values($1,$2,1,\'ready\',\'ป.5\',$3,\'หัวข้อทดสอบ\',$4,$5,1,\'multiple_choice\',\'{"question":"โจทย์ทดสอบที่แต่งใหม่"}\'::jsonb,\'[{"id":"a","text":"ตัวเลือกหนึ่ง"},{"id":"b","text":"ตัวเลือกสอง"}]\'::jsonb,\'{"option_id":"a"}\'::jsonb,\'คำอธิบายสำหรับครูเท่านั้น\',45,\'ข้อทดสอบชั่วคราวใน test fixture\',\'owner_authored\',\'published\')',
        [versionId, questionId, subject, skill, label],
      );
    }
    for (const [setId, versionId, position] of setItems) {
      await db.query(
        "insert into academy_private.exam_set_items(set_id,question_version_id,position) values($1,$2,$3)",
        [setId, versionId, position],
      );
    }

    const targets = await db.transaction(async (tx) => {
      await tx.exec("set local role anon");
      return (await tx.query("select public.academy_exam_targets() as result")).rows[0].result;
    });
    assert.equal(targets.schools[0].label, "โรงเรียนสระบุรีวิทยาคม");

    const redemption = await asUser(student, (tx) =>
      tx.query("select public.academy_exam_redeem_access_code($1) as result", [firstCodeHash]),
    );
    assert.equal(redemption.rows[0].result.status, "redeemed");
    await assert.rejects(() =>
      asUser(otherStudent, (tx) =>
        tx.query("select public.academy_exam_redeem_access_code($1)", [firstCodeHash]),
      ),
    );
    const replay = await asUser(student, (tx) =>
      tx.query("select public.academy_exam_redeem_access_code($1) as result", [firstCodeHash]),
    );
    assert.equal(replay.rows[0].result.id, redemption.rows[0].result.id);

    const start = await asUser(student, (tx) =>
      tx.query("select public.academy_exam_start($1,$2,'ป.5','before',null) as result", [
        school,
        room,
      ]),
    );
    const { attemptId, seriesId, questionCount } = start.rows[0].result;
    assert.equal(questionCount, 5);
    assert.equal(
      (
        await db.query("select access_code_id from academy_private.exam_attempts where id=$1", [
          attemptId,
        ])
      ).rows[0].access_code_id,
      redemption.rows[0].result.id,
    );
    const questionResponse = await asUser(student, (tx) =>
      tx.query("select public.academy_exam_question_items($1) as result", [attemptId]),
    );
    const exam = questionResponse.rows[0].result;
    assert.equal(exam.items.length, 5);
    assert.equal(JSON.stringify(exam).includes("correctAnswer"), false);
    assert.equal(JSON.stringify(exam).includes("คำอธิบายสำหรับครู"), false);
    assert.equal(JSON.stringify(exam).includes("option_id"), false);
    await assert.rejects(() =>
      asUser(student, (tx) => tx.query("select * from academy_private.exam_question_versions")),
    );
    await assert.rejects(() =>
      asUser(otherStudent, (tx) =>
        tx.query("select public.academy_exam_question_items($1)", [attemptId]),
      ),
    );
    await assert.rejects(() =>
      asUser(otherStudent, (tx) =>
        tx.query("select public.academy_exam_student_result($1)", [attemptId]),
      ),
    );
    await assert.rejects(() =>
      asUser(student, (tx) =>
        tx.query("select public.academy_exam_teacher_report($1)", [attemptId]),
      ),
    );

    for (const item of exam.items) {
      await asUser(student, (tx) =>
        tx.query("select public.academy_exam_save_answer($1,$2,$3::jsonb)", [
          attemptId,
          item.id,
          JSON.stringify({ option_id: "a" }),
        ]),
      );
    }
    await asUser(student, (tx) =>
      tx.query("select public.academy_exam_flag($1,$2,true)", [attemptId, exam.items[0].id]),
    );
    const submitted = await asUser(student, (tx) =>
      tx.query("select public.academy_exam_submit($1) as result", [attemptId]),
    );
    assert.equal(submitted.rows[0].result.correctQuestions, 5);
    assert.match(submitted.rows[0].result.notice, /ไม่ได้ทำนายโอกาสสอบติด/);
    assert.equal(JSON.stringify(submitted.rows[0].result).includes("correctAnswer"), false);
    assert.equal(
      (
        await db.query("select status from academy_private.exam_access_codes where id=$1", [
          redemption.rows[0].result.id,
        ])
      ).rows[0].status,
      "completed",
    );
    await assert.rejects(() =>
      asUser(student, (tx) =>
        tx.query("select public.academy_exam_start($1,$2,'ป.5','before',null)", [school, room]),
      ),
    );
    await assert.rejects(() =>
      asUser(otherStudent, (tx) =>
        tx.query("select public.academy_exam_student_result($1)", [attemptId]),
      ),
    );
    await assert.rejects(() =>
      asUser(otherStudent, (tx) => tx.query("select * from academy_private.exam_attempt_items")),
    );

    const report = await asUser(tutor, (tx) =>
      tx.query("select public.academy_exam_teacher_report($1) as result", [attemptId]),
    );
    assert.equal(report.rows[0].result.items.length, 5);
    assert.equal(report.rows[0].result.items[0].correctAnswer.option_id, "a");
    assert.ok(report.rows[0].result.skills.every((skill) => skill.confidence === "ควรเช็กเพิ่ม"));
    assert.ok(report.rows[0].result.skills.some((skill) => skill.recommendedPriority === 1));
    await asUser(tutor, (tx) =>
      tx.query("select public.academy_exam_save_priorities($1,$2::text[])", [
        attemptId,
        ["math.test_skill", "science.test_skill", "thai.test_skill"],
      ]),
    );
    await asUser(tutor, (tx) =>
      tx.query("select public.academy_exam_enable_followup($1)", [seriesId]),
    );

    await asUser(admin, (tx) =>
      tx.query(
        "select public.academy_exam_issue_access_code($1,'pilot-2570-followup',7::smallint)",
        [followUpCodeHash],
      ),
    );
    await asUser(student, (tx) =>
      tx.query("select public.academy_exam_redeem_access_code($1)", [followUpCodeHash]),
    );

    const afterStart = await asUser(student, (tx) =>
      tx.query("select public.academy_exam_start($1,$2,'ป.5','after',$3) as result", [
        school,
        room,
        seriesId,
      ]),
    );
    const afterId = afterStart.rows[0].result.attemptId;
    const afterExam = await asUser(student, (tx) =>
      tx.query("select public.academy_exam_question_items($1) as result", [afterId]),
    );
    assert.equal(afterExam.rows[0].result.items.length, 5);
    for (const item of afterExam.rows[0].result.items) {
      await asUser(student, (tx) =>
        tx.query("select public.academy_exam_save_answer($1,$2,$3::jsonb)", [
          afterId,
          item.id,
          JSON.stringify({ option_id: "a" }),
        ]),
      );
    }
    await db.query("update academy_private.exam_attempts set deadline_at=now()-interval '1 second' where id=$1",[afterId]);
    const finalize=()=>asUser(student, (tx) => tx.query("select public.academy_exam_submit($1) as result", [afterId]));
    assert.deepEqual((await finalize()).rows,(await finalize()).rows);
    const comparison = await asUser(tutor, (tx) =>
      tx.query("select public.academy_exam_compare($1) as result", [seriesId]),
    );
    assert.equal(comparison.rows[0].result.skills.length, 5);
    assert.ok(comparison.rows[0].result.skills.every((skill) => skill.status === "ควรเช็กเพิ่ม"));
    assert.ok(comparison.rows[0].result.skills.every((skill) => skill.changePoints === null));
    await assert.rejects(() =>
      asUser(tutor, (tx) =>
        tx.query("select public.academy_exam_teacher_report($1)", [
          "019b0000-0000-7000-8000-000000000099",
        ]),
      ),
    );
    await assert.rejects(() =>
      asUser(otherStudent, (tx) =>
        tx.query("select public.academy_exam_delete_learner($1)", [otherLearner]),
      ),
    );
    await asUser(guardian, (tx) =>
      tx.query("select public.academy_exam_delete_learner($1)", [otherLearner]),
    );
    assert.equal(
      (
        await db.query("select count(*)::int as n from academy_private.exam_learners where id=$1", [
          otherLearner,
        ])
      ).rows[0].n,
      0,
    );
    assert.equal(
      (
        await db.query(
          "select count(*)::int as n from academy_private.exam_learner_accounts where learner_id=$1",
          [otherLearner],
        )
      ).rows[0].n,
      0,
    );
  });
  it("imports the balanced national batch twice without publishing items or granting reads", async () => {
    const sql = execFileSync(
      "python3",
      ["scripts/question_factory.py", "--milestone", "180", "--sql"],
      { encoding: "utf8", maxBuffer: 4000000 },
    );
    await db.exec(sql);
    await db.exec(sql);
    const { rows } = await db.query(
      "select grade,subject_code,count(*)::int n,bool_and(review_status='draft' and copyright_status='unverified') safe from academy_private.exam_question_versions where source='Jaixora Academy national editorial batch' group by grade,subject_code",
    );
    assert.equal(rows.length, 18);
    assert.ok(rows.every((r) => r.n === 10 && r.safe));
    for (const role of ["anon", "authenticated"]) {
      await assert.rejects(() =>
        db.transaction(async (tx) => {
          await tx.exec("set local role " + role);
          await tx.query(
            "select correct_answer from academy_private.exam_question_versions limit 1",
          );
        }),
      );
    }
  });
  it("queues edited grade four drafts once for staff only", async () => {
    const item = {
      grade: 4,
      subject: "logic",
      skill: "sorting",
      prompt: "Which comes first?",
      options: ["A", "B", "C", "D"],
      answer: 0,
      explanation: "Alphabetical order",
      difficulty: 1,
    };
    const submit = (user, value) =>
      db.transaction(async (tx) => {
        await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [user]);
        await tx.exec("set local role authenticated");
        return (
          await tx.query("select public.academy_factory_queue($1) as id", [JSON.stringify(value)])
        ).rows[0].id;
      });
    const editor = "019b0000-0000-7000-8000-000000000099";
    await db.query("insert into auth.users(id) values($1)", [editor]);
    await assert.rejects(() => submit(editor, item));
    await db.query("insert into academy_private.staff(user_id,role) values($1,'admin')", [editor]);
    await assert.rejects(() => submit(editor, { ...item, answer: 4 }));
    const id = await submit(editor, item);
    assert.equal(await submit(editor, item), id);
    assert.equal(
      (
        await db.query(
          "select review_status from academy_private.exam_question_versions where question_id=$1",
          [id],
        )
      ).rows[0].review_status,
      "draft",
    );
  });
});
