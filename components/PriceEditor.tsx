"use client";
import { useState } from "react";
import { Plus, Save } from "lucide-react";
import type { PriceRecord } from "@/lib/server";
import { academyPath } from "@/lib/paths";
const kinds = {
  hour: "รายชั่วโมง",
  month: "รายเดือน",
  year: "รายปี",
  package: "แพ็กเกจ",
  once: "ครั้งเดียว",
  discount: "ส่วนลด (%)",
  area: "ค่าเดินทางต่อครั้ง",
};
const blank = {
  id: null as string | null,
  code: "",
  label: "",
  kind: "hour" as keyof typeof kinds,
  amount: "",
  status: "draft",
  valid_from: "2026-12-02",
  valid_until: "",
  waives_plan: false,
};
function Form({ price }: { price: typeof blank }) {
  return (
    <form className="price-fields" action={academyPath("/api/prices")} method="post">
      {price.id && <input type="hidden" name="id" value={price.id} />}
      <label>
        รหัส
        <input
          name="code"
          defaultValue={price.code}
          required
          maxLength={60}
          pattern="[a-z][a-z0-9_]{0,59}"
          placeholder="เช่น online_large"
          readOnly={Boolean(price.id)}
        />
      </label>
      <label>
        ชื่อรายการ
        <input name="label" defaultValue={price.label} required maxLength={100} />
      </label>
      <label>
        ประเภท
        <select name="kind" defaultValue={price.kind} disabled={Boolean(price.id)}>
          {Object.entries(kinds).map(([v, label]) => (
            <option value={v} key={v}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label>
        ราคา
        <input
          name="amount"
          defaultValue={price.amount}
          required
          type="number"
          min="0"
          max="9999999"
          step=".01"
        />
      </label>
      <label>
        แสดงผล
        <select name="status" defaultValue={price.status}>
          <option value="draft">แบบร่าง</option>
          <option value="published">เผยแพร่</option>
          <option value="archived">เก็บถาวร</option>
        </select>
      </label>
      <label>
        เริ่มใช้
        <input type="date" name="valid_from" defaultValue={price.valid_from} required />
      </label>
      <label>
        วันสิ้นสุด
        <input type="date" name="valid_until" defaultValue={price.valid_until || ""} />
      </label>
      <label className="check-inline">
        <input type="checkbox" name="waives_plan" defaultChecked={price.waives_plan} />{" "}
        ยกเว้นค่าแผนละเอียด
      </label>
      <button className="button small">
        <Save size={14} /> บันทึกราคา
      </button>
    </form>
  );
}
export function PriceEditor({ prices }: { prices: PriceRecord[] }) {
  const [adding, setAdding] = useState(false);
  return (
    <>
      <div className="price-editor">
        {prices.length === 0 ? (
          <p>ยังไม่มีราคาในระบบ สามารถเพิ่มราคาฉบับร่างด้านล่างได้</p>
        ) : (
          prices.map((p) => (
            <section className="price-row" key={p.id}>
              <Form
                price={{
                  ...p,
                  kind: p.kind as keyof typeof kinds,
                  amount: String(p.amount),
                  valid_until: p.valid_until || "",
                  waives_plan: p.waives_plan,
                }}
              />
              <p className="price-kind">
                {kinds[p.kind as keyof typeof kinds]} ·{" "}
                {p.status === "published"
                  ? "เผยแพร่"
                  : p.status === "archived"
                    ? "เก็บถาวร"
                    : "แบบร่าง"}{" "}
                · เริ่ม {p.valid_from || "ไม่ระบุ"}
              </p>
            </section>
          ))
        )}
      </div>
      {adding ? (
        <section className="price-new">
          <h2>เพิ่มอัตราค่าเรียนหรือส่วนลด</h2>
          <Form price={blank} />
          <button className="text-button" onClick={() => setAdding(false)}>
            ปิด
          </button>
        </section>
      ) : (
        <button
          className="button secondary"
          style={{ marginTop: 18 }}
          onClick={() => setAdding(true)}
        >
          <Plus size={16} /> เพิ่มราคา
        </button>
      )}
    </>
  );
}
