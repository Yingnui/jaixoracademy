import { describe, expect, it } from "vitest";
import { budgets, subjects } from "../lib/content";
import proposed from "../lib/proposals.json";
import { csvCell, inquiry } from "../lib/schema";
import { calculate, defaults, type Price } from "../lib/tuition";
import { isTrustedOrigin } from "../lib/paths";
const prices = proposed as Price[];
describe("same-site origin checks", () => {
  it("accepts either configured Jaixora host while rejecting unrelated origins", () => {
    expect(isTrustedOrigin("https://jaixora.com", "https://jaixora.com")).toBe(true);
    expect(isTrustedOrigin("https://www.jaixora.com", "https://jaixora.com")).toBe(true);
    expect(isTrustedOrigin("https://jaixora.com", "https://www.jaixora.com")).toBe(true);
    expect(isTrustedOrigin("https://jaixora.com.attacker.example", "https://jaixora.com")).toBe(
      false,
    );
    expect(isTrustedOrigin("http://www.jaixora.com", "https://jaixora.com")).toBe(false);
    expect(isTrustedOrigin(null, "https://jaixora.com")).toBe(false);
  });
});
describe("tuition estimate", () => {
  it("calculates transparent monthly group tuition per learner", () => {
    const estimate = calculate({ ...defaults, groupHours: 8 }, prices);
    expect(estimate.monthly).toBe(960);
    expect(estimate.effective).toBe(120);
    expect(estimate.hours).toBe(8);
  });
  it("includes private lessons and a catalog discount in the hourly estimate", () => {
    const estimate = calculate(
      { ...defaults, privateHours: 2, groupHours: 8, discount: "discount_10" },
      [
        ...prices,
        {
          code: "discount_10",
          label: "Ten percent",
          amount: 10,
          kind: "discount",
          waives_plan: false,
        },
      ],
    );
    expect(estimate.monthly).toBe(1404);
    expect(estimate.effective).toBe(140.4);
  });
  it("spreads annual price into monthly amount but shows its full first payment", () => {
    const estimate = calculate({ ...defaults, groupHours: 0, subscription: "ai_year" }, prices);
    expect(estimate.monthly).toBeCloseTo(3990 / 12);
    expect(estimate.first).toBe(3990);
  });
  it("applies a configured teacher package waiver and does not guess missing travel fees", () => {
    const catalog = prices.map((p) =>
      p.code === "hybrid_smart" ? { ...p, waives_plan: true } : p,
    );
    const estimate = calculate(
      {
        ...defaults,
        location: "home",
        groupHours: 8,
        visits: 4,
        plan: true,
        subscription: "hybrid_smart",
      },
      catalog,
    );
    expect(estimate.items.some((x) => x.label.includes("ยกเว้นค่าแผน"))).toBe(true);
    expect(estimate.travelPending).toBe(true);
  });
  it("rejects home visits averaging less than two hours per session", () => {
    expect(() =>
      calculate({ ...defaults, location: "home", groupHours: 4, visits: 3 }, prices),
    ).toThrow("2 ชั่วโมงต่อครั้งเรียน");
  });
  it("rejects a negative browser-supplied number", () => {
    expect(() => calculate({ ...defaults, groupHours: -1 }, prices)).toThrow();
  });
});
describe("parent intake", () => {
  it("requires a parent, student nickname, listed grade, guardian consent and a valid phone", () => {
    const value = {
      requestId: "019b0000-0000-7000-8000-000000000001",
      parent: "ผู้ปกครอง",
      phone: "064-242-5244",
      line: "@jaixora",
      nickname: "น้องเอ",
      grade: "ป.6",
      school: "",
      targetSchool: "โรงเรียนสระบุรีวิทยาคม",
      year: 2570,
      program: "ห้องเรียนทั่วไป",
      weak: [subjects[0]],
      format: "ยังไม่แน่ใจ",
      budget: budgets[1],
      consent: true,
      website: "",
      selection: null,
    };
    const parsed = inquiry.safeParse(value);
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.phone).toBe("0642425244");
    expect(inquiry.safeParse({ ...value, consent: false }).success).toBe(false);
    expect(inquiry.safeParse({ ...value, phone: "123" }).success).toBe(false);
    expect(inquiry.safeParse({ ...value, grade: "ป.4" }).success).toBe(false);
    expect(inquiry.safeParse({ ...value, requestId: "bad", address: "unnecessary" }).success).toBe(
      false,
    );
  });
  it("neutralizes spreadsheet formula cells and quotes embedded quotes", () => {
    expect(csvCell("=2+2")).toBe('"\'=2+2"');
    expect(csvCell('O"Brien')).toBe('"O""Brien"');
    expect(csvCell("hello")).toBe('"hello"');
  });
});
