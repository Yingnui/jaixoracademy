"use client";

import { useState } from "react";
import { academyPath } from "@/lib/paths";
import { useHydrated } from "@/components/useHydrated";

export type ExamAccessCode = {
  id: string;
  campaignCode: string;
  status: "active" | "redeemed" | "started" | "completed" | "expired" | "cancelled";
  createdAt: string;
  expiresAt: string;
  redeemedAt: string | null;
};

const statusLabels: Record<ExamAccessCode["status"], string> = {
  active: "พร้อมใช้",
  redeemed: "ผูกกับบัญชีนักเรียนแล้ว",
  started: "เริ่มสอบแล้ว",
  completed: "ใช้ครบแล้ว",
  expired: "หมดอายุ",
  cancelled: "ยกเลิก",
};

const dateLabel = (value: string) =>
  new Intl.DateTimeFormat("th-TH", {
    dateStyle: "medium",
    timeZone: "Asia/Bangkok",
  }).format(new Date(value));

export function ExamCodeManager({
  initialCodes,
  canIssue,
}: {
  initialCodes: ExamAccessCode[];
  canIssue: boolean;
}) {
  const [codes, setCodes] = useState(initialCodes);
  const [campaignCode, setCampaignCode] = useState("free-2570");
  const [validDays, setValidDays] = useState(7);
  const [newCode, setNewCode] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const ready = useHydrated();

  async function issue(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canIssue) return;
    setBusy(true);
    setMessage("");
    setNewCode("");
    try {
      const response = await fetch(academyPath("/api/admin/exam-codes"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ campaignCode, validDays }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        setMessage(result.error || "สร้างรหัสสอบไม่ได้");
        return;
      }
      setNewCode(result.code);
      setCodes((current) =>
        [
          {
            id: result.id,
            campaignCode: result.campaignCode,
            status: "active" as const,
            createdAt: new Date().toISOString(),
            expiresAt: result.expiresAt,
            redeemedAt: null,
          },
          ...current,
        ].slice(0, 50),
      );
      setMessage("แสดงรหัสครั้งนี้ครั้งเดียว กรุณาส่งให้ผู้ปกครองผ่านช่องทางที่ตกลง");
    } catch {
      setMessage("เชื่อมต่อระบบไม่ได้ หากระบบสร้างรหัสสำเร็จแล้ว ให้ตรวจรายการล่าสุดก่อนลองซ้ำ");
    } finally {
      setBusy(false);
    }
  }

  async function cancel(id: string) {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(academyPath("/api/admin/exam-codes"), {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action: "cancel" }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        setMessage(result.error || "ยกเลิกรหัสไม่ได้");
        return;
      }
      setCodes((current) =>
        current.map((row) => (row.id === id ? { ...row, status: "cancelled" } : row)),
      );
      setMessage("ยกเลิกรหัสแล้ว");
    } catch {
      setMessage("เชื่อมต่อระบบไม่ได้ กรุณาตรวจรายการรหัสอีกครั้ง");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="exam-code-manager">
      <section className="card">
        <h2>ออกรหัสสอบฟรี</h2>
        {canIssue ? (
          <form
            action={academyPath("/api/admin/exam-codes")}
            className="fields"
            method="post"
            onSubmit={issue}
          >
            <label>
              แคมเปญ
              <input
                disabled={!ready || busy}
                maxLength={40}
                required
                value={campaignCode}
                onChange={(event) => setCampaignCode(event.target.value.toLowerCase())}
              />
            </label>
            <label>
              อายุรหัส
              <select
                disabled={!ready || busy}
                value={validDays}
                onChange={(event) => setValidDays(Number(event.target.value))}
              >
                {[1, 3, 7, 14, 30].map((days) => (
                  <option value={days} key={days}>
                    {days} วัน
                  </option>
                ))}
              </select>
            </label>
            <button className="button" disabled={busy || !ready}>
              {!ready ? "กำลังเตรียมระบบ" : busy ? "กำลังสร้าง" : "สร้างรหัสหนึ่งสิทธิ์"}
            </button>
          </form>
        ) : (
          <p className="form-hint">ปิดการออกรหัสไว้จนกว่าระบบสอบและชุดข้อสอบจะได้รับอนุมัติให้เปิด</p>
        )}
        {newCode && (
          <div className="notice-card" role="status">
            <strong>รหัสใหม่ · แสดงครั้งเดียว</strong>
            <p className="exam-access-code-value">{newCode}</p>
            <button
              className="button secondary"
              type="button"
              onClick={() => navigator.clipboard?.writeText(newCode)}
            >
              คัดลอกรหัส
            </button>
          </div>
        )}
        {message && (
          <p className="form-hint" role="status">
            {message}
          </p>
        )}
      </section>

      <section className="card">
        <h2>รหัสล่าสุด</h2>
        {codes.length ? (
          <div className="exam-code-list">
            {codes.map((row) => (
              <article className="exam-code-row" key={row.id}>
                <div>
                  <strong>{row.campaignCode}</strong>
                  <p>
                    {statusLabels[row.status]} · หมดอายุ {dateLabel(row.expiresAt)}
                  </p>
                </div>
                {row.status === "active" && canIssue && (
                  <button
                    className="danger-button"
                    type="button"
                    disabled={busy || !ready}
                    onClick={() => cancel(row.id)}
                  >
                    ยกเลิก
                  </button>
                )}
              </article>
            ))}
          </div>
        ) : (
          <p>ยังไม่มีรหัสสอบ</p>
        )}
      </section>
    </div>
  );
}
