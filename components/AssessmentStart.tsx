"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { ExamTargets } from "@/lib/exam";
import { academyPath } from "@/lib/paths";

export function AssessmentStart({
  targets,
  initial,
}: {
  targets: ExamTargets;
  initial?: {
    grade?: string;
    schoolId?: string;
    roomChoiceId?: string;
    phase?: string;
    seriesId?: string;
  };
}) {
  const router = useRouter();
  const [grade, setGrade] = useState(initial?.grade === "ป.4" || initial?.grade === "ป.5" ? initial.grade : "ป.6");
  const [schoolId, setSchoolId] = useState(initial?.schoolId || targets.schools[0]?.id || "");
  const [roomChoiceId, setRoomChoiceId] = useState(initial?.roomChoiceId || "");
  const [phase, setPhase] = useState(initial?.phase === "after" ? "after" : "before");
  const seriesId = initial?.seriesId || "";
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const rooms = targets.roomChoices.filter((room) => room.schoolId === schoolId);

  async function start(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch(academyPath("/api/assessment/start"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          grade,
          schoolId,
          roomChoiceId,
          phase,
          seriesId: phase === "after" ? seriesId : null,
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(result.error || "เริ่มแบบวัดไม่ได้ กรุณาลองใหม่อีกครั้ง");
        return;
      }
      router.push("/assessment/take/" + result.attemptId);
    } catch {
      setError("เชื่อมต่อระบบเริ่มแบบวัดไม่ได้ กรุณาลองอีกครั้ง");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="register-card fields" onSubmit={start}>
      <label>
        ระดับชั้นปัจจุบัน
        <select value={grade} onChange={(event) => setGrade(event.target.value)}>
          <option>ป.4</option>
          <option>ป.5</option>
          <option>ป.6</option>
        </select>
      </label>
      <label>
        โรงเรียนเป้าหมาย
        <select
          required
          value={schoolId}
          onChange={(event) => {
            setSchoolId(event.target.value);
            setRoomChoiceId("");
          }}
        >
          {targets.schools.map((school) => (
            <option key={school.id} value={school.id}>
              {school.label}
            </option>
          ))}
        </select>
      </label>
      <label>
        ประเภทห้องที่สนใจ
        <select
          required
          value={roomChoiceId}
          onChange={(event) => setRoomChoiceId(event.target.value)}
        >
          <option value="">เลือกประเภทห้อง</option>
          {rooms.map((room) => (
            <option key={room.id} value={room.id}>
              {room.label}
            </option>
          ))}
        </select>
      </label>
      {rooms.find((room) => room.id === roomChoiceId)?.requiresConfirmation && (
        <p className="form-hint">
          ประเภทห้องใช้เลือกแนวทางเบื้องต้น ครูจะยืนยันรายละเอียดก่อนกำหนดชุดเสริมของโรงเรียน
        </p>
      )}
      <label>
        รอบการวัด
        <select value={phase} onChange={(event) => setPhase(event.target.value)}>
          <option value="before">ก่อนเรียน</option>
          {seriesId && <option value="after">หลังเรียน</option>}
        </select>
      </label>
      {phase === "after" && !seriesId && (
        <p className="form-error" role="alert">
          แบบวัดหลังเรียนต้องเปิดโดยครูจากผลก่อนเรียน
        </p>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <button
        className="button"
        disabled={busy || !schoolId || !roomChoiceId || (phase === "after" && !seriesId)}
      >
        {busy ? "กำลังเตรียมแบบวัด" : phase === "before" ? "เริ่มแบบวัดก่อนเรียน" : "เริ่มแบบวัดหลังเรียน"}
      </button>
      <p className="form-hint">ระบบจะสุ่มลำดับข้อและบันทึกคำตอบให้อัตโนมัติ ไม่มีการเปิดเฉลยระหว่างทำ</p>
    </form>
  );
}
