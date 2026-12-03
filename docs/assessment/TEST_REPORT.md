# Verification on 2026-12-03

- Python structural, parallel generation, arithmetic-key, blueprint and psychometric unit tests: 10 passed. Structural validation accepted 180 distinct drafts. All 30 math keys were independently recalculated.
- Application domain and pricing unit tests: 37 passed.
- Disposable PostgreSQL: migration 007 tested after 001–006, including seed re-import, draft access isolation, school/room selection, pre/post assessments, unauthorized cross-account result access, idempotent submission and staff-only draft creation.
- Browser regression: 7 E2E and 3 accessibility checks passed with synthetic accounts. The tablet pricing check initially timed out while the estimate was loading; rerunning with an explicit response window passed. Browser mocks and database integration are separate.
- No real learner records or normative cohort were used. Live national registration, commercial hosting and remote national staging have not been certified.
- Additional staff editor browser test passed. It opens the protected factory, filters grade 4 logic, edits an explanation and submits a draft through the real server action against the mock RPC. The corresponding real SQL RPC was exercised in disposable PostgreSQL with staff and unauthorized roles.
- The final isolated production build completed successfully. All 72 emitted public JavaScript files were checked against the prompts and explanations of the 180 private drafts, including Unicode escape decoding. No matching draft prompt or explanation was found in those files. This supplements the database role tests.
- ESLint, TypeScript and the credential-pattern check passed. npm audit reported zero known vulnerabilities in production dependencies at the time of this run.
