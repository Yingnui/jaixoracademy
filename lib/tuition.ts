import { z } from "zod";
import { subjects } from "./content";
export type Price = {
  code: string;
  label: string;
  amount: number;
  kind: string;
  waives_plan: boolean;
  status?: "draft" | "published" | "archived";
  valid_from?: string;
  valid_until?: string | null;
};
const hours = z.coerce.number().int().min(0).max(160);
export const selection = z.object({
  location: z.enum(["online", "tutor", "home"]),
  subject: z.enum(subjects),
  size: z.enum(["small", "large"]),
  tutor: z.string().trim().max(80),
  privateHours: hours,
  groupHours: hours,
  visits: z.coerce.number().int().min(0).max(80),
  area: z.string().max(60),
  subscription: z.string().max(60),
  discount: z.string().max(60),
  plan: z.boolean(),
  days: z.coerce.number().int().min(1).max(2000),
  budget: z.coerce.number().int().min(0).max(1000000),
});
export type Selection = z.infer<typeof selection>;
export const defaults: Selection = {
  location: "online",
  subject: subjects[0],
  size: "large",
  tutor: "",
  privateHours: 0,
  groupHours: 8,
  visits: 4,
  area: "",
  subscription: "",
  discount: "",
  plan: false,
  days: 120,
  budget: 2000,
};
export const money = (v: number) =>
  new Intl.NumberFormat("th-TH", { maximumFractionDigits: 2 }).format(v);
export function calculate(raw: Selection, prices: Price[]) {
  const s = selection.parse(raw);
  const get = (code: string, kinds: string[]) => {
    const row = prices.find((p) => p.code === code && kinds.includes(p.kind));
    if (!row) throw Error("รายการนี้ยังไม่มีราคาที่ใช้ได้ กรุณาเลือกใหม่");
    return row;
  };
  const hours = s.privateHours + s.groupHours;
  const items: { label: string; amount: number; period: "month" | "year" | "once" }[] = [];
  let eligible = false;
  for (const [size, qty] of [
    ["private", s.privateHours],
    [s.size, s.groupHours],
  ] as const) {
    if (!qty) continue;
    const row = get(s.location + "_" + size, ["hour"]);
    eligible ||= row.waives_plan;
    items.push({
      label: row.label + " · " + qty + " ชม. × " + money(row.amount),
      amount: qty * row.amount,
      period: "month",
    });
  }
  const tuition = items.reduce((sum, r) => sum + r.amount, 0);
  if (s.discount) {
    const p = get(s.discount, ["discount"]);
    items.push({
      label: p.label + " (" + p.amount + "%)",
      amount: -Math.round(tuition * p.amount) / 100,
      period: "month",
    });
  }
  let travelPending = false;
  if (s.location === "home" && hours) {
    if (!s.visits || hours < 2 * s.visits)
      throw Error("กรุณาจัดชั่วโมงเรียนรวมไม่น้อยกว่า 2 ชั่วโมงต่อครั้งเรียน");
    if (s.area) {
      const p = get(s.area, ["area"]);
      items.push({
        label: p.label + " · " + s.visits + " ครั้ง",
        amount: s.visits * p.amount,
        period: "month",
      });
    } else travelPending = true;
  }
  if (s.subscription) {
    const p = get(s.subscription, ["month", "year", "package"]);
    eligible ||= p.waives_plan;
    items.push({ label: p.label, amount: p.amount, period: p.kind === "year" ? "year" : "month" });
  }
  if (s.plan) {
    const p = get("plan", ["once"]);
    items.push({
      label: p.label + (eligible ? " · ยกเว้นค่าแผน" : ""),
      amount: eligible ? 0 : p.amount,
      period: "once",
    });
  }
  const sum = (period: string) =>
    items.filter((i) => i.period === period).reduce((a, b) => a + b.amount, 0);
  const monthly = sum("month") + sum("year") / 12;
  return {
    items,
    monthly,
    first: sum("month") + sum("year") + sum("once"),
    hours,
    effective: hours ? Math.max(0, monthly) / hours : 0,
    travelPending,
    guidance:
      (s.days <= 60 ? "แบ่งเวลาฝึกทำโจทย์จับเวลา" : "เริ่มจากทบทวนทักษะพื้นฐาน") +
      "วิชา" +
      s.subject +
      (hours
        ? " ประมาณ " + money(hours / 4) + " ชม./สัปดาห์ (คิด 4 สัปดาห์/เดือน)"
        : " แล้วนัดครูประเมินชั่วโมงที่เหมาะสม") +
      (s.budget && monthly > s.budget ? " · เกินงบที่ตั้งไว้ ลองลดชั่วโมงหรือเปลี่ยนเป็นกลุ่ม" : ""),
  };
}
