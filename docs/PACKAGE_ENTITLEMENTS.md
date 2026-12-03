# Package entitlements

## Implemented model

Each policy product can define included-plan and AI flags plus minute entitlements of type `private` or `group`. An entitlement may restrict subjects, locations, tutor codes, group sizes and target program. The product is purchasable in an estimate only when both its policy and matching price row are published and effective.

For each subject and activity, the server consumes matching entitlement minutes in policy order, then calculates charges only for uncovered minutes. The estimate reports included/billable minutes by subject and unused minutes by entitlement type. A package that includes the detailed plan suppresses the separate one-time plan charge.

The estimate rejects an AI product while the AI feature flag is off. AI activity minutes without an enabled published product remain pending and are not presented as purchasable.

## Not implemented

This model does not yet store entitlement expiry, student-specific balance, usage limits, carry-forward, redemption history, renewal, upgrade, overage prices, or a purchased subscription ledger. It does not prevent a second separately created purchase across multiple sessions because no purchase flow exists. Package configuration is edited as policy JSON, not through guided entitlement forms. Treat the current allocation as a quote simulation only, not an issued balance or sale.
