# Jaixora Academy

An independent Next.js App Router application for the Jaixora Academy pilot in Saraburi. It provides public program information, parent-first LINE inquiries, indicative prices, authorized inquiry administration, and a multi-subject assessment engine with student-safe results, teacher review and single-use access codes. The assessment engine is deployed but its production feature flag remains off.

Production Academy pages are served at [jaixora.com/academy](https://jaixora.com/academy) through a path-only Vercel rewrite. The existing corporate homepage at `/` and `www.jaixora.com` remain on the corporate deployment. DNS was not changed.

## Run locally

Requires Node.js 22.12 or newer and npm.

<pre><code>npm ci
cp .env.example .env.local
npm run dev -- --port 3570</code></pre>

Set SITE_URL=http://localhost:3570 in .env.local and run the development server on port 3570 if you want canonical URLs and the CSRF origin to match. Public pages work without a database and use proposed rates for local preview. Never expose production credentials through a client-side variable.

## Configure a separate Supabase project

1. Use only the Academy Supabase project URL shown in `.env.example`; do not use an HR, payroll or corporate project.
2. Review the schema and legal copy in `supabase/migrations` and `docs/SECURITY.md`.
3. Academy migrations `202612020001` through `202612020006` are applied to the specified Academy Supabase project as of 2026-12-02. Never apply them to another project or run a production reset.
4. Create authorized staff, guardian and student Auth accounts through the Supabase Auth console. Add role and learner links with owner-controlled SQL; never put a service-role key in the browser.
5. Configure the project's anon key, server-only service-role key, `RATE_LIMIT_SECRET`, `CONSENT_VERSION` and final `SITE_URL` in a private local environment.
6. Publish owner-approved privacy and guardian-consent wording, then set `CONSENT_VERSION` to the approved version to enable online intake.
7. Future production releases must use the linked Academy Vercel project, stage with `--skip-domain`, and update only the `/academy` path rule after preview verification. Do not change DNS or the corporate root route.

Online intake stays closed without a dedicated backend, a 32-character rate-limit secret and the reviewed consent version. Phone and LINE remain available.

The V2 tuition planner and AI Tutor flags are false by default. V2 requires migration 005 and a reviewed published catalog and policy before enabling. The planner does not persist or send inquiries and does not create an approved quote; see `docs/TUITION_CALCULATOR_V2.md` and `docs/QUOTATION_WORKFLOW.md`.

## Checks

<pre><code>npm run lint
npm run typecheck
npm run test
npm run test:integration
npm run test:e2e
npm run test:a11y
npm run check:security
npm run build</code></pre>

Playwright uses the system Google Chrome at the configured path. Change `playwright.config.ts` if Chrome lives elsewhere. The browser suite uses a local fake Supabase server with synthetic accounts only. `test:integration` applies the migrations to an embedded disposable PostgreSQL database and uses synthetic learner records only.

## Scope

See `docs/PRODUCT_REQUIREMENTS.md`, `docs/ARCHITECTURE.md`, `docs/DATABASE.md`, `docs/SECURITY.md`, `docs/ROADMAP.md`, `docs/DEPLOYMENT.md`, and the tuition planner documents in `docs/`. Phase 2 includes exam delivery, teacher review/report pages and staff-issued single-use access codes. No real learner accounts or ready-to-use published exams are configured; the production assessment flag remains off and guardian consent/account provisioning still require review. The central bank currently covers four subjects; Social Studies and Logical Thinking questions are not ready. Public Academy pages currently receive `X-Robots-Tag: noindex` from the deployment path and need a path-safe SEO correction before search indexing. Tutor scheduling, payment processing, persisted V2 quotations and AI tutoring are unavailable.

## National assessment development

See [the national assessment progress record](docs/assessment/PROGRESS.md) for the private 180-item editorial batch, draft factory, curriculum research, PostgreSQL migration 007 and release status. Run `python3 scripts/question_factory.py --milestone 180` and `python3 -m unittest discover -s tests -p 'test_*.py'` alongside the application checks. These commands use local files and synthetic data.
