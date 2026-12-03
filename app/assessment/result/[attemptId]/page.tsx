import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { api, examStudentToken } from "@/lib/server";
import { subjectLabels } from "@/lib/exam";
import { PublishedTuitionPlanner } from "@/components/PublishedTuitionPlanner";
import { subjects } from "@/lib/content";
import { DiagnosticPracticePlan } from "@/components/DiagnosticPracticePlan";
import { SubjectRadar } from "@/components/SubjectRadar";
import { PrintReport } from "@/components/PrintReport";
import { tuitionV2Enabled, assessmentEnabled } from "@/lib/features";

export const metadata: Metadata = {
  title: "ผลแบบวัด",
  robots: { index: false, follow: false },
};

type Result = {
  attemptId: string;
  seriesId: string;
  phase: "before" | "after";
  grade: string;
  school: string;
  room: string;
  schoolId: string;
  roomChoiceId: string;
  followUpEnabled: boolean;
  submittedAt: string;
  totalQuestions: number;
  correctQuestions: number;
  percent: number;
  notice: string;
  skills?: { subject: string; label: string; total: number; correct: number | null }[];
  subjects: { subject: string; total: number; correct: number }[];
};

export default async function AssessmentResultPage({
  params,
}: {
  params: Promise<{ attemptId: string }>;
}) {
  if (!assessmentEnabled()) redirect("/assessment");
  const token = await examStudentToken();
  if (!token) redirect("/assessment/login");
  const { attemptId } = await params;
  let result: Result;
  try {
    result = await api<Result>(
      "/rest/v1/rpc/academy_exam_student_result",
      { p_attempt_id: attemptId },
      token,
    );
  } catch {
    notFound();
  }
  const completedAt = new Intl.DateTimeFormat("th-TH", {
    dateStyle: "long",
    timeZone: "Asia/Bangkok",
  }).format(new Date(result.submittedAt));

  return (
    <section className="wrap page narrow">
      <p className="eyebrow">ส่งแบบวัดเรียบร้อย · {completedAt}</p>
      <h1>ผลการประเมินพื้นฐาน</h1>
      <div className="score-card card">
        <span>
          {result.skills?.length ? (
            <section>
              <h2>ทักษะที่วัดในครั้งนี้</h2>
              <ul>
                {result.skills.map((skill, i) => (
                  <li key={i}>
                    <strong>{skill.label}</strong> ·{" "}
                    {skill.correct === null
                      ? `ควรเช็กเพิ่ม (มีโจทย์ ${skill.total} ข้อ)`
                      : `ตอบถูก ${skill.correct} จาก ${skill.total} ข้อ`}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          <DiagnosticPracticePlan
            skills={result.skills ?? []}
            today={new Intl.DateTimeFormat("en-CA", {
              timeZone: "Asia/Bangkok",
              year: "numeric",
              month: "2-digit",
              day: "2-digit",
            }).format(new Date())}
          />
          <PrintReport />
          {tuitionV2Enabled() && (
            <details className="no-print">
              <summary>วางแผนการเรียนและประเมินค่าเรียนจากผลนี้</summary>
              <PublishedTuitionPlanner
                initialSubjects={result.subjects.flatMap((row) => {
                  const subject = subjects.find((name) => name === subjectLabels[row.subject]);
                  if (!subject || row.total < 3) return [];
                  return [
                    {
                      subject,
                      score: Math.round((100 * row.correct) / row.total),
                      target: null,
                      priority: "normal" as const,
                      activities: [],
                    },
                  ];
                })}
              />
              <p>ระบบเติมคะแนนเฉพาะวิชาที่มีหลักฐานอย่างน้อย 3 ข้อ ผู้ปกครองปรับแผนได้</p>
            </details>
          )}
          {result.phase === "before" ? "ก่อนเรียน" : "หลังเรียน"} · {result.grade}
        </span>
        <strong>
          {result.correctQuestions}
          <small> / {result.totalQuestions}</small>
        </strong>
        <span>คำตอบถูกตามเกณฑ์ตัวอย่าง {result.percent}%</span>
      </div>
      <p>
        {result.school} · {result.room}
      </p>
      <SubjectRadar scores={result.subjects} />
      <div className="subject-result-list">
        {result.subjects.map((subject) => (
          <div className="skill-row" key={subject.subject}>
            <strong>{subjectLabels[subject.subject] || ({social:"สังคมศึกษา",logic:"การคิดเชิงตรรกะ"} as Record<string,string>)[subject.subject] || subject.subject}</strong>
            <span>
              {subject.correct} / {subject.total} ข้อ
            </span>
          </div>
        ))}
      </div>
      <div className="notice-card" role="note">
        <strong>ผลนี้ใช้วางแผนการเรียน</strong>
        <p>{result.notice} ครูจะดูผลแยกทักษะและอาจแนะนำให้ตรวจเพิ่มเติมเมื่อจำนวนข้อยังไม่พอ</p>
      </div>
      {result.phase === "before" && result.followUpEnabled && (
        <Link
          className="button"
          href={`/assessment?phase=after&seriesId=${result.seriesId}&grade=${encodeURIComponent(result.grade)}&schoolId=${result.schoolId}&roomChoiceId=${result.roomChoiceId}`}
        >
          ทำแบบวัดหลังเรียน
        </Link>
      )}
      {result.phase === "before" && !result.followUpEnabled && (
        <p className="form-hint">เมื่อครูเปิดรอบหลังเรียน นักเรียนจะทำโจทย์คนละชุดที่วัดทักษะเดียวกันได้</p>
      )}
      <p>
        <Link className="text-link" href="/assessment">
          กลับหน้าวัดระดับ
        </Link>
      </p>
    </section>
  );
}
