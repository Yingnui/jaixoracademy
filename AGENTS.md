# Jaixora Academy project guidance

## Scope

This checkout is the independent Academy application. The public JAIXORA corporate site is a separate live Vercel/Next.js service. Do not attach this deployment to its Vercel project, reuse an HR/corporate Supabase project, change corporate DNS, or modify the live corporate website.

## Product truth

- The pilot provides public information, an inquiry flow, an indicative pricing calculator, a private staff CRM and a draft price editor.
- An inquiry is a request to speak with the parent. It is not enrollment, an appointment, an invoice, a purchase or a payment.
- Only owner-approved tutor profiles, portraits and biography may appear. Keep unprovided details blank.
- Mark the report example as demonstration data. Never present it as a learner result.
- Exam delivery, student/parent accounts, tutoring, AI services and payment are unavailable until their phase is built and verified.
- Never represent unreviewed generated questions as approved or official examination content.

## Data handling

- Minimize child data. Use a nickname and make the parent the contact.
- Do not add child birth dates, identity numbers, addresses, photographs or direct contact fields.
- Keep Postgres access server-side. Do not add service credentials to client code, NEXT_PUBLIC variables, browser storage or logs.
- Use academy_private for operational security tables and the scoped public schema for leads and rates.
- Keep RLS enabled, test anonymous and authenticated access, and log administrative changes.
- Keep lead data for the configured 180-day window. Review any policy change first.
- Treat privacy, child-safety and commercial policy pages as unpublished legal-review drafts.
- Align the guardian-consent version with the reviewed copy and CONSENT_VERSION. Keep intake closed until an owner and legal reviewer approve that copy.
- Never connect this workspace to another Supabase database or apply schema changes to production without explicit instruction.

## Engineering

- Use strict TypeScript, server rendering for public content, and Asia/Bangkok for business dates.
- Validate incoming data on the server. Trust no browser-computed price or quote.
- Keep price revisions and quote snapshots auditable.
- The project owner requested phase-verification checks for this build.
- Run commands from the Academy project directory using Node 22.12+.
- Do not commit environment files, customer data, screenshots or local database snapshots.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
