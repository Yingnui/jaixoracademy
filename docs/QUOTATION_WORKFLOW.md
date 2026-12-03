# Quotation workflow

## Current planner flow

The `/api/tuition/estimate` route returns an ephemeral, server-recalculated estimate with `Cache-Control: no-store`. A published catalog is required. The result can be reviewed in the browser and the user can ask staff for help through the existing Academy LINE OA. This action does not submit student or parent information.

The existing Phase 1 inquiry CRM has its own parent inquiry and staff quote-status flow. A V2 planner estimate is not linked to that inquiry and is not persisted as a quote. Existing quote approval flags must not be interpreted as V2 quotation approval.

## Required before a persisted quote workflow

The project owner and legal reviewer must approve guardian-consent text and the data workflow before enabling online intake. A future quote snapshot should record a calculation version, policy and rate versions, itemized server-computed amounts, issue/expiry date, status history and audit actor. Published-price changes must not alter approved snapshots. Parent authentication, scoped quote access, secure PDF delivery, refund/cancellation terms and audit review also need implementation and verification.

Until then, do not collect a child's name or guardian contact through this planner, do not call an estimate an invoice or enrollment, and do not claim that an administrator approved or sent a quote.
