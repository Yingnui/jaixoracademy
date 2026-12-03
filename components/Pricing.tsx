"use client";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { line, locations, subjects } from "@/lib/content";
import { calculate, defaults, money, type Price, type Selection } from "@/lib/tuition";
export function Pricing({ rates }: { rates: Price[] }) {
  const [s, set] = useState<Selection>(defaults);
  const patch = <K extends keyof Selection>(k: K, v: Selection[K]) =>
    set((old) => ({ ...old, [k]: v }));
  if (!rates.length) return <p role="status">ยังไม่มีราคาที่พร้อมแสดง กรุณาสอบถามค่าเรียนกับครู</p>;
  let quote, error;
  try {
    quote = calculate(s, rates);
  } catch (e) {
    error = e instanceof Error ? e.message : "ตรวจสอบข้อมูล";
  }
  const picks = (
    k: "subscription" | "area" | "discount",
    label: string,
    kinds: string[],
    blank: string,
  ) => (
    <label>
      {label}
      <select value={s[k]} onChange={(e) => patch(k, e.target.value)}>
        <option value="">{blank}</option>
        {rates
          .filter((p) => kinds.includes(p.kind))
          .map((p) => (
            <option key={p.code} value={p.code}>
              {p.label} · {money(p.amount)}{" "}
              {p.kind === "discount"
                ? "%"
                : p.kind === "year"
                  ? "บาท/ปี"
                  : p.kind === "area"
                    ? "บาท/ครั้ง"
                    : "บาท/เดือน"}
            </option>
          ))}
      </select>
    </label>
  );
  const num = (
    k: "privateHours" | "groupHours" | "visits" | "days" | "budget",
    label: string,
    min: number,
    max: number,
  ) => (
    <label>
      {label}
      <input
        type="number"
        min={min}
        max={max}
        value={s[k]}
        onChange={(e) => patch(k, Number(e.target.value))}
      />
    </label>
  );
  return (
    <div className="calculator">
      <div>
        <h3>เครื่องคำนวณค่าเรียน</h3>
        <div className="fields">
          <label>
            สถานที่เรียน
            <select
              value={s.location}
              onChange={(e) => patch("location", e.target.value as Selection["location"])}
            >
              {Object.entries(locations).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label>
            วิชาที่สนใจ
            <select
              value={s.subject}
              onChange={(e) => patch("subject", e.target.value as Selection["subject"])}
            >
              {subjects.map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          <label>
            ขนาดกลุ่ม
            <select
              value={s.size}
              onChange={(e) => patch("size", e.target.value as Selection["size"])}
            >
              <option value="large">4–8 คน</option>
              <option value="small">2–3 คน</option>
            </select>
          </label>
          <label>
            ครูที่ต้องการ
            <select value={s.tutor} onChange={(e) => patch("tutor", e.target.value)}>
              <option value="">ให้สถาบันช่วยแนะนำ</option>
              <option>ขอปรึกษาครูพี่นุ้ยเรื่องผู้สอน</option>
            </select>
          </label>
          {num("privateHours", "ชั่วโมงตัวต่อตัวต่อเดือน", 0, 160)}
          {num("groupHours", "ชั่วโมงกลุ่มต่อเดือน", 0, 160)}
          {s.location === "home" && (
            <>
              {num("visits", "จำนวนครั้งที่บ้านต่อเดือน", 1, 80)}
              {picks("area", "พื้นที่และค่าเดินทาง", ["area"], "รอครูยืนยันพื้นที่ / ค่าเดินทาง")}
            </>
          )}
          {picks(
            "subscription",
            "แผนเสริม (ประมาณการ)",
            ["month", "year", "package"],
            "ไม่เลือกแผนเสริม",
          )}
          {picks("discount", "ส่วนลดค่าเรียนกับครู", ["discount"], "ไม่มีส่วนลด")}
          {num("days", "จำนวนวันก่อนสอบ", 1, 2000)}
          {num("budget", "งบต่อเดือน (บาท)", 0, 1000000)}
        </div>
        <label className="check">
          <input
            type="checkbox"
            checked={s.plan}
            onChange={(e) => patch("plan", e.target.checked)}
          />{" "}
          รวมแผนการเรียนฉบับละเอียด
        </label>
      </div>
      <aside className="quote" aria-live="polite">
        <h3>ประมาณการต่อคน</h3>
        {quote ? (
          <>
            <span className="sum">฿{money(quote.monthly)}</span>
            <p>เฉลี่ยต่อเดือน</p>
            <ul>
              {quote.items.map((v, i) => (
                <li key={i}>
                  <span>{v.label}</span>
                  <b>
                    {money(v.amount)} ฿/
                    {v.period === "month" ? "เดือน" : v.period === "year" ? "ปี" : "ครั้ง"}
                  </b>
                </li>
              ))}
            </ul>
            <p>
              เดือนแรก {money(quote.first)} บาท
              <br />
              เรียนกับครู {quote.hours} ชม. · เฉลี่ย {money(quote.effective)} บาท/ชม. หลังส่วนลด
            </p>
            {quote.travelPending && (
              <p>
                <strong>ยังไม่รวมค่าเดินทาง รอยืนยันกับครู</strong>
              </p>
            )}
            <p>{quote.guidance}</p>
            <a className="button" href={line}>
              ปรึกษาค่าเรียนทาง LINE <ArrowRight size={16} />
            </a>
          </>
        ) : (
          <p role="alert">{error?.startsWith("[") ? "กรุณาตรวจช่วงตัวเลขที่กรอก" : error}</p>
        )}
      </aside>
    </div>
  );
}
