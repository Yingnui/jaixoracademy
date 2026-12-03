import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { TeacherAssessmentActions } from "@/components/TeacherAssessmentActions";
import { api, examStaffToken } from "@/lib/server";
import { subjectLabels } from "@/lib/exam";

export const metadata: Metadata = { title: "รายงานทักษะ", robots: { index: false, follow: false } };

type Skill = {
  subject: string;
  skillCode: string;
  skillLabel: string;
  topic: string;
  itemCount: number;
  correctCount: number;
  accuracy: number;
  confidence: string;
  recommendedPriority: number;
};
type Report = {
  attempt: {
    attemptId: string;
    seriesId: string;
    learnerId: string;
    nickname: string;
    grade: string;
    phase: "before" | "after";
    school: string;
    room: string;
    status: string;
    totalQuestions: number;
    correctQuestions: number;
  };
  skills: Skill[];
  items: {
    position: number;
    subject: string;
    topic: string;
    skillCode: string;
    type: string;
    prompt: Record<string, string>;
    options: { id: string; text: string }[];
    response: Record<string, string | boolean> | null;
    correctAnswer: Record<string, string | boolean | string[]>;
    explanation: string;
    isCorrect: boolean;
    flagged: boolean;
  }[];
  priorities: { skillCode: string; rank: number }[];
};

export default async function TeacherAssessmentReportPage({
  params,
}: {
  params: Promise<{ attemptId: string }>;
}) {
  const token = await examStaffToken();
  if (!token) redirect("/teacher/login");
  const { attemptId } = await params;
  let report: Report;
  try {
    report = await api<Report>(
      "/rest/v1/rpc/academy_exam_teacher_report",
      { p_attempt_id: attemptId },
      token,
    );
  } catch {
    notFound();
  }
  const { attempt } = report;
  return (
    <section className="wrap page">
      <p className="eyebrow">
        รายงานสำหรับครู · {attempt.phase === "before" ? "ก่อนเรียน" : "หลังเรียน"}
      </p>
      <h1>
        {attempt.nickname} · {attempt.grade}
      </h1>
      <p className="intro">
        {attempt.school} · {attempt.room} · ผลนี้ใช้วางแผนการสอน ไม่ใช่การทำนายผลสอบ
      </p>
      <div className="score-card card teacher-score">
        <span>คำตอบถูกตามเกณฑ์</span>
        <strong>
          {attempt.correctQuestions}
          <small> / {attempt.totalQuestions}</small>
        </strong>
      </div>
      <h2>ผลแยกตามทักษะ</h2>
      <div className="skill-report-list">
        {report.skills.map((skill) => (
          <article className="skill-report card" key={skill.skillCode}>
            <div className="skill-report-heading">
              <div>
                <span>
                  {subjectLabels[skill.subject] || skill.subject} · {skill.topic}
                </span>
                <h3>{skill.skillLabel}</h3>
              </div>
              <strong>{skill.accuracy}%</strong>
            </div>
            <div className="skill-bar" aria-hidden="true">
              <span style={{ width: `${skill.accuracy}%` }} />
            </div>
            <p>
              {skill.correctCount} / {skill.itemCount} ข้อ · {skill.confidence}
            </p>
            <small>อันดับข้อเสนอแนะ {skill.recommendedPriority}</small>
          </article>
        ))}
      </div>
      <TeacherAssessmentActions
        attemptId={attempt.attemptId}
        seriesId={attempt.seriesId}
        phase={attempt.phase}
        skills={report.skills}
        priorities={report.priorities}
      />
      <h2>คำตอบและเฉลยสำหรับครู</h2>
      <p className="form-hint">ข้อมูลส่วนนี้จำกัดเฉพาะครูที่ได้รับมอบหมายและผู้ดูแลระบบ</p>
      <div className="teacher-question-list">
        {report.items.map((item) => (
          <details className="teacher-question card" key={item.position}>
            <summary>
              ข้อ {item.position} · {subjectLabels[item.subject] || item.subject} ·{" "}
              {item.isCorrect ? "ตอบถูก" : "ทบทวน"}
              {item.flagged ? " · นักเรียนทำเครื่องหมาย" : ""}
            </summary>
            {item.prompt.passage && <p className="reading-passage">{item.prompt.passage}</p>}
            <p>{item.prompt.question}</p>
            {item.options.map((option) => (
              <p key={option.id}>
                {option.id}. {option.text}
              </p>
            ))}
            <p>
              <strong>คำตอบที่ส่ง:</strong> {item.response ? JSON.stringify(item.response) : "ไม่ได้ตอบ"}
            </p>
            <p>
              <strong>เฉลย:</strong> {JSON.stringify(item.correctAnswer)}
            </p>
            <p>
              <strong>คำอธิบาย:</strong> {item.explanation}
            </p>
          </details>
        ))}
      </div>
      {attempt.phase === "after" && (
        <Link className="text-link" href={`/teacher/assessments/compare/${attempt.seriesId}`}>
          เปรียบเทียบก่อน–หลังเรียน
        </Link>
      )}
      <p>
        <Link className="text-link" href="/teacher/assessments">
          กลับรายการผลวัดระดับ
        </Link>
      </p>
    </section>
  );
}
