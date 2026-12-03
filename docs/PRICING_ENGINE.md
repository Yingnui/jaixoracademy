# Pricing engine

## Sources and precedence

`public.academy_prices` is the commercial rate source. The server catalog returns one currently effective published row per code, using the latest `valid_from`, then update time and ID. Draft, expired and future rates are not used. A price absent from the catalog leaves a “ขอใบเสนอราคา” item pending; it is never silently treated as free.

The policy supplies published package entitlements, discounts, stacking, discount cap, minimum home-visit duration and score bands. Price rows and policy rows are independently date-scoped. The browser submits codes and quantities only; the server resolves all rates and recomputes the estimate.

## Formula

- Activity minutes = minutes per session × sessions per month.
- Original teacher fee = published hourly rate × activity minutes ÷ 60, rounded to satang.
- Included package minutes are allocated before teacher charges.
- Scholarship coverage applies to eligible remaining teacher balance before public commercial discounts.
- Eligible subjects are distinct subjects with a positive uncovered balance after scholarship allocation.
- Commercial discounts apply only to eligible remaining teacher tuition. They exclude subscriptions, travel and one-time learning-plan fees.
- Combined public commercial discount is constrained by `capBasisPoints`; the default draft editor value is 2,500 basis points (25%).
- Monthly estimate = monthly product/package + uncovered teacher tuition after discounts + confirmed per-visit travel fee.
- Annual product is displayed as an upfront amount and a monthly comparison equivalent; it is excluded from the monthly payable total.
- First payment includes the selected prepayment period, annual upfront price and one-time plan fee.
- Total program cost is withheld when dates or any required price/fee are still pending.

All final amount operations use integer satang/BigInt rounding. The total is never negative. One paid subscription is applied once at the selected product level, not once per subject.

## Discount behavior

Discount tiers count distinct eligible subjects, not activities. Zero-minute, AI-only, self-study-only and fully scholarship-covered subjects do not qualify. Unpublished, out-of-date, mismatched-code, approval-required or usage-limited discounts are excluded. An approval or usage counter is not guessed in the public estimate. The selected stacking mode is `additive`, `sequential` or `best`; the overall cap is configurable. A discount cannot reduce teacher tuition below zero.

Sibling, referral, scholarship and other segmented offers must remain unpublished or require a workflow the current estimate cannot verify. The UI does not claim these offers are active.

## Home visit fees

Home activity `visit` values identify a recurring shared physical schedule across subjects. For each monthly occurrence the calculator adds the minutes of all activities with the same visit ID, validates the configured minimum per occurrence, and counts one travel fee for that occurrence. Separate visit IDs are charged separately. An absent service zone or fee stays pending confirmation. No exact home address is collected.

## Publishing changes

The new migration is `202612020005_tuition_policy.sql`. It creates private policy storage, a safe server-only catalog RPC and audited staff/super-admin policy functions. It is tested in disposable PGlite only and has not been applied to production. See `DATABASE.md` and `DEPLOYMENT.md` before any future migration review.
