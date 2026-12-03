# Jaixora Academy pilot requirements

## Purpose

Give parents in Saraburi a clear place to ask about individualized preparation for the Mathayom 1 entrance examination, beginning with Saraburi Wittayakhom. Focus on Primary 5 and Primary 6 readiness from academic year 2570 onward. The service combines an assessment reviewed by a teacher, a learning plan and suitable human or system-supported practice.

## Phase 1 delivery

- Thai public site with the Academy tagline, five subjects, six-step learning method, eight learning formats, FAQ, contacts and a demonstration progress summary.
- Founder section with the supplied name, display name, founder role and company CEO title. Biography remains blank pending approval, portrait is omitted and the supplied external profile link is available for review.
- Proposed price table and reactive per-student estimate for location, subject, group size, private/group hours, monthly or annual plan, discounts, travel area, time before target exam and budget.
- Three-step parent-led inquiry for parent contact, student nickname and grade, current and target school, academic year and program, weak subjects, preferred format, budget and guardian consent.
- Staff password sign-in, inquiry list, status changes, CSV export, quote approval tracking and editable rate status/date.
- Draft privacy, child-protection, terms and refund documents, visibly marked for review.
- Thai metadata, canonical routes, sitemap and robots rules. Staff, sign-in and intake routes are not indexed.
- Phone and LINE contact.

## Service truth

The online exam engine and one-use access-code workflow are implemented behind `NEXT_PUBLIC_ASSESSMENT_ENABLED`; production exam routes remain closed. There is no public child or guardian account-registration flow. Pilot accounts must be provisioned by authorized staff after consent and account handling are approved. The central bank currently covers Math, Science, Thai and English; Social Studies and Logical Thinking content have not been authored. Existing items are original demonstrations in `sample`/`draft` state only. Real exams remain closed until an authorized teacher reviews and publishes an approved pair of question sets. No exam questions are represented as official Saraburi Wittayakhom content. Detailed learning plans, AI subscriptions, hybrid classes, tutor directory, availability and payment are not yet available for self-service. Proposed estimates may be reviewed, but a quote request requires staff approval. Travel fees and service area require confirmation. No admission or score guarantee is made.

The five-subject report example illustrates a possible format and contains no learner records or asserted outcomes.

## Tuition Planner V2 status

A multi-subject learning planner is present in this checkout behind `TUITION_V2_ENABLED`, which defaults to false. It calculates only from effective published Academy prices and policies on the server, lets the parent vary activities by subject, compares eligible published packages, distinguishes annual upfront fees from monthly comparison values, and produces a deterministic learning-plan preview. The initial tiered multi-subject discount is draft-only until published by an authorized Super Admin. School names and free-text goals remain in the browser; scores are transient estimate inputs and are not persisted by the estimate route.

This is not a saved quotation, purchase, enrollment or payment flow. The V2 wizard does not create CRM leads, send a message or generate a PDF. Live scholarship data, topic-level diagnostic imports, approved tutor availability, automated budget optimization and a structured program catalog remain unimplemented. See `TUITION_CALCULATOR_V2.md` and `QUOTATION_WORKFLOW.md`.

## Phase 2 diagnostic system

- Student selects current grade, target school, room category and before/after phase. The central baseline covers Math, Science, Thai and English, with optional school/room add-on pairs.
- Every question has grade, subject, topic, skill, difficulty, source/copyright status, answer and explanation metadata. Images are held in a private bucket and proxied only after an ownership check.
- Original demonstration items are labeled `sample` and are never publishable. A teacher can copy a sample pair into the separate `ready` collection as draft content; each item and both forms must be reviewed and approved before publishing.
- The student app returns prompts and saved responses only. Correct answers and explanations are returned only to an assigned tutor or administrator after submission.
- Server-side scoring returns subject-level results to the learner and skill-level detail to authorized teachers. Teachers choose exactly three teaching priorities.
- Before/after sets use distinct question IDs and matched skill counts. Each skill requires at least three items in each phase for a numeric comparison; otherwise the report says “ควรเช็กเพิ่ม”. Results do not predict school admission.
- Staff can issue a cryptographically random access code, defaulting to seven days. The database stores only the code's SHA-256 hash; a redeemed code binds to one student account and one attempt. A code can be cancelled only before use. Issuance stays disabled while the assessment feature flag is off.
- A student must use a guardian/staff-provisioned account. Codes do not create accounts or replace guardian consent. Registration and assessment routes must remain closed until the consent copy and account procedure are reviewed.

## Pilot data

The first intake step requires the parent's name and phone and the student's nickname and current grade. The parent can provide current school, target school and program, target year, LINE contact, subjects and a budget category. Guardian consent is required to submit. Intake does not create a learner account or request a government number, birth date, home address or face photo.

Lead stages are New Inquiry, Contacted, Assessment Scheduled, Assessment Completed, Learning Plan Proposed, Trial Lesson, Enrolled, Active and Inactive. This CRM records parent inquiries. It does not deliver a lesson, exam or payment.

## Acceptance checks

- Parents can calculate an estimate, complete the Thai form, review its information and receive a reference after a successful request.
- Invalid, overlong, unconsented or rate-limited requests fail server-side with an explanation.
- Public pages explain that an inquiry is not enrollment and the sample report is a demonstration.
- Staff without an active admin record cannot list, export, change or approve leads.
- Staff can revise rates without granting public write access and can update a lead stage.
- Assessment questions and answer keys are not reachable from the public pilot.
- Students can complete before/after flows; student responses contain no correct answer or explanation, and other learners' results remain inaccessible.
- An access code cannot be redeemed by another student after binding, cannot create more than one attempt, and does not expose its stored hash or answer keys.
- Assigned teachers can see skill-level evidence, choose three priorities and compare distinct paired forms. Unassigned tutors are denied.
- Draft or sample questions cannot be delivered as an exam.
