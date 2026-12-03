# Academy database

These migrations belong only to Jaixora Academy Supabase project `xkusdhdjpxayhrjjpatx`. Never run them against TCI, HR, payroll or corporate databases. Migrations are additive and should be applied in numeric order; do not use a production reset.

## Tables

| Schema and table                                                                          | Purpose                                                                   | Access boundary                                                           |
| ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `public.academy_prices`                                                                   | Published/draft pricing, validity and eligibility                         | Public read of currently published rows; admin writes through audited RPC |
| `public.academy_leads`                                                                    | Parent inquiry, consent snapshot and quote state                          | No anonymous reads; admin only                                            |
| `academy_private.staff`                                                                   | Admin and super-admin roles                                               | No client table grants                                                    |
| `academy_private.exam_schools`, `exam_room_choices`                                       | Target schools and room categories                                        | Read choices through safe target RPC                                      |
| `academy_private.exam_learners`, `exam_learner_accounts`                                  | Minimal student nickname/grade, guardian ownership and Auth links         | Private; one student profile per student account                          |
| `academy_private.exam_staff`, `exam_tutor_assignments`                                    | Tutor/reviewer roles and assigned learners                                | Private; tutor sees only assigned learner results                         |
| `academy_private.exam_question_sets`, `exam_question_versions`, `exam_set_items`          | Paired forms, immutable published versions, skills, keys and explanations | Private; sample and ready collections are separated                       |
| `academy_private.exam_series`, `exam_attempts`, `exam_attempt_sets`, `exam_attempt_items` | Before/after series, active attempts, saved responses and server scores   | Private; student operations go through ownership-checked functions        |
| `academy_private.exam_priorities`                                                         | Exactly three teacher-selected skills                                     | Private; assigned teacher/admin only                                      |
| `academy_private.limits`, `academy_private.audit`                                         | HMAC request counters and audit events                                    | No client table grants; server functions only                             |

Exam images use the private `academy-exam-assets` Storage bucket. The application proxies an image only after the student, active attempt and item have been checked by the database.

## Assessment RPC flow

- `academy_exam_targets` returns only active public school and room labels.
- `academy_exam_start` snapshots published central sets and any matching published school/room pair, shuffles items, and sets a server deadline.
- `academy_exam_question_items`, `academy_exam_save_answer`, `academy_exam_flag`, and `academy_exam_submit` recheck that the Auth user owns the attempt as a student. The item response never contains a key or explanation.
- `academy_exam_student_result` returns subject scores only. `academy_exam_teacher_report` returns skills, answers and keys only to an assigned tutor or administrator, after submission.
- `academy_exam_compare` pairs distinct forms and requires three items per skill in both phases before showing a change. Otherwise it returns `ควรเช็กเพิ่ม`.
- `academy_exam_clone_sample_pair` creates new `ready`-collection draft copies of an original sample pair. Draft copies are not deliverable until every question and both sets are reviewed, approved and published.
- `academy_exam_delete_learner` allows only the recorded guardian to delete the learner and cascading assessment data.

## Safe setup

1. Confirm the Supabase project reference is `xkusdhdjpxayhrjjpatx`.
2. Review migrations `202612020001` through `202612020004` and apply only to the Academy project.
3. Invite authorized staff through Supabase Auth. Add each UUID to `academy_private.staff`; add tutor/reviewer roles to `academy_private.exam_staff`.
4. Create learner accounts only after guardian consent and identity checks. Link the Auth user in `exam_learner_accounts`; link the parent Auth user through `guardian_user_id`.
5. Verify role checks, answer-key isolation, tutor assignment and guardian deletion before any real student data is entered.
6. Schedule `academy_private.retention()` daily using a reviewed scheduler and verify execution. It expires stale attempts and removes learner data after the configured retention date.

Migration 002 adds only the proposed rates from the product specification. Migration 004 adds school/room labels and original demonstration questions with sample/draft status. It does not add real students or publish an exam.
