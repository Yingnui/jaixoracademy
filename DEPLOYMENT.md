# Deployment guide

## Keep systems separate

Jaixora Academy remains a separate app from the corporate website. This work targets only the owner-designated Academy Supabase project `xkusdhdjpxayhrjjpatx`. It does not deploy the website, change DNS or modify the corporate navigation.

## Build checks

Use Node.js 22.12 or newer. Before any future deployment, run lint, typecheck, unit tests, embedded PostgreSQL migration/security checks, Playwright flow, accessibility scan, production-only dependency audit and Next production build. Review the deployment preview before routing traffic.

## Environment values

| Name                        | Required                          | Use                                                                   |
| --------------------------- | --------------------------------- | --------------------------------------------------------------------- |
| `SITE_URL`                  | Yes in production                 | Exact Academy HTTPS origin, canonical URLs and Origin checks          |
| `SUPABASE_URL`              | Yes for database features         | Academy project URL shown in `.env.example`                           |
| `SUPABASE_ANON_KEY`         | Yes for Auth and public reads     | Supabase Auth and public database calls, server-side only in this app |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes for intake and private assets | Server-only narrow operations; never use a `NEXT_PUBLIC_` prefix      |
| `RATE_LIMIT_SECRET`         | Yes for intake and API limits     | Random secret of at least 32 characters                               |
| `CONSENT_VERSION`           | Yes to enable intake              | Exact owner/legal-approved consent version                            |

Use private local secrets and keep intake closed until consent wording is approved. The Playwright browser suite uses a local fake Supabase server with synthetic accounts and test-only credentials.

## Database changes

Review the numbered migrations and confirm reference `xkusdhdjpxayhrjjpatx` before applying. Apply only additive Academy migrations to that project. Do not run destructive resets. Provision staff, guardian and learner Auth accounts only through the reviewed owner-controlled setup. Schedule `academy_private.retention()` daily and verify it before adding real student records.

## Domain and corporate navigation

The Academy subdomain and corporate navigation link are not changed by this work. Any future website deployment or DNS edit must be planned separately.
