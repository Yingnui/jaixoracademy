# Roadmap

## Phase 0 · repository and system base

Completed: independent Academy application, design system, security model and implementation plan. Production is served at `/academy` through a single path-specific rewrite. The corporate homepage, other routes and DNS were not changed.

## Phase 1 · public pilot and parent intake

Built: Thai public pages, founder profile component, sample report labeled as demonstration, suggested pricing and interactive estimate, parent-first form, consent gate, server validation, request limits, private CRM, staff sign-in and authorization checks, stages, quote tracking, CSV export, rate editor, policy drafts, Bangkok dates and SEO entry points.

Launch setup remains: owner/legal approval of consent copy and authorized staff invitation. Parent contact currently hands off to LINE; online intake remains closed until consent is approved.

## Phase 2 · reviewed diagnostic pilot

Built and deployed behind the closed production flag: student assessment login and school/room selection; separate Primary 5 and Primary 6 central forms; optional school/room add-on pairs; draft-only original sample questions; copy-to-ready-draft workflow; review/approve/publish state transitions; version metadata; autosave, resume, flags, timer and server scoring; student-safe results; tutor assignment filtering; skill breakdowns; three selected teaching priorities; teacher-enabled follow-up and distinct pre/post forms; staff-issued, hashed, one-use access codes; and server-side feature gates for student APIs. Small item counts show “ควรเช็กเพิ่ม”; no admission prediction is shown. Production migrations 001–006 are applied to the Academy Supabase project.

Pilot gate: the production feature flag remains off. The sample bank is not published. The current central set covers four subjects (Math, Science, Thai and English); Social Studies and Logical Thinking items are not ready. A teacher must create a ready draft from authored content, review all item content and source/copyright status, approve all questions and paired forms, then publish both forms. Owner/legal review of guardian consent and the account-provisioning procedure is also required. No actual learner account or student result has been added.

## Phase 3 · plan and learning views

Built and deployed behind `TUITION_V2_ENABLED`: a deterministic, explainable V2 learning-plan preview, multi-subject activity calculator, package entitlement simulation, draft discount rules, budget comparison, annual equivalent display and admin policy draft editor. It remains an indicative, ephemeral preview; it does not store a quote or collect contact information.

Remaining: link completed diagnostic results and topic mastery; add a reviewed plan workflow and guardian-controlled views; build structured subject/program/tutor catalogs, scholarship integration, budget optimization, persisted immutable quotations and payment schedules. Do not enable online intake until consent is approved.

## Phase 4 · tutors and teaching operations

Owner-approved tutor profiles, availability, capacity, booking, attendance, homework, lesson notes, payment ledger and manual compensation calculation. Add Google Calendar or Meet only after configuration and authorization.

## Phase 5 · optional AI and notifications

First make a child-safety and privacy review. Add server-side AI only behind feature flags, with guardian controls, usage limits and prompts that omit identity and contact data. Keep exams usable with no model key. Evaluate delivery notifications and analytics separately.

## Phase 6 · production readiness

Independent security review, database RLS tests against real roles, load and backup restore checks, ongoing monitoring, incident plan and owner acceptance. Public Academy routes currently inherit `X-Robots-Tag: noindex` from the deployment-path proxy; correct this without exposing private routes before starting SEO promotion. Tuition V2 additionally needs published price/policy validation, saved-quote authorization and workflow testing before it is represented as a quotation service.
