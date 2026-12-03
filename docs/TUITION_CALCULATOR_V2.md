# Tuition Planner V2

## Delivery status

The planner is deployed behind `TUITION_V2_ENABLED=false` by default. It is a deterministic, server-recalculated estimate and learning-plan preview. It does not store a quote, enroll a student or collect a parent contact. The parent inquiry currently hands off to LINE; the separate basic pricing calculator remains independent.

The browser wizard supports multiple selected subjects, scores entered by a parent, per-subject priorities and activities, recurring session counts and lengths, study days, study time, exam date or preparation duration, budget, published product selection, and a basic or detailed plan choice. A bulk teacher setting can be overridden per subject. Self-study is free in the calculation. AI activities are unavailable unless both feature flags and a published AI product allow them.

School names, free-text goals, and per-subject free-text goals stay in the browser. The estimate request omits those fields. A local draft stores learning preferences only; it strips school names, free-text goals, grade, target program/year, score, exam date, budget, promo code and selected product. The server does not persist estimate requests. Manual scores are labeled as estimates and missing scores remain “ควรเช็กเพิ่ม”.

## Calculation flow

1. The public page loads only when the feature flag is enabled.
2. The estimate route checks same-origin, request size, schema and request limits.
3. The server reads the currently effective published price catalog and policy from the Academy Supabase project. No browser-supplied price, discount amount or total is accepted.
4. The deterministic calculator allocates eligible package minutes, applies eligible scholarships and public discounts to uncovered teacher tuition, then adds subscriptions, travel and a one-time detailed-plan fee.
5. The response is marked `no-store`; it is not a saved or approved quotation.

Amounts are represented as integer satang after parsing catalog prices. The weekly schedule uses entered priorities and scores, while the date window uses calendar dates. The result does not predict examination or admission outcomes.

## Availability and data

Only catalog rows with `published` status and valid dates are selectable. Product entitlements and discount rules remain drafts until published. The initial multi-subject tier proposal is a draft and has no public effect. The policy editor validates JSON with the shared schema; staff may save drafts, while only Super Admin may publish. The database checks publication dates and published product price availability and logs administrative changes.

The supported assessment input is “none” or parent-entered manual scores. Importing a completed Academy diagnostic assessment into this calculator is not connected yet. The core subject list is currently application-defined rather than administered through a subject catalog.

## Known limits

- No quote number, saved snapshot, quote approval/sending workflow, validity period, parent account link or PDF export exists for this planner.
- No live scholarship catalog or award allocation is connected. Scholarship arithmetic is covered as a calculator rule, but the estimate API supplies no scholarship awards.
- Programs, tutor profiles/availability, subject catalog management, fixed or per-kilometer travel, group travel sharing, taxes, billing schedule, renewals, carry-forward, usage limits, overage policy and installment rules are not implemented.
- Package recommendations compare a published product against the same selected activities; they do not invent an optimized subject bundle or silently reduce learning hours.
- The budget is a comparison and warning input, not an automatic optimizer. A parent must change the plan manually.
- Detailed plans are deterministic drafts; no tutor review or approval workflow is attached.
- The JSON policy editor is intended for trained staff and is not a guided package builder.
- Save/resume is browser-local and is not shared across devices.

Do not describe any missing item above as an available service.
