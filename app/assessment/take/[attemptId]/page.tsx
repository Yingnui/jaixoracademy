import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ExamRunner, type ExamData } from "@/components/ExamRunner";
import { api, examStudentToken } from "@/lib/server";
import { assessmentEnabled } from "@/lib/features";

export const metadata: Metadata = {
  title: "กำลังทำแบบวัด",
  robots: { index: false, follow: false },
};

export default async function AssessmentAttemptPage({
  params,
}: {
  params: Promise<{ attemptId: string }>;
}) {
  if (!assessmentEnabled()) redirect("/assessment");
  const token = await examStudentToken();
  if (!token) redirect("/assessment/login");
  const { attemptId } = await params;
  let exam: ExamData;
  try {
    exam = await api<ExamData>(
      "/rest/v1/rpc/academy_exam_question_items",
      { p_attempt_id: attemptId },
      token,
    );
  } catch {
    notFound();
  }
  return (
    <div className="wrap page">
      <ExamRunner exam={exam} />
    </div>
  );
}
