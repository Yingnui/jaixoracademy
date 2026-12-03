# Academy database

These migrations belong only to Jaixora Academy Supabase project `xkusdhdjpxayhrjjpatx`. Never run them against TCI, HR, payroll or corporate databases. Migrations are additive and should be applied in numeric order; do not use a production reset.

## Tables

| Schema and table                                                                          | Purpose                                                                   | Access boundary                                                           |
| ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `public.academy_prices`                                                                   | Published/draft pricing, validity and eligibility                         | Public read of currently published rows; admin writes through audited RPC |
| `public.academy_leads`                                                                    | Parent inquiry, consent snapshot and quote state                          | No anonymous reads; admin only                                            |
| `academy_private.tuition_policies`                                                        | Versioned package entitlements, discounts, stacking and score bands       | No client table grants; staff RPCs; Super Admin publication               |
| `academy_private.staff`                                                                   | Admin and super-admin roles                                               | No client table grants                                                    |
| `academy_private.exam_schools`, `exam_room_choices`                                       | Target schools and room categories                                        | Read choices through safe target RPC                                      |
| `academy_private.exam_learners`, `exam_learner_accounts`                                  | Minimal student nickname/grade, guardian ownership and Auth links         | Private; one student profile per student account                          |
| `academy_private.exam_staff`, `exam_tutor_assignments`                                    | Tutor/reviewer roles and assigned learners                                | Private; tutor sees only assigned learner results                         |
| `academy_private.exam_question_sets`, `exam_question_versions`, `exam_set_items`          | Paired forms, immutable published versions, skills, keys and explanations | Private; sample and ready collections are separated                       |
| `academy_private.exam_series`, `exam_attempts`, `exam_attempt_sets`, `exam_attempt_items` | Before/after series, active attempts, saved responses and server scores   | Private; student operations go through ownership-checked functions        |
| `academy_private.exam_priorities`                                                         | Exactly three teacher-selected skills                                     | Private; assigned teacher/admin only                                      |
| `academy_private.exam_access_codes`                                                       | Hashed, expiring, one-use exam entitlements                               | Private; only staff and ownership-checked RPCs                            |
| `academy_private.limits`, `academy_private.audit`                                         | HMAC request counters and audit events                                    | No client table grants; server functions only                             |

Exam images use the private `academy-exam-assets` Storage bucket. The application proxies an image only after the student, active attempt and item have been checked by the database.

## Assessment RPC flow

- `academy_exam_targets` returns only active public school and room labels.
- `academy_exam_start` snapshots published central sets and any matching published school/room pair, shuffles items, and sets a server deadline.
- `academy_exam_question_items`, `academy_exam_save_answer`, `academy_exam_flag`, and `academy_exam_submit` recheck that the Auth user owns the attempt as a student. The item response never contains a key or explanation.
- `academy_exam_student_result` returns subject scores only. `academy_exam_teacher_report` returns skills, answers and keys only to an assigned tutor or administrator, after submission.
- `academy_exam_compare` pairs distinct forms and requires three items per skill in both phases before showing a change. Otherwise it returns `ควรเช็กเพิ่ม`.
- `academy_exam_issue_access_code` stores only a SHA-256 code hash and audits staff issuance. `academy_exam_redeem_access_code` binds a valid code to one existing student account and learner. Attempt creation consumes that entitlement; submission or timeout closes it. Staff list/cancel RPCs never return hashes or raw codes.
- `academy_exam_clone_sample_pair` creates new `ready`-collection draft copies of an original sample pair. Draft copies are not deliverable until every question and both sets are reviewed, approved and published.
- `academy_exam_delete_learner` allows only the recorded guardian to delete the learner and cascading assessment data.

## Tuition V2 catalog and policy

- `academy_tuition_catalog_v2` is service-role-only and returns only active published price rows plus the active published policy for the Asia/Bangkok date.
- `academy_tuition_policy_admin` returns revisions only after an active staff-role check.
- `academy_tuition_policy_save` allows staff to save a validated draft through the application route; published revisions cannot be changed.
- `academy_tuition_policy_publish` requires Super Admin, rejects overlapping policy validity and requires each published policy product to have a matching published price valid at the policy start date. The function records an audit event.
- Migration `202612020005_tuition_policy.sql` adds this private policy storage and functions. Academy production migrations 001–006 were verified applied on 2026-12-02. Migration 006 adds hashed one-use exam access codes and their RPCs/triggers; it inserts no learner records and does not publish an exam.

## Safe setup

1. Confirm the Supabase project reference is `xkusdhdjpxayhrjjpatx`.
2. Confirm the linked project reference is `xkusdhdjpxayhrjjpatx`; as of 2026-12-02, migrations 001–006 are applied there. Migration 005 is required before enabling the planner's database catalog. Migration 006 creates only private access-code structures; assessment routes must remain disabled until reviewed consent and question sets are ready.
3. Invite authorized staff through Supabase Auth. Add each UUID to `academy_private.staff`; add tutor/reviewer roles to `academy_private.exam_staff`.
4. Create learner accounts only after guardian consent and identity checks. Link the Auth user in `exam_learner_accounts`; link the parent Auth user through `guardian_user_id`.
5. Verify role checks, answer-key isolation, tutor assignment and guardian deletion before any real student data is entered.
6. Schedule `academy_private.retention()` daily using a reviewed scheduler and verify execution. It expires stale attempts and removes learner data after the configured retention date.

The planner currently returns ephemeral estimates only. It does not write quote records or collect contact information.

Migration 002 adds only the proposed rates from the product specification. Migration 004 adds school/room labels and original demonstration questions with sample/draft status. Migration 006 adds no student records and does not publish an exam. The current central form has four subjects; Social Studies and Logical Thinking question sets remain to be authored and reviewed.
