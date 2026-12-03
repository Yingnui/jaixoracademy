# Security and child-data plan

## Access boundaries

The only database target is the Academy Supabase project `xkusdhdjpxayhrjjpatx`. The existing corporate and HR systems are outside this application. The service-role credential stays server-side and is used only for narrow operations such as rate limiting, parent intake and private image proxying.

Exam tables live in `academy_private`, have RLS enabled and grant no direct table access to `anon` or `authenticated`. Callers use narrowly granted RPCs with `SECURITY DEFINER`, an empty search path, explicit identity/role/learner checks, and audit events for review/publishing and priority actions. Published question versions are immutable; revisions require a new version. Sample questions cannot be published.

Tuition policy rows are also private with RLS and no client table grants. The estimate route checks same-origin, bounded JSON, Zod validation and rate limits, then obtains the catalog through a server-only Supabase client. It never accepts client prices or final amounts and returns no-store results. Staff may save a validated draft policy; only Super Admin may publish it. The catalog RPC exposes only effective published rows. The wizard keeps school names and free-text goals out of estimate requests and persists only stripped learning preferences in browser-local storage.

Student and teacher cookies are separate, HttpOnly, SameSite Strict and secure on HTTPS. State-changing handlers validate Origin, JSON content type, body size and Zod schemas. Answer, flag, submit, start and asset operations check student identity. Teacher reporting checks administrator role or an active tutor assignment. The browser's student response omits correct answers and explanations. A student has one linked student profile; parents can hold multiple learner relationships. Public pages do not expose exam keys.

Exam access codes are generated with a cryptographic random source and hashed with SHA-256 before storage. Only the newly issued raw code is returned once to an authorized staff session; list APIs expose status and expiry only. Redemption is server-side, rate-limited, and binds the code to one existing student Auth user and learner profile. A database trigger consumes the code when creating the attempt. Student exam and code-issuance APIs check `NEXT_PUBLIC_ASSESSMENT_ENABLED` on the server, so the closed production flag cannot be bypassed by calling an API directly. The admin screen also disables issuance while closed.

## Child data

The learner profile keeps nickname and current grade, with a guardian Auth owner. The exam does not require legal name, birth date, address, government ID, face photo or child phone number. The linked Auth login still needs a guardian-controlled credential. Do not create real child accounts until consent and the account setup procedure have been reviewed by the owner.

Guardian-owned learner data defaults to a 365-day retention expiry, refreshed by assessment activity. A daily `academy_private.retention()` run expires stale attempts and deletes learners with expired retention dates. `academy_exam_delete_learner` lets only the recorded guardian delete a learner and linked assessment records. Deleting the learner profile does not close or erase the separate Supabase Auth user; an operator must complete that step through the approved account-deletion workflow.

There is no child-to-tutor private messaging, external AI call, payment processor, calendar integration or custom video service. Do not add child identity or contact data to logs. Private exam images are returned only after a server-side ownership check.

## Before real pilot data

- Owner and legal review of privacy, child-protection, terms, refund and guardian-consent drafts.
- Confirm the data controller's legal name, operating address, retention, request channel, subprocessors and cross-border processing details.
- Keep the rate limiter configured with a random `RATE_LIMIT_SECRET` of at least 32 characters.
- Provision named staff, guardian and student Auth accounts; test role and assignment boundaries with synthetic data first.
- Schedule and verify daily retention, backups and restore procedure.
- Review the sample-to-ready content workflow; publish only teacher-approved items with verified source/copyright status and matched pre/post forms.
- Migration `202612020006_exam_access_codes.sql` is applied only in the Academy project. Keep `NEXT_PUBLIC_ASSESSMENT_ENABLED` unset until consent, account provisioning, the reviewed subject sets and the end-to-end pilot have all been approved.
- Confirm logs omit student responses and service credentials; prepare an incident contact plan.
- Review migration 005 against the Academy project and keep `TUITION_V2_ENABLED` false until the migration, published rates/policy and deployment configuration are approved.

The policy documents are drafts and are not legal approval. No student account or answer-key data should be entered into a live service until the owner completes these steps.
