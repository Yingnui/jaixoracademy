"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AssessmentStart } from "@/components/AssessmentStart";
import { useHydrated } from "@/components/useHydrated";
import { academyPath } from "@/lib/paths";
import type { ExamTargets } from "@/lib/exam";

type Redemption = {
  id: string;
  status: "redeemed" | "started" | "completed";
  expiresAt: string;
  attemptId: string | null;
};

export function ExamAccessCode({
  targets,
  initial,
}: {
  targets: ExamTargets;
  initial: {
    grade?: string;
    schoolId?: string;
    roomChoiceId?: string;
    phase?: string;
    seriesId?: string;
  };
}) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [redemption, setRedemption] = useState<Redemption | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const ready = useHydrated();

  async function redeem(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch(academyPath("/api/assessment/redeem"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: code.trim().toUpperCase() }),
      });
      const result = (await response.json().catch(() => ({}))) as Redemption & { error?: string };
      if (!response.ok) {
        setError(result.error || "ตรวจรหัสไม่ได้ กรุณาตรวจอีกครั้งหรือติดต่อผู้ปกครอง");
        return;
      }
      setRedemption(result);
      if (result.attemptId && result.status === "started") {
        router.replace(`/assessment/take/${result.attemptId}`);
      } else if (result.attemptId && result.status === "completed") {
        router.replace(`/assessment/result/${result.attemptId}`);
      }
    } catch {
      setError("เชื่อมต่อระบบตรวจรหัสไม่ได้ กรุณาลองอีกครั้ง");
    } finally {
      setBusy(false);
    }
  }

  if (redemption?.status === "redeemed") {
    return (
      <div className="exam-access-flow">
        <div className="notice-card" role="status">
          <strong>ใช้รหัสเข้าสอบแล้ว</strong>
          <p>
            รหัสนี้ใช้ได้หนึ่งครั้งและหมดอายุ{" "}
            {new Date(redemption.expiresAt).toLocaleDateString("th-TH", {
              timeZone: "Asia/Bangkok",
            })}
          </p>
        </div>
        <AssessmentStart targets={targets} initial={initial} />
      </div>
    );
  }

  return (
    <form
      action={academyPath("/api/assessment/redeem")}
      className="register-card fields"
      method="post"
      onSubmit={redeem}
    >
      <h2>ใส่รหัสสอบฟรี</h2>
      <p>เข้าสู่ระบบด้วยบัญชีนักเรียนที่ผู้ปกครองหรือเจ้าหน้าที่จัดเตรียมไว้ แล้วกรอกรหัสที่ได้รับ</p>
      <label>
        รหัสเข้าสอบ
        <input
          autoComplete="off"
          autoCapitalize="characters"
          disabled={!ready || busy}
          maxLength={18}
          pattern="JX-FREE-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{10}"
          placeholder="JX-FREE-XXXXXXXXXX"
          required
          value={code}
          onChange={(event) => setCode(event.target.value.toUpperCase())}
        />
      </label>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <button className="button" disabled={busy || !ready}>
        {!ready ? "กำลังเตรียมระบบ" : busy ? "กำลังตรวจรหัส" : "ตรวจรหัสและเลือกโรงเรียน"}
      </button>
      <p className="form-hint">ไม่มีข้อกำหนดให้กดไลก์หรือต้องแชร์โพสต์เพื่อใช้สิทธิ์สอบฟรี</p>
    </form>
  );
}
