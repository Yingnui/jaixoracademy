# Architecture

## Hosting boundary

The Academy is a separate Next.js application served at jaixora.com/academy through one path-specific Vercel rewrite. The existing corporate property at jaixora.com and www.jaixora.com remains on its production Next.js/Vercel deployment. The Academy rewrite was updated without changing the corporate homepage, other routes, redirects or DNS.

## Runtime

- Next.js App Router, strict TypeScript, server-rendered public pages and validated route handlers.
- Accessible HTML forms, with React handling calculator updates and staged parent intake.
- PostgreSQL in the specified Academy Supabase project. Supabase Auth issues distinct student and teacher sessions.
- PostgREST enforces RLS on staff reads. Server-only credentials invoke narrowly granted functions for public intake, request limits, retention and audited operations.
- Local illustration and bundled Noto Sans Thai and Inter fonts.
- No AI, payment, calendar, video, email or message-sending vendor.

## Request path

A parent's browser loads public content and reads published prices through RLS. The inquiry endpoint validates the origin, body size, schema, consent, catalog selection and request limits. A server-side function writes a minimized inquiry and audit event. Staff sign in through Supabase Auth, pass a role check in academy_private.staff, read leads through RLS and change status through an audited function. CSV exports record an audit event. Staff contact parents separately.

An authorized student session starts an attempt using the public-safe target list and a server-side RPC. The RPC snapshots only published central sets and any published matching school/room add-ons, shuffles their item order and assigns a server deadline. Each item/answer operation rechecks the student-to-learner link. The student item function never returns keys or explanations. Submission scores against versioned keys on the server. Teacher RPCs separately check administrator role or an active assignment before returning answers, skill evidence, priorities or comparisons. Sample-to-ready cloning creates new draft question versions and paired sets but cannot publish them.

## Price flow

Catalog rows use a stable item code, status and validity dates. The browser submits selected estimate inputs with an inquiry. The server reloads the published catalog and calculates the quote again. A stored estimate is still a request. Staff approval and a later “sent” action record manual workflow; they do not send a message.

The V2 planner is separate and feature-flagged. It calls a same-origin estimate endpoint, which validates the request, applies limits, reloads the published catalog and policy server-side, and returns a `no-store` estimate. School names and free-text goals stay in the browser. The endpoint does not persist a quote or link it to a parent inquiry. Policy revisions are stored in `academy_private.tuition_policies`; a safe catalog RPC exposes only active published rates and policy to the server service credential.

## Planned hosting

Use a standalone Vercel project and a dedicated Supabase project isolated from corporate, HR and payroll databases. Configure separate environment variables for each deployment environment. Keep the service-role credential server-side. Store timestamps consistently and display business dates in Asia/Bangkok.

## Current limitations

Student and teacher Auth identities are supported, but real accounts are not provisioned. No ready-to-use exam is published. The question bank has reviewed workflow controls but does not yet provide free-form question editing. Guardian data deletion exists as a database RPC; account closure and learner provisioning are currently operator tasks. No tutor scheduling, payments or AI connections are active.

The V2 planner has no saved quote, quote approval/send/PDF workflow, live scholarship source, subject/program/tutor catalog, tax configuration or budget optimizer. Its policy editor is a JSON editor; package and discount publication remains restricted. See `TUITION_CALCULATOR_V2.md` and `QUOTATION_WORKFLOW.md`.
