"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { academyPath } from "@/lib/paths";
import { useHydrated } from "@/components/useHydrated";

type Skill = {
  skillCode: string;
  skillLabel: string;
  recommendedPriority: number;
  confidence: string;
};

export function TeacherAssessmentActions({
  attemptId,
  seriesId,
  phase,
  skills,
  priorities,
}: {
  attemptId: string;
  seriesId: string;
  phase: "before" | "after";
  skills: Skill[];
  priorities: { skillCode: string; rank: number }[];
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<string[]>(() =>
    priorities.length
      ? priorities
          .slice()
          .sort((a, b) => a.rank - b.rank)
          .map((item) => item.skillCode)
      : skills
          .slice()
          .sort((a, b) => a.recommendedPriority - b.recommendedPriority)
          .slice(0, 3)
          .map((item) => item.skillCode),
  );
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const ready = useHydrated();

  function toggle(code: string) {
    setSelected((current) =>
      current.includes(code)
        ? current.filter((value) => value !== code)
        : current.length < 3
          ? [...current, code]
          : current,
    );
  }

  async function post(url: string, body: unknown, success: string) {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(academyPath(url), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        setMessage(result.error || "บันทึกไม่ได้");
        return;
      }
      setMessage(success);
      router.refresh();
    } catch {
      setMessage("เชื่อมต่อระบบไม่ได้ กรุณาลองอีกครั้ง");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="teacher-actions card">
      {phase === "before" ? (
        <>
          <h2>เลือก 3 เรื่องที่จะสอนก่อน</h2>
          <p>ระบบจัดอันดับทักษะที่ควรทบทวนเป็นข้อเสนอแนะ ครูเป็นผู้เลือกและปรับได้</p>
          <div className="priority-list">
            {skills.map((skill) => (
              <label className="priority-option" key={skill.skillCode}>
                <input
                  type="checkbox"
                  checked={selected.includes(skill.skillCode)}
                  onChange={() => toggle(skill.skillCode)}
                  disabled={!ready || (!selected.includes(skill.skillCode) && selected.length >= 3)}
                />
                <span>{skill.skillLabel}</span>
                <small>{skill.confidence}</small>
              </label>
            ))}
          </div>
          <button
            className="button"
            type="button"
            disabled={!ready || busy || selected.length !== 3}
            onClick={() =>
              void post(
                "/api/teacher/priorities",
                { attemptId, skillCodes: selected },
                "บันทึก 3 เรื่องเร่งด่วนแล้ว",
              )
            }
          >
            บันทึกหัวข้อที่จะสอนก่อน ({selected.length}/3)
          </button>
          <button
            className="button secondary"
            type="button"
            disabled={!ready || busy}
            onClick={() => void post("/api/teacher/follow-up", { seriesId }, "เปิดแบบวัดหลังเรียนแล้ว")}
          >
            เปิดแบบวัดหลังเรียน
          </button>
        </>
      ) : (
        <>
          <h2>เปรียบเทียบก่อนและหลังเรียน</h2>
          <p>ใช้โจทย์คนละชุดที่จับคู่ทักษะเดียวกัน และแสดง “ควรเช็กเพิ่ม” เมื่อจำนวนข้อยังไม่พอ</p>
          <Link className="button" href={`/teacher/assessments/compare/${seriesId}`}>
            ดูการเปรียบเทียบ
          </Link>
        </>
      )}
      {message && (
        <p role="status" className="form-hint">
          {message}
        </p>
      )}
    </section>
  );
}
