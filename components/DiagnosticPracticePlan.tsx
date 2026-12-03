"use client";

import { useState } from "react";

export type DiagnosticSkill = {
  subject: string;
  label: string;
  total: number;
  correct: number | null;
};

export function DiagnosticPracticePlan({
  skills,
  today,
}: {
  skills: DiagnosticSkill[];
  today: string;
}) {
  const [horizon, setHorizon] = useState("30");
  const [examDate, setExamDate] = useState("");
  const days =
    horizon === "exam"
      ? Math.ceil((Date.parse(examDate) - Date.parse(today)) / 86400000)
      : Number(horizon);
  const ranked = skills
    .filter((s) => s.total >= 3 && s.correct !== null && s.correct < s.total)
    .sort((a, b) => a.correct! / a.total - b.correct! / b.total || b.total - a.total)
    .slice(0, 3);
  return (
    <section>
      <h2>แผนฝึกด้วยตนเอง</h2>
      <label>
        ระยะเวลาฝึก{" "}
        <select value={horizon} onChange={(e) => setHorizon(e.target.value)}>
          {[7, 30, 60, 90, 180].map((n) => (
            <option key={n} value={n}>
              {n} วัน
            </option>
          ))}
          <option value="exam">จนถึงวันสอบ</option>
        </select>
      </label>
      {horizon === "exam" && (
        <label>
          วันที่สอบ{" "}
          <input
            type="date"
            min={today}
            value={examDate}
            onChange={(e) => setExamDate(e.target.value)}
          />
        </label>
      )}
      {!Number.isFinite(days) || days < 1 ? (
        <p>เลือกวันที่สอบหลังวันนี้เพื่อคำนวณช่วงฝึก</p>
      ) : ranked.length ? (
        <>
          <p>
            ใน {days} วัน ลองแบ่งเป็น {Math.ceil(days / 7)} ช่วง ช่วงละไม่เกินหนึ่งสัปดาห์ ฝึกครั้งละ 15 นาที
            สลับทักษะตามลำดับนี้
          </p>
          <ol>
            {ranked.map((s) => (
              <li key={s.subject + s.label}>
                {s.label} · ลองทำโจทย์ด้วยตนเอง อธิบายวิธีคิด แล้วเทียบกับวิธีของครู
              </li>
            ))}
          </ol>
          <p>เมื่อจบแต่ละช่วง ให้ทำโจทย์ใหม่ในทักษะเดิมและจดสิ่งที่ยังต้องถามครู</p>
        </>
      ) : (
        <p>ยังไม่มีทักษะที่ต้องจัดลำดับจากผลชุดนี้ ลองทบทวนโจทย์กับครู และวัดเพิ่มในทักษะที่มีข้อมูลน้อย</p>
      )}
    </section>
  );
}
