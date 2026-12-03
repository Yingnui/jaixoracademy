# Tuition V2 verification

## Local checks run for this change

| Check                      | Result                                          | Scope                                                                                                                                                |
| -------------------------- | ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm test`                 | Passed, 36 tests                                | Existing domain tests and tuition V2 calculation rules                                                                                               |
| `npm run test:integration` | Passed, 8 tests                                 | Disposable PGlite database, including private policy access and synthetic assessment access boundaries                                               |
| `npm run typecheck`        | Passed                                          | Strict TypeScript                                                                                                                                    |
| `npm run lint`             | Passed                                          | ESLint                                                                                                                                               |
| Playwright E2E             | Passed, 6 tests                                 | Includes student/tutor assessment flow, multi-subject tablet planner, privacy-minimized estimate request, official LINE OA and route indexing checks |
| `npm run test:a11y`        | Passed, 3 tests                                 | Axe scans include public/mobile, planner/tablet and desktop, plus student/tutor assessment views                                                     |
| `npm run check:security`   | Passed; 0 production dependency vulnerabilities | Credential pattern scan and `npm audit --omit=dev`                                                                                                   |
| `npm run build`            | Passed                                          | Next.js production build; routes compiled in the local checkout                                                                                      |
| Targeted Prettier check    | Passed                                          | Planner, tests and updated documentation                                                                                                             |

## Important coverage

Unit tests verify published-rate selection, multi-subject fee totals and discount tiers, package minute allocation, annual upfront versus monthly-equivalent presentation, plan fee inclusion, draft discounts, distinct eligible subject counting, full and partial scholarship coverage, scholarship-before-discount order, discount cap, code validity, missing scores, calendar timing, home travel once per physical occurrence, minimum duration per occurrence, pay-as-you-go budget warnings and package comparisons.

Integration tests apply the Academy migrations to a disposable embedded PostgreSQL instance. They test policy privacy, service-only catalog access, staff draft saving, Super Admin-only publication and existing synthetic exam access boundaries. No production database was used.

The E2E journey verifies the planner at 768×1024 and that browser-only schools/free-text goals are absent from the estimate request. It does not test real Supabase users, production catalog state or saved quotes because those workflows are intentionally not active. Tablet support here is a browser viewport simulation, not a test on physical iPad models.
