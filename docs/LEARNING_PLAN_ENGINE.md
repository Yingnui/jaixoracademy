# Learning plan engine

The current preview uses deterministic rules and no paid AI API. It allocates available weekly study minutes across selected subjects using priority weights (high 3, normal 2, low 1) and, when present, the distance from the manually entered score to 100. Integer remainder minutes are assigned in subject order. It reports a score band using the published policy thresholds, a reason, a suggested weekly schedule, and missing-assessment status.

Exam timing uses a confirmed or estimated date, or a preparation duration. Calendar days, calendar months and selected weekdays are calculated from the Asia/Bangkok business date. Past dates are flagged for correction. A date-dependent total program cost remains unavailable when no date/duration exists or unresolved pricing remains.

Missing scores are `null`, never zero. The estimate does not claim teacher review, guarantee score growth or predict admission. The current engine does not import diagnostic topics/mastery, assign exercises, generate milestones or reassessment events, or recommend a school-specific curriculum. A tutor-reviewed plan and approval workflow are future work. The user's school names and free-text goals remain local to the browser and do not enter the estimate request.
