"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { academyPath } from "@/lib/paths";

export type PolicyRevision = {
  version: string;
  status: "draft" | "published" | "archived";
  effectiveFrom: string;
  effectiveUntil: string | null;
  configuration: Record<string, unknown>;
};

const emptyPolicy = {
  version: "tuition-v2-new",
  products: [],
  discounts: [{
    code: "multi_subject", status: "draft", priority: 100, stackable: true, eligibility: {},
    minimumSubjects: 2, minimumMonths: 1, minimumMinutes: 1, minimumSatang: 0,
    requiresCode: false, requiresApproval: false, segment: "public",
    effect: { type: "volume", tiers: [
      { subjects: 1, basisPoints: 0 }, { subjects: 2, basisPoints: 500 }, { subjects: 3, basisPoints: 1000 },
      { subjects: 4, basisPoints: 1500 }, { subjects: 5, basisPoints: 2000 },
    ] },
  }],
  stacking: "additive",
  capBasisPoints: 2500,
  homeMinimumMinutes: 120,
  scoreBands: [
    { minimum: 0, maximum: 39, label: "ควรเสริมพื้นฐาน" },
    { minimum: 40, maximum: 59, label: "ควรพัฒนาต่อ" },
    { minimum: 60, maximum: 79, label: "ต่อยอดตามเป้าหมาย" },
    { minimum: 80, maximum: 89, label: "ฝึกโจทย์ระดับสูง" },
    { minimum: 90, maximum: 100, label: "ทบทวนและรักษาความแม่นยำ" },
  ],
};

const isoToday = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" });
const formatPolicy = (revision?: PolicyRevision) => JSON.stringify(revision?.configuration ?? emptyPolicy, null, 2);

export function PolicyEditor({ canPublish, policies }: { canPublish: boolean; policies: PolicyRevision[] }) {
  const router = useRouter();
  const initial = policies.find((item) => item.status === "draft") ?? policies[0];
  const [selected, setSelected] = useState(initial?.version ?? "new");
  const [version, setVersion] = useState(initial?.version ?? String(emptyPolicy.version));
  const [effectiveFrom, setEffectiveFrom] = useState(initial?.effectiveFrom ?? isoToday());
  const [effectiveUntil, setEffectiveUntil] = useState(initial?.effectiveUntil ?? "");
  const [configuration, setConfiguration] = useState(formatPolicy(initial));
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  function loadRevision(value: string) {
    setSelected(value);
    const revision = policies.find((item) => item.version === value);
    setVersion(revision?.version ?? "tuition-v2-new");
    setEffectiveFrom(revision?.effectiveFrom ?? isoToday());
    setEffectiveUntil(revision?.effectiveUntil ?? "");
    setConfiguration(formatPolicy(revision));
    setMessage("");
  }
  async function saveDraft() {
    setBusy(true);
    setMessage("");
    try {
      const parsed = JSON.parse(configuration);
      const response = await fetch(academyPath("/api/tuition/policy"), {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "save", version, effectiveFrom, effectiveUntil: effectiveUntil || null, configuration: parsed }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "บันทึกฉบับร่างไม่ได้");
      setMessage("บันทึกฉบับร่างแล้ว ส่วนลดและสิทธิ์จะยังไม่ถูกใช้จนกว่าจะเผยแพร่");
      setSelected(version);
      router.refresh();
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : "ตรวจ JSON และลองอีกครั้ง");
    } finally { setBusy(false); }
  }
  async function publish() {
    if (!canPublish || !window.confirm(`เผยแพร่นโยบาย ${version} ตามวันที่มีผลที่กำหนดหรือไม่?`)) return;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(academyPath("/api/tuition/policy"), {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "publish", version }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "เผยแพร่นโยบายไม่ได้");
      setMessage("เผยแพร่แล้วตามวันที่มีผลที่กำหนด");
      router.refresh();
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : "เผยแพร่นโยบายไม่ได้");
    } finally { setBusy(false); }
  }

  return <section className="policy-editor register-card">
    <div className="fields">
      <label>ฉบับนโยบาย<select value={selected} onChange={(event) => loadRevision(event.currentTarget.value)}>
        <option value="new">สร้างฉบับร่างใหม่</option>{policies.map((item) => <option value={item.version} key={item.version}>{item.version} · {item.status}</option>)}
      </select></label>
      <label>รหัสเวอร์ชัน<input maxLength={80} pattern="[A-Za-z0-9._-]+" disabled={policies.some((item) => item.version === selected && item.status !== "draft")} value={version} onChange={(event) => setVersion(event.currentTarget.value)} /></label>
      <label>เริ่มมีผลวันที่<input type="date" value={effectiveFrom} onChange={(event) => setEffectiveFrom(event.currentTarget.value)} /></label>
      <label>สิ้นสุดวันที่ (ไม่บังคับ)<input type="date" value={effectiveUntil} onChange={(event) => setEffectiveUntil(event.currentTarget.value)} /></label>
    </div>
    <label className="policy-json">การตั้งค่าแพ็กเกจ สิทธิ์ ส่วนลด และเกณฑ์คะแนน
      <textarea spellCheck={false} rows={28} value={configuration} onChange={(event) => setConfiguration(event.currentTarget.value)} />
    </label>
    <p className="tuition-note">ให้รหัสสินค้าใน packages ตรงกับรหัสราคาที่เผยแพร่ในหน้าจัดการราคา กำหนด status เป็น draft ไว้ก่อนตรวจสอบ ส่วนลดพิเศษที่ต้องตรวจสิทธิ์หรือโควตาจะไม่ถูกนำมาใช้โดยอัตโนมัติ</p>
    <div className="actions">
      <button type="button" className="button" disabled={busy || !version || !effectiveFrom} onClick={saveDraft}>บันทึกฉบับร่าง</button>
      {canPublish && <button type="button" className="button secondary" disabled={busy || !version} onClick={publish}>เผยแพร่ฉบับนี้</button>}
    </div>
    {!canPublish && <p>บัญชีนี้บันทึกฉบับร่างได้ การเผยแพร่ต้องใช้บัญชี Super Admin</p>}
    {message && <p role="status">{message}</p>}
  </section>;
}
