import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { QuestionReviewControls } from "@/components/QuestionReviewControls";
import { QuestionSetReviewControls } from "@/components/QuestionSetReviewControls";
import { SampleSetDraftCreator } from "@/components/SampleSetDraftCreator";
import { api, examStaffToken } from "@/lib/server";
import { subjectLabels, type ExamTargets } from "@/lib/exam";

export const metadata: Metadata = {
  title: "คลังคำถามรอตรวจ",
  robots: { index: false, follow: false },
};

type Question = {
  questionId: string;
  version: number;
  collection: "sample" | "ready";
  grade: string;
  subject: string;
  topic: string;
  skillLabel: string;
  difficulty: number;
  type: string;
  prompt: Record<string, string>;
  options: { id: string; text: string }[];
  correctAnswer: Record<string, string | boolean>;
  explanation: string;
  estimatedSeconds: number;
  curriculumRef: string | null;
  source: string;
  copyrightStatus: string;
  reviewStatus: string;
};
type QuestionSet = {
  setId: string;
  title: string;
  grade: string;
  scope: string;
  school: string | null;
  room: string | null;
  phase: "before" | "after";
  pairCode: string;
  durationMinutes: number;
  reviewStatus: string;
  isSample: boolean;
  questionCount: number;
  subjects: string[];
};
type TargetResponse = ExamTargets;

export default async function TeacherQuestionBankPage({ searchParams }: {searchParams:Promise<{page?:string}>}) {
  const raw=Number((await searchParams).page ?? 1);
  const page=Number.isInteger(raw) && raw>=1 && raw<=10000 ? raw : 1;
  const token = await examStaffToken();
  if (!token) redirect("/teacher/login");
  let questions: Question[] = [];
  let sets: QuestionSet[] = [];
  let targets: TargetResponse = { schools: [], roomChoices: [] };
  let restricted = false;
  try {
    [questions, sets, targets] = await Promise.all([
      api<Question[]>("/rest/v1/rpc/academy_exam_review_page", { p_page: page }, token),
      api<QuestionSet[]>("/rest/v1/rpc/academy_exam_review_sets", { p_limit: 100 }, token),
      api<TargetResponse>("/rest/v1/rpc/academy_exam_targets", {}, token),
    ]);
  } catch {
    restricted = true;
  }
  return (
    <section className="wrap page">
      <p className="eyebrow">คลังสำหรับตรวจทานโดยครู</p>
      <h1>คลังคำถาม</h1>
      <div className="notice-card" role="note">
        <strong>แยกตัวอย่างออกจากข้อสอบพร้อมใช้</strong>
        <p>ตัวอย่างแต่งใหม่เหล่านี้ใช้ตรวจระบบและฝึกตรวจทาน ไม่ใช่ข้อสอบจริงจากโรงเรียน และยังนำไปเปิดสอบไม่ได้</p>
      </div>
      {restricted ? (
        <div className="empty-state">
          <p>บัญชีนี้ยังไม่มีสิทธิ์ตรวจข้อสอบ หรือระบบยังไม่พร้อม</p>
        </div>
      ) : questions.length === 0 && sets.length === 0 ? (
        <div className="empty-state">
          <p>ยังไม่มีคำถามในคิวตรวจทาน</p>
        </div>
      ) : (
        <>
          <h2>ชุดวัดระดับ</h2>
          <div className="question-bank-list">
            {sets.map((set) => (
              <article className="question-bank-card card" key={set.setId}>
                <div className="question-bank-meta">
                  <span>{set.isSample ? "ตัวอย่าง" : "คลังพร้อมใช้"}</span>
                  <span>
                    {set.grade} · {set.phase === "before" ? "ก่อนเรียน" : "หลังเรียน"}
                  </span>
                  <span>{set.reviewStatus}</span>
                </div>
                <h2>{set.title}</h2>
                <p>{set.scope === "central" ? "แบบวัดกลาง" : `${set.school} · ${set.room}`}</p>
                <p>
                  {set.questionCount} ข้อ · {set.durationMinutes} นาที · จับคู่ {set.pairCode}
                </p>
                <p>
                  วิชา:{" "}
                  {set.subjects.map((subject) => subjectLabels[subject] || subject).join(" · ") ||
                    "ยังไม่มีข้อคำถาม"}
                </p>
                <QuestionSetReviewControls
                  setId={set.setId}
                  status={set.reviewStatus}
                  isSample={set.isSample}
                />
                {set.isSample && set.phase === "before" && (
                  <SampleSetDraftCreator setId={set.setId} targets={targets} />
                )}
              </article>
            ))}
          </div>
          <h2>คลังคำถาม</h2>
          <div className="question-bank-list">
            {questions.map((question) => (
              <article
                className="question-bank-card card"
                key={`${question.questionId}-${question.version}`}
              >
                <div className="question-bank-meta">
                  <span>{question.collection === "sample" ? "ตัวอย่าง" : "คลังพร้อมใช้"}</span>
                  <span>
                    {question.grade} · {subjectLabels[question.subject] || question.subject} · ระดับ{" "}
                    {question.difficulty}/5
                  </span>
                  <span>{question.reviewStatus}</span>
                </div>
                <h2>
                  {question.skillLabel} · {question.topic}
                </h2>
                {question.prompt.passage && (
                  <p className="reading-passage">{question.prompt.passage}</p>
                )}
                <p>{question.prompt.question}</p>
                {question.options.map((option) => (
                  <p key={option.id}>
                    {option.id}. {option.text}
                  </p>
                ))}
                <details>
                  <summary>ดูเฉลยและข้อมูลแหล่งที่มา</summary>
                  <p>คำตอบ: {JSON.stringify(question.correctAnswer)}</p>
                  <p>{question.explanation}</p>
                  <p>อ้างอิงหลักสูตร: {question.curriculumRef || "ยังไม่ระบุ"}</p>
                  <p>แหล่งที่มา: {question.source}</p>
                  <p>ลิขสิทธิ์: {question.copyrightStatus}</p>
                </details>
                <QuestionReviewControls
                  questionId={question.questionId}
                  version={question.version}
                  collection={question.collection}
                  status={question.reviewStatus}
                />
              </article>
            ))}
          </div>
        </>
      )}
      {!restricted && <nav aria-label="หน้าคลังคำถาม">{page>1 && <Link className="button secondary" href={`/teacher/question-bank?page=${page-1}`}>หน้าก่อน</Link>} {questions.length===25 && <Link className="button secondary" href={`/teacher/question-bank?page=${page+1}`}>หน้าถัดไป</Link>}</nav>}
    </section>
  );
}
