import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { api, examStaffToken } from "@/lib/server";

export const metadata: Metadata = {
  title: "ผลวัดระดับนักเรียน",
  robots: { index: false, follow: false },
};

type Attempt = {
  attemptId: string;
  seriesId: string;
  learnerId: string;
  nickname: string;
  grade: string;
  school: string;
  room: string;
  phase: "before" | "after";
  status: "in_progress" | "submitted" | "expired";
  submittedAt: string | null;
  totalQuestions: number;
  correctQuestions: number;
};

export default async function TeacherAssessmentsPage() {
  const token = await examStaffToken();
  if (!token) redirect("/teacher/login");
  let attempts: Attempt[] = [];
  let unavailable = false;
  try {
    attempts = await api<Attempt[]>(
      "/rest/v1/rpc/academy_exam_teacher_attempts",
      { p_limit: 100 },
      token,
    );
  } catch {
    unavailable = true;
  }
  return (
    <section className="wrap page">
      <p className="eyebrow">พื้นที่ครู</p>
      <div className="teacher-heading">
        <div>
          <h1>ผลวัดระดับนักเรียน</h1>
          <p>แสดงเฉพาะนักเรียนที่ได้รับมอบหมายสำหรับบัญชีครู</p>
        </div>
        <Link className="button secondary" href="/teacher/question-bank">
          คลังคำถามรอตรวจ
        </Link>
      </div>
      {unavailable ? (
        <div className="notice-card" role="alert">
          <p>ยังอ่านผลไม่ได้ ตรวจสิทธิ์ครูและการเชื่อมต่อ Academy Supabase</p>
        </div>
      ) : attempts.length === 0 ? (
        <div className="empty-state">
          <h2>ยังไม่มีผลวัดระดับ</h2>
          <p>เมื่อมีนักเรียนส่งแบบวัดที่ครูดูแล ผลจะแสดงที่นี่</p>
        </div>
      ) : (
        <div className="teacher-attempt-list">
          {attempts.map((attempt) => (
            <article className="teacher-attempt card" key={attempt.attemptId}>
              <div>
                <h2>
                  {attempt.nickname} · {attempt.grade}
                </h2>
                <p>
                  {attempt.school} · {attempt.room}
                </p>
                <span className="status-pill">
                  {attempt.phase === "before" ? "ก่อนเรียน" : "หลังเรียน"} ·{" "}
                  {attempt.status === "submitted"
                    ? "ส่งแล้ว"
                    : attempt.status === "in_progress"
                      ? "กำลังทำ"
                      : "หมดเวลา"}
                </span>
              </div>
              <div className="teacher-attempt-score">
                {attempt.status === "submitted" ? (
                  <strong>
                    {attempt.correctQuestions}/{attempt.totalQuestions}
                  </strong>
                ) : (
                  <span>ยังไม่มีคะแนน</span>
                )}
                {attempt.status === "submitted" && (
                  <Link className="text-link" href={`/teacher/assessments/${attempt.attemptId}`}>
                    เปิดรายงาน
                  </Link>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
