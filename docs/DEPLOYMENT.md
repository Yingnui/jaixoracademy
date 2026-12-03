# Deployment guide

## Keep systems separate

Jaixora Academy runs in its own Vercel project. The corporate project routes `/academy` and its child paths to the selected Academy deployment. The only database target is Academy Supabase project `xkusdhdjpxayhrjjpatx`.

## Build checks

Use Node.js 22.12 or newer. Before any future deployment, run lint, typecheck, unit tests, embedded PostgreSQL migration/security checks, Playwright flow, accessibility scan, production-only dependency audit and Next production build. Review the deployment preview before routing traffic.

## Environment values

| Name                             | Required                          | Use                                                                                                                                                                                                         |
| -------------------------------- | --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SITE_URL`                       | Yes in production                 | Set to `https://jaixora.com/academy`; used for canonical URLs and Origin checks                                                                                                                             |
| `SUPABASE_URL`                   | Yes for database features         | Academy project URL shown in `.env.example`                                                                                                                                                                 |
| `SUPABASE_ANON_KEY`              | Yes for Auth and public reads     | Supabase Auth and public database calls, server-side only in this app                                                                                                                                       |
| `SUPABASE_SERVICE_ROLE_KEY`      | Yes for intake and private assets | Server-only narrow operations; never use a `NEXT_PUBLIC_` prefix                                                                                                                                            |
| `RATE_LIMIT_SECRET`              | Yes for intake and API limits     | Random secret of at least 32 characters                                                                                                                                                                     |
| `CONSENT_VERSION`                | Yes to enable intake              | Exact owner/legal-approved consent version                                                                                                                                                                  |
| `NEXT_PUBLIC_ASSESSMENT_ENABLED` | Yes to show the online exam       | Keep unset in production until consent/account handling and teacher-reviewed question sets are ready. Student pages, student APIs and code issuance are gated server-side. Rebuild when changing this flag. |
| `TUITION_V2_ENABLED`             | Optional; defaults false          | Enable only after migration 005, effective published rates/policy and estimate-route configuration are reviewed. Rebuild when changing this flag.                                                           |
| `AI_TUTOR_ENABLED`               | Optional; defaults false          | Keep false until child-safety controls and usage limits are reviewed. A published AI package alone is not sufficient.                                                                                       |

Use private local secrets and keep intake closed until consent wording is approved. The Playwright browser suite uses a local fake Supabase server with synthetic accounts and test-only credentials.

## Database changes

The Academy Supabase project reference was verified as `xkusdhdjpxayhrjjpatx`. Migrations 001–006 are applied there as of 2026-12-02. Migration 006 adds the private access-code table, ownership-checked RPCs and attempt triggers; it creates no learner data and does not publish exams. Do not run destructive resets. Provision staff, guardian and learner Auth accounts only through the reviewed owner-controlled setup. Schedule `academy_private.retention()` daily and verify it before adding real student records.

The V2 estimate is ephemeral and does not create a CRM lead or saved quote. Keep online intake closed until the consent review is complete. Do not advertise a quote approval, scholarship, AI service or purchase flow unless its remaining workflows have been implemented and tested.

## Domain and corporate navigation

## Production release record · 2026-12-02

- Built from this local checkout under Node 22.12 and deployed to the existing Academy Vercel project with `--prod --skip-domain`; deployment is `READY` at `https://jaixora-hlbbyf9tj-recruitmet-co-sourcing.vercel.app` (deployment ID `dpl_6hBV3TwjFGhFfsSVBCDBMEJ36ToZ`). No Git SHA was attached.
- Verified the corporate router had one rule, `^/academy(/.*)?$`, targeting the previous Academy deployment. Staged and promoted a replacement for that single rule. The production route now targets the deployment above; the prior destination was `https://jaixora-plcucclcx-recruitmet-co-sourcing.vercel.app` and the previous route version was `3b648996-6cb2-4215-9112-023624df529d`.
- `jaixora.com/academy` and `www.jaixora.com/academy` return the Academy app. `/` and `www.jaixora.com/` still return the JAIXORA corporate homepage. No DNS or domain assignment changed.
- Anonymous checks confirmed the assessment page directs parents to LINE and `/academy/register` redirects to the official LINE OA; neither route serves a live web form. Vercel reported no runtime errors or 5xx requests in the available log window. The Hobby plan only retains a shorter runtime-log window than one hour; no external monitoring drain was verified.
- Production `X-Robots-Tag: noindex` is still present on public Academy pages because the route proxies a deployment URL. Resolve this with a path-safe header/domain setup before SEO launch; do not remove noindex from student, staff or private pages.
- `NEXT_PUBLIC_ASSESSMENT_ENABLED` remains off. No student account or exam attempt is provisioned, and no question set is published. Keep assessment closed until consent/account handling and teacher-reviewed question sets are ready.
