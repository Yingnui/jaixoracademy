import { z } from "zod";
import { subjects } from "./content";
import type { Price } from "./tuition";

const code = z.string().regex(/^[a-z][a-z0-9_]{0,59}$/);
const location = z.enum(["online", "tutor", "home"]);
const size = z.enum(["private", "small", "large"]);
const subject = z.enum(subjects);
const studyDay = z.enum(["sun", "mon", "tue", "wed", "thu", "fri", "sat"]);
const score = z.number().int().min(0).max(100).nullable();
const satang = z.number().int().min(0).max(100_000_000);
const basisPoints = z.number().int().min(0).max(10_000);
const date = z.iso.date();
const session = {
  sessionMinutes: z.number().int().min(15).max(480),
  sessionsPerMonth: z.number().int().min(0).max(60),
  starts: date.optional(),
  ends: date.optional(),
};

const teacherActivity = z
  .object({
    type: z.literal("teacher"),
    ...session,
    location,
    size,
    tutor: code.optional(),
    visit: z.number().int().min(1).max(80).optional(),
  })
  .strict();

const independentActivity = z.object({ type: z.literal("independent"), ...session }).strict();
const aiActivity = z.object({ type: z.literal("ai"), ...session }).strict();

const subjectPlan = z
  .object({
    subject,
    score,
    target: score,
    priority: z.enum(["high", "normal", "low"]).default("normal"),
    goal: z.string().trim().max(120).optional(),
    activities: z
      .array(z.discriminatedUnion("type", [teacherActivity, independentActivity, aiActivity]))
      .max(24)
      .default([]),
  })
  .strict()
  .superRefine((row, ctx) => {
    row.activities.forEach((activity, index) => {
      if (activity.starts && activity.ends && activity.ends < activity.starts) {
        ctx.addIssue({
          code: "custom",
          path: ["activities", index, "ends"],
          message: "วันสิ้นสุดต้องไม่ก่อนวันเริ่ม",
        });
      }
    });
  });

export const tuitionRequest = z
  .object({
    currentGrade: z.enum(["p5", "p6", "other"]).optional(),
    currentSchool: z.string().trim().max(120).optional(),
    targetSchool: z.string().trim().max(120).optional(),
    targetAcademicYear: z.number().int().min(2569).max(2600).optional(),
    targetProgram: z.string().trim().max(120).optional(),
    goals: z.array(z.string().trim().min(1).max(80)).max(12).default([]),
    customGoal: z.string().trim().max(120).optional(),
    assessmentMode: z.enum(["none", "manual"]).default("none"),
    subjects: z.array(subjectPlan).min(1).max(subjects.length),
    studyDays: z.array(studyDay).max(7).default([]),
    weeklyStudyMinutes: z.number().int().min(0).max(2400).default(480),
    examDate: date.nullable().optional(),
    examDateType: z.enum(["estimated", "confirmed"]).default("estimated"),
    preparationMonths: z.number().int().min(1).max(36).nullable().optional(),
    prepaymentMonths: z.union([z.literal(1), z.literal(3), z.literal(6), z.literal(12)]).default(1),
    product: code.optional(),
    detailedPlan: z.enum(["basic", "detailed"]).default("basic"),
    travelZone: code.optional(),
    monthlyBudgetSatang: satang.optional(),
    promoCode: code.optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    const selected = new Set<string>();
    value.subjects.forEach((row, index) => {
      if (selected.has(row.subject)) {
        ctx.addIssue({
          code: "custom",
          path: ["subjects", index],
          message: "เลือกวิชาเดียวกันได้ครั้งเดียว",
        });
      }
      selected.add(row.subject);
      if (value.assessmentMode === "none" && (row.score !== null || row.target !== null)) {
        ctx.addIssue({
          code: "custom",
          path: ["subjects", index, "score"],
          message: "เลือกกรอกคะแนนก่อนบันทึกคะแนน",
        });
      }
    });
    if (value.goals.includes("custom") && !value.customGoal?.trim()) {
      ctx.addIssue({ code: "custom", path: ["customGoal"], message: "ระบุเป้าหมายเพิ่มเติม" });
    }
    if (new Set(value.studyDays).size !== value.studyDays.length) {
      ctx.addIssue({ code: "custom", path: ["studyDays"], message: "เลือกวันเรียนซ้ำได้ครั้งเดียว" });
    }
  });

export type TuitionRequest = z.input<typeof tuitionRequest>;
export type ParsedTuitionRequest = z.infer<typeof tuitionRequest>;
type Eligibility = z.infer<typeof eligibilitySchema>;

const eligibilitySchema = z
  .object({
    subjects: z.array(subject).optional(),
    locations: z.array(location).optional(),
    tutors: z.array(code).optional(),
    sizes: z.array(size).optional(),
    programs: z.array(code).optional(),
  })
  .strict();

const productSchema = z
  .object({
    code,
    status: z.enum(["draft", "published", "archived"]),
    category: z.enum(["platform", "teacher", "hybrid"]).default("platform"),
    includesPlan: z.boolean(),
    includesAi: z.boolean(),
    entitlements: z
      .array(
        z
          .object({
            type: z.enum(["private", "group"]),
            minutes: z.number().int().min(1).max(28_800),
            eligibility: eligibilitySchema,
          })
          .strict(),
      )
      .max(20),
  })
  .strict();

const discountSchema = z
  .object({
    code,
    status: z.enum(["draft", "published", "archived"]),
    priority: z.number().int(),
    stackable: z.boolean(),
    eligibility: eligibilitySchema,
    minimumSubjects: z.number().int().min(1).max(5).default(1),
    minimumMonths: z.number().int().min(1).max(36).default(1),
    minimumMinutes: z.number().int().min(0).max(100_000).default(0),
    minimumSatang: satang.default(0),
    maxSatang: satang.optional(),
    starts: date.optional(),
    ends: date.optional(),
    requiresCode: z.boolean().default(false),
    requiresApproval: z.boolean().default(false),
    segment: z
      .enum(["public", "sibling", "referral", "scholarship", "student_creator"])
      .default("public"),
    usageLimit: z.number().int().min(1).optional(),
    effect: z.discriminatedUnion("type", [
      z
        .object({
          type: z.literal("volume"),
          tiers: z
            .array(z.object({ subjects: z.number().int().min(1).max(5), basisPoints }).strict())
            .min(1)
            .max(5),
        })
        .strict(),
      z.object({ type: z.literal("percent"), basisPoints }).strict(),
      z.object({ type: z.literal("fixed"), satang }).strict(),
    ]),
  })
  .strict();

const scoreBands = [
  { minimum: 0, maximum: 39, label: "ควรเสริมพื้นฐาน" },
  { minimum: 40, maximum: 59, label: "ควรพัฒนาต่อ" },
  { minimum: 60, maximum: 79, label: "ต่อยอดตามเป้าหมาย" },
  { minimum: 80, maximum: 89, label: "ฝึกโจทย์ระดับสูง" },
  { minimum: 90, maximum: 100, label: "ทบทวนและรักษาความแม่นยำ" },
];

export const tuitionPolicy = z
  .object({
    version: z.string().min(1).max(80),
    products: z.array(productSchema).max(40),
    discounts: z.array(discountSchema).max(40),
    stacking: z.enum(["additive", "sequential", "best"]),
    capBasisPoints: basisPoints,
    homeMinimumMinutes: z.number().int().min(1).max(1440),
    scoreBands: z
      .array(
        z
          .object({
            minimum: z.number().int().min(0).max(100),
            maximum: z.number().int().min(0).max(100),
            label: z.string().min(1).max(60),
          })
          .strict(),
      )
      .min(1)
      .max(5)
      .default(scoreBands),
  })
  .strict();
export type TuitionPolicy = z.input<typeof tuitionPolicy>;

type Activity = z.infer<typeof teacherActivity>;
type SubjectRow = z.infer<typeof subjectPlan>;
type TeacherLine = {
  subject: z.infer<typeof subject>;
  activity: Activity;
  rateSatang: number | null;
  minutes: number;
  includedMinutes: number;
  paidMinutes: number;
  originalSatang: number | null;
  grossSatang: number | null;
  scholarshipSatang: number;
  discountSatang: number;
};
type Scholarship = {
  code: string;
  eligibility: Eligibility;
  maxSatang: number;
  validUntil?: string;
};

function inScope(line: TeacherLine, filter: Eligibility, program?: string) {
  const { activity } = line;
  return (
    (!filter.subjects || filter.subjects.includes(line.subject)) &&
    (!filter.locations || filter.locations.includes(activity.location)) &&
    (!filter.sizes || filter.sizes.includes(activity.size)) &&
    (!filter.tutors || (activity.tutor !== undefined && filter.tutors.includes(activity.tutor))) &&
    (!filter.programs || (program !== undefined && filter.programs.includes(program)))
  );
}

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
const distinct = (lines: TeacherLine[]) => new Set(lines.map((line) => line.subject)).size;
const activityMinutes = (activity: { sessionMinutes: number; sessionsPerMonth: number }) =>
  activity.sessionMinutes * activity.sessionsPerMonth;
const balance = (line: TeacherLine) =>
  Math.max(0, (line.grossSatang ?? 0) - line.scholarshipSatang);

function scaled(value: number, count: number, divisor: number) {
  return Number(
    (BigInt(value) * BigInt(count) + BigInt(Math.floor(divisor / 2))) / BigInt(divisor),
  );
}

function toSatang(value: number) {
  const match = String(value).match(/^(\d+)(?:\.(\d{1,2}))?$/);
  if (!match) throw new Error("Invalid catalog amount");
  const result = Number(match[1]) * 100 + Number((match[2] || "").padEnd(2, "0"));
  if (!Number.isSafeInteger(result)) throw new Error("Catalog amount too large");
  return result;
}

function allocate(lines: TeacherLine[], amount: number) {
  let remaining = amount;
  let remainingBasis = sum(lines.map(balance));
  for (const line of lines) {
    const available = balance(line);
    if (!available || remaining <= 0) continue;
    const allocated =
      available === remainingBasis
        ? remaining
        : Number((BigInt(remaining) * BigInt(available)) / BigInt(remainingBasis));
    line.discountSatang += Math.min(available, allocated);
    remaining -= Math.min(available, allocated);
    remainingBasis -= available;
  }
}

const dateValue = (value: string) => new Date(value + "T00:00:00.000Z");
const daysBetween = (from: string, to: string) =>
  Math.floor((dateValue(to).getTime() - dateValue(from).getTime()) / 86_400_000);
const weekdayCode = (day: number) =>
  (["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const)[day];

function timeline(today: string, request: z.infer<typeof tuitionRequest>) {
  let target = request.examDate ?? null;
  if (!target && request.preparationMonths) {
    const start = dateValue(today);
    const month = start.getUTCMonth() + request.preparationMonths;
    const end = new Date(
      Date.UTC(
        start.getUTCFullYear(),
        month,
        Math.min(
          start.getUTCDate(),
          new Date(Date.UTC(start.getUTCFullYear(), month + 1, 0)).getUTCDate(),
        ),
      ),
    );
    target = end.toISOString().slice(0, 10);
  }
  if (target && target <= today) target = null;
  const remainingDays = target ? daysBetween(today, target) : null;
  const phase =
    remainingDays === null
      ? null
      : remainingDays <= 30
        ? "Express"
        : remainingDays <= 60
          ? "Fast Track"
          : remainingDays <= 90
            ? "Intensive"
            : remainingDays <= 180
              ? "Accelerator"
              : remainingDays <= 365
                ? "Mastery"
                : "Long-Term Talent";
  const calendarMonths = target
    ? Math.max(
        0,
        (dateValue(target).getUTCFullYear() - dateValue(today).getUTCFullYear()) * 12 +
          dateValue(target).getUTCMonth() -
          dateValue(today).getUTCMonth() -
          (dateValue(target).getUTCDate() < dateValue(today).getUTCDate() ? 1 : 0),
      )
    : null;
  const selectedDays = new Set(request.studyDays);
  let sessions = 0;
  if (target && selectedDays.size) {
    for (
      let date = dateValue(today);
      date <= dateValue(target);
      date.setUTCDate(date.getUTCDate() + 1)
    ) {
      if (selectedDays.has(weekdayCode(date.getUTCDay()))) sessions += 1;
    }
  }
  const perStudyDayMinutes = selectedDays.size ? request.weeklyStudyMinutes / selectedDays.size : 0;
  const availableMinutes = Math.round(sessions * perStudyDayMinutes);
  return {
    targetDate: target,
    remainingDays,
    remainingWeeks: remainingDays === null ? null : Math.ceil(remainingDays / 7),
    calendarMonths,
    phase,
    sessions,
    availableMinutes,
  };
}

function makeLearningPlan(
  rows: SubjectRow[],
  policy: z.infer<typeof tuitionPolicy>,
  weeklyMinutes: number,
  timelineData: ReturnType<typeof timeline>,
  goals: string[],
) {
  const weights = rows.map((row) => {
    const priority = row.priority === "high" ? 3 : row.priority === "low" ? 1 : 2;
    return priority * (row.score === null ? 1 : Math.max(10, 100 - row.score));
  });
  const totalWeight = sum(weights);
  let assigned = 0;
  const schedule = rows.map((row, index) => {
    const minutes =
      totalWeight === 0 ? 0 : Math.floor((weeklyMinutes * weights[index]) / totalWeight);
    assigned += minutes;
    const band =
      row.score === null
        ? null
        : (policy.scoreBands.find(
            (item) => row.score! >= item.minimum && row.score! <= item.maximum,
          )?.label ?? null);
    return {
      subject: row.subject,
      priority: row.priority,
      score: row.score,
      target: row.target,
      goal: row.goal ?? null,
      scoreBand: band,
      status: row.score === null ? "ควรเช็กเพิ่ม" : (band ?? "ควรเช็กเพิ่ม"),
      recommendedWeeklyMinutes: minutes,
      reason:
        row.score === null
          ? "ยังไม่มีผลประเมินหรือคะแนนที่กรอกเอง"
          : `อิงคะแนน ${row.score}/100 และระดับความสำคัญที่เลือก`,
    };
  });
  for (let i = 0; assigned < weeklyMinutes && i < schedule.length; i += 1, assigned += 1)
    schedule[i].recommendedWeeklyMinutes += 1;
  const focus = [...schedule]
    .sort((a, b) => {
      const priorityOrder = (value: SubjectRow["priority"]) =>
        value === "high" ? 0 : value === "normal" ? 1 : 2;
      return (
        priorityOrder(a.priority) - priorityOrder(b.priority) || (a.score ?? 101) - (b.score ?? 101)
      );
    })
    .slice(0, 3);
  return {
    weeklySchedule: schedule,
    firstThreePriorities: focus.map((row) => ({
      subject: row.subject,
      status: row.status,
      reason: row.reason,
    })),
    needsAssessment: rows.some((row) => row.score === null),
    totalRecommendedWeeklyMinutes: sum(schedule.map((row) => row.recommendedWeeklyMinutes)),
    timeline: timelineData,
    goals,
    method: "แบ่งเวลาตามระดับความสำคัญที่เลือกและคะแนนที่ระบุ โดยคะแนนที่ไม่มีจะไม่ถูกแทนด้วยศูนย์",
    reviewedByTeacher: false,
  };
}

// Scholarships are supplied by a trusted server-side caller only. They are never read from the request.
function calculateTuitionCore(
  request: unknown,
  prices: Price[],
  inputPolicy: TuitionPolicy,
  today: string,
  scholarships: Scholarship[] = [],
) {
  const plan = tuitionRequest.parse(request);
  const policy = tuitionPolicy.parse(inputPolicy);
  const currentDay = date.parse(today);
  const publishedPrice = (key: string, kinds: string[]) =>
    prices.find(
      (row) =>
        row.code === key &&
        kinds.includes(row.kind) &&
        (!row.status || row.status === "published") &&
        (!row.valid_from || row.valid_from <= currentDay) &&
        (!row.valid_until || row.valid_until >= currentDay),
    );
  const product = policy.products.find(
    (row) => row.code === plan.product && row.status === "published",
  );
  const productPrice = product && publishedPrice(product.code, ["month", "year", "package"]);
  const pending: string[] = [];
  if (plan.product && (!product || !productPrice))
    pending.push("แพ็กเกจนี้ยังไม่มีราคาและสิทธิ์ที่เผยแพร่ยืนยัน");
  const lines: TeacherLine[] = [];
  const visits = new Map<number, number[]>();
  let missingVisit = false;
  let aiMinutes = 0;
  const entitlements =
    productPrice && product
      ? product.entitlements.map((entry) => ({ ...entry, unused: entry.minutes }))
      : [];
  for (const row of [...plan.subjects].sort(
    (a, b) => subjects.indexOf(a.subject) - subjects.indexOf(b.subject),
  )) {
    for (const activity of row.activities) {
      const minutes = activityMinutes(activity);
      if (activity.type === "independent") continue;
      if (activity.type === "ai") {
        aiMinutes += minutes;
        continue;
      }
      if (activity.type !== "teacher") continue;
      if (activity.location === "home" && activity.sessionsPerMonth > 0) {
        if (!activity.visit) missingVisit = true;
        else {
          const visitMinutes = visits.get(activity.visit) ?? [];
          for (let index = 0; index < activity.sessionsPerMonth; index += 1) {
            visitMinutes[index] = (visitMinutes[index] ?? 0) + activity.sessionMinutes;
          }
          visits.set(activity.visit, visitMinutes);
        }
      }
      const price = publishedPrice(activity.location + "_" + activity.size, ["hour"]);
      const rateSatang = price ? toSatang(price.amount) : null;
      const line: TeacherLine = {
        subject: row.subject,
        activity,
        rateSatang,
        minutes,
        includedMinutes: 0,
        paidMinutes: minutes,
        originalSatang: rateSatang === null ? null : scaled(rateSatang, minutes, 60),
        grossSatang: null,
        scholarshipSatang: 0,
        discountSatang: 0,
      };
      for (const entitlement of entitlements) {
        const type = activity.size === "private" ? "private" : "group";
        if (
          entitlement.type !== type ||
          !inScope(line, entitlement.eligibility, plan.targetProgram)
        )
          continue;
        const covered = Math.min(entitlement.unused, line.paidMinutes);
        line.includedMinutes += covered;
        line.paidMinutes -= covered;
        entitlement.unused -= covered;
      }
      line.grossSatang =
        line.paidMinutes === 0
          ? 0
          : rateSatang === null
            ? null
            : scaled(rateSatang, line.paidMinutes, 60);
      if (line.grossSatang === null && line.paidMinutes > 0)
        pending.push(row.subject + " · ขอใบเสนอราคาค่าเรียน");
      lines.push(line);
    }
  }
  if (aiMinutes && (!productPrice || !product?.includesAi))
    pending.push("ชั่วโมง AI ยังไม่มีบริการที่เปิดและยืนยันแล้ว");

  let scholarshipRemaining = 0;
  const appliedScholarships: { code: string; satang: number }[] = [];
  for (const scholarship of scholarships) {
    if (scholarship.validUntil && scholarship.validUntil < currentDay) continue;
    let remaining = satang.parse(scholarship.maxSatang);
    for (const line of lines) {
      if (!inScope(line, scholarship.eligibility, plan.targetProgram)) continue;
      const amount = Math.min(remaining, line.grossSatang ?? 0);
      line.scholarshipSatang += amount;
      remaining -= amount;
    }
    appliedScholarships.push({ code: scholarship.code, satang: scholarship.maxSatang - remaining });
    scholarshipRemaining += remaining;
  }

  const paid = lines.filter((line) => balance(line) > 0);
  const eligiblePool = sum(paid.map(balance));
  const commercialCap = scaled(eligiblePool, policy.capBasisPoints, 10_000);
  const allOffers: {
    rule: z.infer<typeof discountSchema>;
    eligible: TeacherLine[];
    basisPoints: number;
    offer: number;
  }[] = [];
  const excludedDiscounts: { code: string; reason: string }[] = [];
  const seen = new Set<string>();
  for (const rule of [...policy.discounts].sort(
    (a, b) => b.priority - a.priority || a.code.localeCompare(b.code),
  )) {
    let reason = "";
    if (seen.has(rule.code)) reason = "รหัสซ้ำ";
    else if (rule.status !== "published") reason = "ยังเป็นร่างหรือถูกเก็บถาวร";
    else if ((rule.starts && rule.starts > currentDay) || (rule.ends && rule.ends < currentDay))
      reason = "อยู่นอกช่วงวันที่มีผล";
    else if (rule.requiresApproval || rule.usageLimit !== undefined || rule.segment !== "public")
      reason = "ต้องตรวจสิทธิ์หรือโควตาโดยเจ้าหน้าที่";
    else if (rule.requiresCode && plan.promoCode !== rule.code)
      reason = "ต้องใช้รหัสส่งเสริมการขายที่ตรงกัน";
    else if (
      !rule.requiresCode &&
      plan.promoCode &&
      rule.code !== plan.promoCode &&
      rule.effect.type !== "volume"
    )
      reason = "รหัสไม่ตรงกับสิทธิ์นี้";
    if (reason) {
      excludedDiscounts.push({ code: rule.code, reason });
      continue;
    }
    seen.add(rule.code);
    const eligible = paid.filter((line) => inScope(line, rule.eligibility, plan.targetProgram));
    const eligibleSubjects = distinct(eligible);
    const basis = sum(eligible.map(balance));
    const minutes = sum(eligible.map((line) => line.paidMinutes));
    const months = plan.prepaymentMonths;
    if (
      eligibleSubjects < rule.minimumSubjects ||
      basis < rule.minimumSatang ||
      minutes < rule.minimumMinutes ||
      months < rule.minimumMonths
    ) {
      excludedDiscounts.push({ code: rule.code, reason: "ยอดหรือจำนวนวิชาไม่ถึงเงื่อนไข" });
      continue;
    }
    const effect = rule.effect;
    const rate =
      effect.type === "percent"
        ? effect.basisPoints
        : effect.type === "volume"
          ? ([...effect.tiers]
              .filter((tier) => tier.subjects <= eligibleSubjects)
              .sort((a, b) => b.subjects - a.subjects)[0]?.basisPoints ?? 0)
          : 0;
    const amount = Math.min(
      basis,
      rule.maxSatang ?? basis,
      effect.type === "fixed" ? effect.satang : scaled(basis, rate, 10_000),
      commercialCap,
    );
    if (amount > 0) allOffers.push({ rule, eligible, basisPoints: rate, offer: amount });
    else excludedDiscounts.push({ code: rule.code, reason: "ไม่มีส่วนลดที่ใช้ได้กับรายการนี้" });
  }

  let chosen: typeof allOffers = [];
  if (policy.stacking === "best") {
    chosen = [...allOffers]
      .sort((a, b) => b.offer - a.offer || b.rule.priority - a.rule.priority)
      .slice(0, 1);
  } else {
    for (const offer of allOffers) {
      if (chosen.length && !offer.rule.stackable) {
        excludedDiscounts.push({ code: offer.rule.code, reason: "มีส่วนลดลำดับสูงกว่าที่ใช้ร่วมกันไม่ได้" });
        continue;
      }
      if (!chosen.length && !offer.rule.stackable) {
        chosen = [offer];
        break;
      }
      if (offer.rule.stackable) chosen.push(offer);
    }
  }
  let capRemaining = commercialCap;
  const discounts = chosen
    .map(({ rule, eligible, basisPoints: rate, offer }) => {
      const left = (line: TeacherLine) => balance(line) - line.discountSatang;
      const basis = sum(eligible.map(left));
      const wanted =
        policy.stacking === "sequential" && rule.effect.type !== "fixed"
          ? Math.min(offer, scaled(basis, rate, 10_000))
          : offer;
      const amount = Math.min(wanted, capRemaining, basis);
      allocate(eligible, amount);
      capRemaining -= amount;
      return { code: rule.code, satang: amount, basisPoints: rate, subjects: distinct(eligible) };
    })
    .filter((entry) => entry.satang > 0);
  const discountCodes = new Set(discounts.map((entry) => entry.code));
  for (const rule of policy.discounts) {
    if (
      rule.status === "published" &&
      rule.requiresCode &&
      plan.promoCode === rule.code &&
      !discountCodes.has(rule.code) &&
      !excludedDiscounts.some((entry) => entry.code === rule.code)
    ) {
      excludedDiscounts.push({ code: rule.code, reason: "รหัสนี้ยังไม่ผ่านเงื่อนไข" });
    }
  }
  if (
    plan.promoCode &&
    !policy.discounts.some(
      (rule) => rule.status === "published" && rule.requiresCode && rule.code === plan.promoCode,
    )
  ) {
    pending.push("รหัสส่วนลดนี้ยังไม่พบหรือไม่เข้าเงื่อนไข");
  }

  const visitCount = sum([...visits.values()].map((value) => value.length));
  const homePending =
    missingVisit ||
    [...visits.values()].some((occurrences) =>
      occurrences.some((minutes) => minutes < policy.homeMinimumMinutes),
    );
  if (homePending) pending.push("ตรวจรอบสอนที่บ้านและเวลาเรียนขั้นต่ำต่อครั้ง");
  const travel = visitCount && plan.travelZone && publishedPrice(plan.travelZone, ["area"]);
  if ((visitCount || missingVisit) && !travel)
    pending.push("ค่าเดินทางรอยืนยันตามพื้นที่ โดยคิดต่อครั้งที่เดินทาง");
  const travelSatang = travel ? toSatang(travel.amount) * visitCount : 0;
  const includesPlan = Boolean(productPrice && product?.includesPlan);
  const planCost =
    plan.detailedPlan === "detailed" && !includesPlan
      ? publishedPrice("plan", ["once"])
      : undefined;
  if (plan.detailedPlan === "detailed" && !includesPlan && !planCost)
    pending.push("ค่าจัดทำแผนรอยืนยัน");
  const oneTimeSatang = planCost ? toSatang(planCost.amount) : 0;
  const productSatang = productPrice ? toSatang(productPrice.amount) : 0;
  const annualUpfrontSatang = productPrice?.kind === "year" ? productSatang : 0;
  const monthlyProductSatang = annualUpfrontSatang ? 0 : productSatang;
  const discountSatang = sum(discounts.map((entry) => entry.satang));
  const scholarshipSatang = sum(lines.map((line) => line.scholarshipSatang));
  const teacherBeforeCommercialDiscountSatang = eligiblePool;
  const teacherSatang = Math.max(0, teacherBeforeCommercialDiscountSatang - discountSatang);
  const monthlySatang = monthlyProductSatang + teacherSatang + travelSatang;
  const allSessions = plan.subjects.flatMap((row) => row.activities);
  const teacherMinutes = sum(lines.map((line) => line.minutes));
  const timelineData = timeline(currentDay, plan);
  if (plan.examDate && plan.examDate <= currentDay)
    pending.push("วันที่สอบต้องเป็นวันในอนาคต หรือเลือกกรณีไม่มีวันสอบ");
  const programMonths =
    timelineData.calendarMonths === null ? null : Math.max(1, timelineData.calendarMonths);
  if (programMonths !== null && plan.prepaymentMonths > programMonths)
    pending.push("จำนวนเดือนที่ชำระล่วงหน้ามากกว่าระยะเวลาเตรียมตัวที่เลือก");
  const learningPlan = makeLearningPlan(
    plan.subjects,
    policy,
    plan.weeklyStudyMinutes,
    timelineData,
    plan.goals,
  );
  const subjectTotals = [...plan.subjects].map((row) => {
    const subjectLines = lines.filter((line) => line.subject === row.subject);
    return {
      subject: row.subject,
      selectedActivities: row.activities.length,
      originalSatang: sum(subjectLines.map((line) => line.originalSatang ?? 0)),
      includedMinutes: sum(subjectLines.map((line) => line.includedMinutes)),
      billableMinutes: sum(subjectLines.map((line) => line.paidMinutes)),
      scholarshipSatang: sum(subjectLines.map((line) => line.scholarshipSatang)),
      discountSatang: sum(subjectLines.map((line) => line.discountSatang)),
      payableSatang: sum(
        subjectLines.map((line) =>
          Math.max(0, (line.grossSatang ?? 0) - line.scholarshipSatang - line.discountSatang),
        ),
      ),
      needsQuote: subjectLines.some((line) => line.grossSatang === null),
    };
  });
  const productLabel = productPrice?.label ?? null;
  const allRecurringMinutes = sum(lines.map((line) => line.paidMinutes));
  const annualMonthlyEquivalentSatang = scaled(annualUpfrontSatang, 1, 12);
  const monthlyEquivalentSatang = monthlySatang + annualMonthlyEquivalentSatang;
  const effectiveHourlySatang = teacherMinutes
    ? scaled(
        teacherSatang + monthlyProductSatang + annualMonthlyEquivalentSatang,
        60,
        teacherMinutes,
      )
    : null;
  const totalProgramSatang =
    programMonths === null || pending.length > 0
      ? null
      : monthlySatang * programMonths +
        annualUpfrontSatang * Math.max(1, Math.ceil(programMonths / 12)) +
        oneTimeSatang;
  const firstSatang = monthlySatang * plan.prepaymentMonths + annualUpfrontSatang + oneTimeSatang;
  return {
    version: policy.version,
    selectedSubjects: plan.subjects.length,
    subjects: subjectTotals,
    lines,
    eligibleSubjects: distinct(paid),
    discounts,
    excludedDiscounts,
    originalTeacherSatang: sum(lines.map((line) => line.originalSatang ?? 0)),
    teacherBeforeCommercialDiscountSatang,
    discountSatang,
    scholarshipSatang,
    scholarships: appliedScholarships,
    scholarshipRemaining,
    unusedEntitlements: entitlements.map(({ type, unused }) => ({ type, unused })),
    teacherSatang,
    monthlyProductSatang,
    productLabel,
    travelSatang,
    visits: visitCount,
    oneTimeSatang,
    includesPlan,
    independentMinutes: sum(
      allSessions.filter((item) => item.type === "independent").map(activityMinutes),
    ),
    aiMinutes,
    teacherMinutes,
    billableTeacherMinutes: allRecurringMinutes,
    effectiveHourlySatang,
    annualUpfrontSatang,
    annualMonthlyEquivalentSatang,
    monthlySatang,
    monthlyEquivalentSatang,
    prepaymentMonths: plan.prepaymentMonths,
    firstSatang,
    totalProgramSatang,
    totalProgramMonths: programMonths,
    totalProgramReason:
      totalProgramSatang === null
        ? "ระบุวันสอบหรือระยะเวลาเตรียมตัว และยืนยันรายการรอราคาเพื่อคำนวณยอดรวม"
        : null,
    budgetSatang: plan.monthlyBudgetSatang ?? null,
    budgetVarianceSatang:
      plan.monthlyBudgetSatang === undefined
        ? null
        : plan.monthlyBudgetSatang - monthlyEquivalentSatang,
    timeline: timelineData,
    learningPlan,
    pending: [...new Set(pending)],
  };
}

function recommendBundles(
  request: unknown,
  prices: Price[],
  policy: TuitionPolicy,
  today: string,
  scholarships: Scholarship[],
) {
  const plan = tuitionRequest.parse(request);
  const baseline = calculateTuitionCore(
    { ...plan, product: undefined },
    prices,
    policy,
    today,
    scholarships,
  );
  const candidates = policy.products
    .filter((entry) => entry.status === "published")
    .flatMap((entry) => {
      const price = prices.find(
        (row) =>
          row.code === entry.code &&
          ["month", "year", "package"].includes(row.kind) &&
          (!row.status || row.status === "published") &&
          (!row.valid_from || row.valid_from <= today) &&
          (!row.valid_until || row.valid_until >= today),
      );
      const requestedAi = plan.subjects.some((row) =>
        row.activities.some((activity) => activity.type === "ai" && activity.sessionsPerMonth > 0),
      );
      const requestedPlan = plan.detailedPlan === "detailed";
      const usefulForRequest =
        entry.entitlements.length > 0 ||
        (entry.includesAi && requestedAi) ||
        (entry.includesPlan && requestedPlan);
      if (!price || !usefulForRequest) return [];
      const estimate = calculateTuitionCore(
        { ...plan, product: entry.code },
        prices,
        policy,
        today,
        scholarships,
      );
      if (estimate.pending.length) return [];
      const includedMinutes = sum(estimate.lines.map((line) => line.includedMinutes));
      return [
        {
          code: entry.code,
          label: price.label,
          category: entry.category,
          monthlySatang: estimate.monthlySatang,
          monthlyEquivalentSatang: estimate.monthlyEquivalentSatang,
          annualUpfrontSatang: estimate.annualUpfrontSatang,
          firstSatang: estimate.firstSatang,
          includedMinutes,
          additionalMinutes: estimate.billableTeacherMinutes,
          effectiveHourlySatang: estimate.effectiveHourlySatang,
          differenceSatang: baseline.monthlyEquivalentSatang - estimate.monthlyEquivalentSatang,
          withinBudget:
            plan.monthlyBudgetSatang === undefined ||
            estimate.monthlyEquivalentSatang <= plan.monthlyBudgetSatang,
        },
      ];
    });
  const baseOption = {
    code: null,
    label: "ตามรายการเรียน",
    category: "pay_as_you_go",
    monthlySatang: baseline.monthlySatang,
    monthlyEquivalentSatang: baseline.monthlyEquivalentSatang,
    annualUpfrontSatang: baseline.annualUpfrontSatang,
    firstSatang: baseline.firstSatang,
    includedMinutes: 0,
    additionalMinutes: baseline.billableTeacherMinutes,
    effectiveHourlySatang: baseline.effectiveHourlySatang,
    differenceSatang: 0,
    withinBudget:
      plan.monthlyBudgetSatang === undefined ||
      baseline.monthlyEquivalentSatang <= plan.monthlyBudgetSatang,
  };
  const all = [...(baseline.pending.length === 0 ? [baseOption] : []), ...candidates];
  if (!all.length)
    return {
      recommendations: [],
      recommendationStatus: baseline.pending.length
        ? "ยังเปรียบเทียบไม่ได้จนกว่าจะยืนยันรายการราคาที่รออยู่"
        : "ยังไม่มีแพ็กเกจที่เผยแพร่และตรงกับกิจกรรมเพื่อเปรียบเทียบ",
    };
  const affordable = all.filter((entry) => entry.withinBudget);
  const choicePool = affordable.length ? affordable : all;
  const economy = [...choicePool].sort(
    (a, b) =>
      a.monthlyEquivalentSatang - b.monthlyEquivalentSatang || a.firstSatang - b.firstSatang,
  )[0];
  const balanced = candidates
    .filter(
      (entry) =>
        entry.category === "hybrid" &&
        entry.includedMinutes > 0 &&
        (affordable.length === 0 || entry.withinBudget),
    )
    .sort(
      (a, b) =>
        a.monthlyEquivalentSatang - b.monthlyEquivalentSatang ||
        b.includedMinutes - a.includedMinutes,
    )[0];
  const intensive = candidates
    .filter((entry) => entry.includedMinutes > 0 && (affordable.length === 0 || entry.withinBudget))
    .sort(
      (a, b) =>
        b.includedMinutes - a.includedMinutes ||
        a.monthlyEquivalentSatang - b.monthlyEquivalentSatang,
    )[0];
  const recommendations = [
    economy && {
      tier: "economy",
      ...economy,
      explanation: economy.withinBudget
        ? "ตัวเลือกที่มีค่าใช้จ่ายต่ำสุดในงบที่ระบุ"
        : "ตัวเลือกที่ต่ำสุด แต่ยังสูงกว่างบที่ระบุ",
    },
    balanced && {
      tier: "balanced",
      ...balanced,
      explanation: "แพ็กเกจผสมที่มีสิทธิ์ชั่วโมงครูและผ่านเงื่อนไขราคา",
    },
    intensive && {
      tier: "intensive",
      ...intensive,
      explanation: "มีสิทธิ์ชั่วโมงครูรวมมากที่สุดในแพ็กเกจที่เผยแพร่",
    },
  ].filter(
    (item, index, items) => item && items.findIndex((other) => other?.code === item.code) === index,
  );
  return {
    recommendations,
    recommendationStatus: candidates.length
      ? "เปรียบเทียบเฉพาะแพ็กเกจที่เผยแพร่และตรงกับกิจกรรม"
      : "ยังไม่มีแพ็กเกจที่เผยแพร่และตรงกับกิจกรรมเพื่อเปรียบเทียบ",
  };
}

export function calculateTuitionV2(
  request: unknown,
  prices: Price[],
  inputPolicy: TuitionPolicy,
  today: string,
  scholarships: Scholarship[] = [],
) {
  const policy = tuitionPolicy.parse(inputPolicy);
  const estimate = calculateTuitionCore(request, prices, policy, today, scholarships);
  const options = recommendBundles(request, prices, policy, today, scholarships);
  return { ...estimate, ...options };
}
