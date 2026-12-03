import { describe, expect, it } from "vitest";
import { calculateTuitionV2, tuitionPolicy, tuitionRequest } from "../lib/tuition-v2";
import type { Price } from "../lib/tuition";

const today = "2026-12-02";
const rates: Price[] = [
  {
    code: "online_private",
    label: "ออนไลน์ตัวต่อตัว",
    kind: "hour",
    amount: 300,
    waives_plan: false,
    status: "published",
    valid_from: "2026-12-01",
    valid_until: null,
  },
  {
    code: "online_small",
    label: "ออนไลน์กลุ่มเล็ก",
    kind: "hour",
    amount: 180,
    waives_plan: false,
    status: "published",
    valid_from: "2026-12-01",
    valid_until: null,
  },
  {
    code: "online_large",
    label: "ออนไลน์กลุ่ม",
    kind: "hour",
    amount: 120,
    waives_plan: false,
    status: "published",
    valid_from: "2026-12-01",
    valid_until: null,
  },
  {
    code: "tutor_private",
    label: "บ้านครูตัวต่อตัว",
    kind: "hour",
    amount: 350,
    waives_plan: false,
    status: "published",
    valid_from: "2026-12-01",
    valid_until: null,
  },
  {
    code: "home_private",
    label: "บ้านนักเรียนตัวต่อตัว",
    kind: "hour",
    amount: 450,
    waives_plan: false,
    status: "published",
    valid_from: "2026-12-01",
    valid_until: null,
  },
  {
    code: "ai_personal",
    label: "Personalized",
    kind: "month",
    amount: 399,
    waives_plan: false,
    status: "published",
    valid_from: "2026-12-01",
    valid_until: null,
  },
  {
    code: "ai_year",
    label: "Personalized รายปี",
    kind: "year",
    amount: 3990,
    waives_plan: false,
    status: "published",
    valid_from: "2026-12-01",
    valid_until: null,
  },
  {
    code: "hybrid_smart",
    label: "Smart",
    kind: "package",
    amount: 1990,
    waives_plan: true,
    status: "published",
    valid_from: "2026-12-01",
    valid_until: null,
  },
  {
    code: "plan",
    label: "แผนละเอียด",
    kind: "once",
    amount: 490,
    waives_plan: false,
    status: "published",
    valid_from: "2026-12-01",
    valid_until: null,
  },
  {
    code: "saraburi_zone",
    label: "สระบุรี",
    kind: "area",
    amount: 80,
    waives_plan: false,
    status: "published",
    valid_from: "2026-12-01",
    valid_until: null,
  },
];

const basePolicy = () =>
  tuitionPolicy.parse({
    version: "test-v1",
    products: [],
    discounts: [],
    stacking: "additive",
    capBasisPoints: 2500,
    homeMinimumMinutes: 120,
  });

function request(subjectRows: unknown[], options: Record<string, unknown> = {}) {
  return tuitionRequest.parse({
    assessmentMode: "none",
    subjects: subjectRows,
    studyDays: [],
    weeklyStudyMinutes: 480,
    examDate: null,
    examDateType: "estimated",
    preparationMonths: null,
    detailedPlan: "basic",
    ...options,
  });
}

const activity = (
  type: "teacher" | "independent" | "ai" = "teacher",
  fields: Record<string, unknown> = {},
) =>
  type === "teacher"
    ? {
        type,
        sessionMinutes: 60,
        sessionsPerMonth: 4,
        location: "online",
        size: "private",
        ...fields,
      }
    : { type, sessionMinutes: 60, sessionsPerMonth: 4, ...fields };
const row = (name: string, activities: unknown[], more: Record<string, unknown> = {}) => ({
  subject: name,
  score: null,
  target: null,
  priority: "normal",
  activities,
  ...more,
});
const product = (code: string, options: Record<string, unknown> = {}) => ({
  code,
  status: "published",
  includesPlan: false,
  includesAi: false,
  entitlements: [],
  ...options,
});
const discount = (
  code: string,
  effect: Record<string, unknown>,
  options: Record<string, unknown> = {},
) => ({
  code,
  status: "published",
  priority: 10,
  stackable: true,
  eligibility: {},
  minimumSubjects: 1,
  minimumMonths: 1,
  minimumMinutes: 1,
  minimumSatang: 0,
  requiresCode: false,
  requiresApproval: false,
  segment: "public",
  effect,
  ...options,
});

describe("Tuition planner V2: published catalog and subject calculations", () => {
  it("prices multiple subjects independently and adds a monthly subscription once", () => {
    const input = request(
      [
        row("ภาษาอังกฤษ", [activity("teacher", { sessionsPerMonth: 4 })]),
        row("คณิตศาสตร์", [activity("teacher", { size: "large", sessionsPerMonth: 4 })]),
      ],
      { product: "ai_personal" },
    );
    const policy = basePolicy();
    policy.products.push(product("ai_personal") as never);
    const result = calculateTuitionV2(input, rates, policy, today);
    expect(result.originalTeacherSatang).toBe(168_000);
    expect(result.monthlyProductSatang).toBe(39_900);
    expect(result.monthlySatang).toBe(207_900);
    expect(result.firstSatang).toBe(207_900);
    expect(result.subjects.map((item) => item.payableSatang)).toEqual([120_000, 48_000]);
  });

  it("allocates package entitlement minutes before charging extra tutoring", () => {
    const input = request([row("ภาษาอังกฤษ", [activity("teacher", { sessionsPerMonth: 6 })])], {
      product: "hybrid_smart",
    });
    const policy = basePolicy();
    policy.products.push(
      product("hybrid_smart", {
        entitlements: [{ type: "private", minutes: 120, eligibility: {} }],
      }) as never,
    );
    const result = calculateTuitionV2(input, rates, policy, today);
    expect(result.lines[0].includedMinutes).toBe(120);
    expect(result.lines[0].paidMinutes).toBe(240);
    expect(result.subjects[0].payableSatang).toBe(120_000);
    expect(result.monthlySatang).toBe(319_000);
    expect(result.unusedEntitlements[0].unused).toBe(0);
  });

  it("charges an annual product up front only and shows a comparison equivalent", () => {
    const input = request([row("ภาษาอังกฤษ", [])], {
      product: "ai_year",
      monthlyBudgetSatang: 40_000,
    });
    const policy = basePolicy();
    policy.products.push(product("ai_year") as never);
    const result = calculateTuitionV2(input, rates, policy, today);
    expect(result.annualUpfrontSatang).toBe(399_000);
    expect(result.monthlyProductSatang).toBe(0);
    expect(result.annualMonthlyEquivalentSatang).toBe(33_250);
    expect(result.monthlySatang).toBe(0);
    expect(result.monthlyEquivalentSatang).toBe(33_250);
    expect(result.budgetVarianceSatang).toBe(6_750);
    expect(result.firstSatang).toBe(399_000);
  });

  it("does not charge twice for a learning plan included in an approved package", () => {
    const input = request([row("ภาษาอังกฤษ", [])], {
      product: "hybrid_smart",
      detailedPlan: "detailed",
    });
    const policy = basePolicy();
    policy.products.push(product("hybrid_smart", { includesPlan: true }) as never);
    const result = calculateTuitionV2(input, rates, policy, today);
    expect(result.includesPlan).toBe(true);
    expect(result.oneTimeSatang).toBe(0);
  });

  it("charges the published one-time plan once when no selected package includes it", () => {
    const result = calculateTuitionV2(
      request([row("ภาษาอังกฤษ", [])], { detailedPlan: "detailed" }),
      rates,
      basePolicy(),
      today,
    );
    expect(result.oneTimeSatang).toBe(49_000);
    expect(result.firstSatang).toBe(49_000);
  });

  it("does not treat AI-only or independent study as paid teacher subjects", () => {
    const result = calculateTuitionV2(
      request([row("ภาษาอังกฤษ", [activity("ai")]), row("ภาษาไทย", [activity("independent")])]),
      rates,
      basePolicy(),
      today,
    );
    expect(result.eligibleSubjects).toBe(0);
    expect(result.teacherSatang).toBe(0);
    expect(result.independentMinutes).toBe(240);
    expect(result.aiMinutes).toBe(240);
    expect(result.pending).toContain("ชั่วโมง AI ยังไม่มีบริการที่เปิดและยืนยันแล้ว");
  });

  it("marks missing catalog prices as a quote request rather than zero-cost service", () => {
    const input = request([row("ภาษาอังกฤษ", [activity("teacher", { size: "small" })])]);
    const result = calculateTuitionV2(
      input,
      rates.filter((item) => item.code !== "online_small"),
      basePolicy(),
      today,
    );
    expect(result.lines[0].grossSatang).toBeNull();
    expect(result.pending.some((message) => message.includes("ขอใบเสนอราคา"))).toBe(true);
    expect(result.subjects[0].needsQuote).toBe(true);
    expect(result.recommendations).toEqual([]);
  });

  it("charges each recurring home visit and combines subjects sharing the same time slot", () => {
    const input = request(
      [
        row("ภาษาอังกฤษ", [activity("teacher", { location: "home", visit: 1 })]),
        row("คณิตศาสตร์", [activity("teacher", { location: "home", visit: 1 })]),
      ],
      { travelZone: "saraburi_zone" },
    );
    const result = calculateTuitionV2(input, rates, basePolicy(), today);
    expect(result.visits).toBe(4);
    expect(result.travelSatang).toBe(32_000);
    expect(result.pending).not.toContain("ค่าเดินทางรอยืนยันตามพื้นที่ โดยคิดต่อครั้งที่เดินทาง");
  });

  it("checks the minimum duration for each home visit instead of the monthly total", () => {
    const input = request(
      [
        row("ภาษาอังกฤษ", [activity("teacher", { location: "home", sessionMinutes: 60, visit: 1 })]),
        row("คณิตศาสตร์", [activity("teacher", { location: "home", sessionMinutes: 60, visit: 2 })]),
      ],
      { travelZone: "saraburi_zone" },
    );
    const result = calculateTuitionV2(input, rates, basePolicy(), today);
    expect(result.teacherMinutes).toBe(480);
    expect(result.visits).toBe(8);
    expect(result.travelSatang).toBe(64_000);
    expect(result.pending).toContain("ตรวจรอบสอนที่บ้านและเวลาเรียนขั้นต่ำต่อครั้ง");
  });

  it("requires travel review when a home visit is too short or has no visit number", () => {
    const short = calculateTuitionV2(
      request([
        row("ภาษาอังกฤษ", [
          activity("teacher", { location: "home", sessionsPerMonth: 1, visit: 1 }),
        ]),
      ]),
      rates,
      basePolicy(),
      today,
    );
    const missing = calculateTuitionV2(
      request([row("ภาษาอังกฤษ", [activity("teacher", { location: "home" })])]),
      rates,
      basePolicy(),
      today,
    );
    expect(short.pending).toContain("ตรวจรอบสอนที่บ้านและเวลาเรียนขั้นต่ำต่อครั้ง");
    expect(missing.pending).toContain("ตรวจรอบสอนที่บ้านและเวลาเรียนขั้นต่ำต่อครั้ง");
  });
});

describe("Tuition planner V2: discounts and scholarship order", () => {
  it("keeps the proposed multi-subject discount inactive while its rule is draft", () => {
    const policy = basePolicy();
    policy.discounts.push(
      discount(
        "multi_subject",
        {
          type: "volume",
          tiers: [
            { subjects: 1, basisPoints: 0 },
            { subjects: 2, basisPoints: 500 },
            { subjects: 3, basisPoints: 1000 },
            { subjects: 4, basisPoints: 1500 },
            { subjects: 5, basisPoints: 2000 },
          ],
        },
        { status: "draft", minimumSubjects: 2 },
      ) as never,
    );
    const result = calculateTuitionV2(
      request([row("ภาษาอังกฤษ", [activity()]), row("คณิตศาสตร์", [activity()])]),
      rates,
      policy,
      today,
    );
    expect(result.discountSatang).toBe(0);
    expect(result.excludedDiscounts).toContainEqual({
      code: "multi_subject",
      reason: "ยังเป็นร่างหรือถูกเก็บถาวร",
    });
  });

  it("counts distinct positive paid subjects, not activities, for volume discounts", () => {
    const policy = basePolicy();
    policy.discounts.push(
      discount(
        "multi_subject",
        {
          type: "volume",
          tiers: [
            { subjects: 1, basisPoints: 0 },
            { subjects: 2, basisPoints: 500 },
          ],
        },
        { minimumSubjects: 2 },
      ) as never,
    );
    const sameSubject = calculateTuitionV2(
      request([row("ภาษาอังกฤษ", [activity(), activity()])]),
      rates,
      policy,
      today,
    );
    const twoSubjects = calculateTuitionV2(
      request([row("ภาษาอังกฤษ", [activity()]), row("คณิตศาสตร์", [activity()])]),
      rates,
      policy,
      today,
    );
    expect(sameSubject.eligibleSubjects).toBe(1);
    expect(sameSubject.discountSatang).toBe(0);
    expect(twoSubjects.eligibleSubjects).toBe(2);
    expect(twoSubjects.discountSatang).toBe(12_000);
  });

  it("applies the five-subject tier and drops to the four-subject tier when one subject is removed", () => {
    const policy = basePolicy();
    policy.products.push(product("ai_personal") as never);
    policy.discounts.push(
      discount(
        "multi_subject",
        {
          type: "volume",
          tiers: [
            { subjects: 1, basisPoints: 0 },
            { subjects: 2, basisPoints: 500 },
            { subjects: 3, basisPoints: 1000 },
            { subjects: 4, basisPoints: 1500 },
            { subjects: 5, basisPoints: 2000 },
          ],
        },
        { minimumSubjects: 2 },
      ) as never,
    );
    const fiveSubjects = [
      row("ภาษาอังกฤษ", [activity()]),
      row("คณิตศาสตร์", [activity("teacher", { size: "large" })]),
      row("วิทยาศาสตร์", [activity("teacher", { size: "large" })]),
      row("ภาษาไทย", [activity("teacher", { size: "large" })]),
      row("สังคมศึกษา", [activity("teacher", { size: "large" })]),
    ];
    const full = calculateTuitionV2(
      request(fiveSubjects, { product: "ai_personal" }),
      rates,
      policy,
      today,
    );
    const four = calculateTuitionV2(
      request(fiveSubjects.slice(0, 4), { product: "ai_personal" }),
      rates,
      policy,
      today,
    );
    expect(full.originalTeacherSatang).toBe(312_000);
    expect(full.discountSatang).toBe(62_400);
    expect(full.monthlySatang).toBe(289_500);
    expect(four.eligibleSubjects).toBe(4);
    expect(four.discountSatang).toBe(39_600);
  });

  it("applies teacher discounts to teacher tuition only, not a subscription", () => {
    const policy = basePolicy();
    policy.products.push(product("ai_personal") as never);
    policy.discounts.push(discount("public10", { type: "percent", basisPoints: 1000 }) as never);
    const result = calculateTuitionV2(
      request([row("ภาษาอังกฤษ", [activity()])], { product: "ai_personal" }),
      rates,
      policy,
      today,
    );
    expect(result.originalTeacherSatang).toBe(120_000);
    expect(result.discountSatang).toBe(12_000);
    expect(result.monthlyProductSatang).toBe(39_900);
    expect(result.monthlySatang).toBe(147_900);
  });

  it("uses only configured prepayment months for duration discounts and first-payment math", () => {
    const policy = basePolicy();
    policy.discounts.push(
      discount("prepay3", { type: "percent", basisPoints: 300 }, { minimumMonths: 3 }) as never,
    );
    const result = calculateTuitionV2(
      request([row("ภาษาอังกฤษ", [activity()])], {
        preparationMonths: 3,
        prepaymentMonths: 3,
      }),
      rates,
      policy,
      today,
    );
    expect(result.discountSatang).toBe(3_600);
    expect(result.monthlySatang).toBe(116_400);
    expect(result.firstSatang).toBe(349_200);
    expect(result.totalProgramMonths).toBe(3);
    expect(result.totalProgramSatang).toBe(349_200);
  });

  it("allocates scholarship first and discounts only the remaining teacher balance", () => {
    const policy = basePolicy();
    policy.discounts.push(discount("public20", { type: "percent", basisPoints: 2000 }) as never);
    const result = calculateTuitionV2(
      request([row("ภาษาอังกฤษ", [activity()])]),
      rates,
      policy,
      today,
      [{ code: "approved_scholarship", eligibility: {}, maxSatang: 100_000 }],
    );
    expect(result.scholarshipSatang).toBe(100_000);
    expect(result.discountSatang).toBe(4_000);
    expect(result.teacherSatang).toBe(16_000);
  });

  it("does not count fully scholarship-covered subjects or discount their tuition", () => {
    const policy = basePolicy();
    policy.discounts.push(
      discount(
        "multi_subject",
        { type: "percent", basisPoints: 2000 },
        { minimumSubjects: 2 },
      ) as never,
    );
    const result = calculateTuitionV2(
      request([row("ภาษาอังกฤษ", [activity()]), row("คณิตศาสตร์", [activity()])]),
      rates,
      policy,
      today,
      [{ code: "full_teacher_award", eligibility: {}, maxSatang: 240_000 }],
    );
    expect(result.scholarshipSatang).toBe(240_000);
    expect(result.eligibleSubjects).toBe(0);
    expect(result.discountSatang).toBe(0);
    expect(result.teacherSatang).toBe(0);
  });

  it("caps stacked commercial discounts at the configured ceiling", () => {
    const policy = basePolicy();
    policy.discounts.push(
      discount("first20", { type: "percent", basisPoints: 2000 }, { priority: 20 }) as never,
    );
    policy.discounts.push(
      discount("second20", { type: "percent", basisPoints: 2000 }, { priority: 10 }) as never,
    );
    const result = calculateTuitionV2(
      request([row("ภาษาอังกฤษ", [activity()])]),
      rates,
      policy,
      today,
    );
    expect(result.discountSatang).toBe(30_000);
    expect(result.teacherSatang).toBe(90_000);
  });

  it("does not activate discounts requiring staff approval or an unverifiable usage counter", () => {
    const policy = basePolicy();
    policy.discounts.push(
      discount(
        "sibling5",
        { type: "percent", basisPoints: 500 },
        { requiresApproval: true, segment: "sibling" },
      ) as never,
    );
    policy.discounts.push(
      discount("limited5", { type: "percent", basisPoints: 500 }, { usageLimit: 100 }) as never,
    );
    const result = calculateTuitionV2(
      request([row("ภาษาอังกฤษ", [activity()])]),
      rates,
      policy,
      today,
    );
    expect(result.discountSatang).toBe(0);
    expect(result.excludedDiscounts).toHaveLength(2);
  });

  it("rejects discount codes that were not published and eligible", () => {
    const result = calculateTuitionV2(
      request([row("ภาษาอังกฤษ", [activity()])], { promoCode: "not_real" }),
      rates,
      basePolicy(),
      today,
    );
    expect(result.discountSatang).toBe(0);
    expect(result.pending).toContain("รหัสส่วนลดนี้ยังไม่พบหรือไม่เข้าเงื่อนไข");
  });
});

describe("Tuition planner V2: validation, learning plan and timeline", () => {
  it("marks missing scores for follow-up and never converts them to zero", () => {
    const result = calculateTuitionV2(
      request([row("ภาษาอังกฤษ", [activity()])]),
      rates,
      basePolicy(),
      today,
    );
    expect(result.learningPlan.needsAssessment).toBe(true);
    expect(result.learningPlan.weeklySchedule[0].score).toBeNull();
    expect(result.learningPlan.weeklySchedule[0].status).toBe("ควรเช็กเพิ่ม");
  });

  it("uses real calendar dates to count selected study days through the target date", () => {
    const result = calculateTuitionV2(
      request([row("ภาษาอังกฤษ", [activity()])], {
        studyDays: ["mon", "wed"],
        weeklyStudyMinutes: 240,
        examDate: "2026-12-16",
        preparationMonths: null,
      }),
      rates,
      basePolicy(),
      today,
    );
    expect(result.timeline.remainingDays).toBe(14);
    expect(result.timeline.phase).toBe("Express");
    expect(result.timeline.sessions).toBe(5);
    expect(result.timeline.availableMinutes).toBe(600);
  });

  it("marks a past exam date for correction and shows the missing program cost as pending confirmation", () => {
    const result = calculateTuitionV2(
      request([row("ภาษาอังกฤษ", [])], { examDate: "2026-12-01" }),
      rates,
      basePolicy(),
      today,
    );
    expect(result.pending).toContain("วันที่สอบต้องเป็นวันในอนาคต หรือเลือกกรณีไม่มีวันสอบ");
    expect(result.totalProgramSatang).toBeNull();
  });

  it("rejects duplicate subjects, unknown client totals, and client-provided scholarship data", () => {
    const repeated = {
      assessmentMode: "none",
      subjects: [row("ภาษาอังกฤษ", []), row("ภาษาอังกฤษ", [])],
    };
    expect(tuitionRequest.safeParse(repeated).success).toBe(false);
    expect(
      tuitionRequest.safeParse({
        assessmentMode: "none",
        subjects: [row("ภาษาอังกฤษ", [])],
        monthlyTotal: 1,
      }).success,
    ).toBe(false);
    expect(
      tuitionRequest.safeParse({
        assessmentMode: "none",
        subjects: [row("ภาษาอังกฤษ", [])],
        scholarships: [{ code: "fake", maxSatang: 1 }],
      }).success,
    ).toBe(false);
  });

  it("keeps prices outside their effective date or in draft status unavailable", () => {
    const draftRates = rates.map((item) =>
      item.code === "online_private" ? { ...item, status: "draft" as const } : item,
    );
    const result = calculateTuitionV2(
      request([row("ภาษาอังกฤษ", [activity()])]),
      draftRates,
      basePolicy(),
      today,
    );
    expect(result.lines[0].grossSatang).toBeNull();
    expect(result.pending.some((message) => message.includes("ขอใบเสนอราคา"))).toBe(true);
  });

  it("allows product purchase only when both the price and entitlement policy are published", () => {
    const policy = basePolicy();
    policy.products.push(product("hybrid_smart", { status: "draft" }) as never);
    const result = calculateTuitionV2(
      request([row("ภาษาอังกฤษ", [])], { product: "hybrid_smart" }),
      rates,
      policy,
      today,
    );
    expect(result.monthlyProductSatang).toBe(0);
    expect(result.pending).toContain("แพ็กเกจนี้ยังไม่มีราคาและสิทธิ์ที่เผยแพร่ยืนยัน");
  });

  it("compares published bundles against the same pay-as-you-go learning plan", () => {
    const policy = basePolicy();
    policy.products.push(
      product("hybrid_smart", {
        category: "hybrid",
        entitlements: [{ type: "private", minutes: 240, eligibility: {} }],
      }) as never,
    );
    const result = calculateTuitionV2(
      request([row("ภาษาอังกฤษ", [activity("teacher", { sessionsPerMonth: 6 })])]),
      rates,
      policy,
      today,
    );
    expect(result.recommendations.some((option) => option.code === "hybrid_smart")).toBe(true);
    expect(
      result.recommendations.find((option) => option.code === "hybrid_smart")?.includedMinutes,
    ).toBe(240);
    expect(
      result.recommendations.find((option) => option.code === "hybrid_smart")?.differenceSatang,
    ).toBe(-79_000);
    expect(result.recommendations.some((option) => option.code === null)).toBe(true);
  });

  it("keeps the pay-as-you-go option visible and warns when the budget is below every option", () => {
    const result = calculateTuitionV2(
      request([row("ภาษาอังกฤษ", [activity()])], { monthlyBudgetSatang: 100_000 }),
      rates,
      basePolicy(),
      today,
    );
    expect(result.recommendations).toHaveLength(1);
    expect(result.recommendations[0].code).toBeNull();
    expect(result.recommendations[0].withinBudget).toBe(false);
    expect(result.recommendations[0].explanation).toContain("สูงกว่างบที่ระบุ");
  });
});
