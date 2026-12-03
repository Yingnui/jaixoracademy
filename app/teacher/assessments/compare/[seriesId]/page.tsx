import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { api, examStaffToken } from "@/lib/server";
import { subjectLabels } from "@/lib/exam";

export const metadata: Metadata = {
  title: "เปรียบเทียบก่อน–หลังเรียน",
  robots: { index: false, follow: false },
};

type Comparison = {
  seriesId: string;
  beforeAttemptId: string;
  afterAttemptId: string;
  notice: string;
  skills: {
    subject: string;
    skillCode: string;
    skillLabel: string;
    beforeCount: number;
    afterCount: number;
    beforeAccuracy: number | null;
    afterAccuracy: number | null;
    changePoints: number | null;
    status: string;
  }[];
};

export default async function AssessmentComparisonPage({
  params,
}: {
  params: Promise<{ seriesId: string }>;
}) {
  const token = await examStaffToken();
  if (!token) redirect("/teacher/login");
  const { seriesId } = await params;
  let result: Comparison;
  try {
    result = await api<Comparison>(
      "/rest/v1/rpc/academy_exam_compare",
      { p_series_id: seriesId },
      token,
    );
  } catch {
    notFound();
  }
  return (
    <section className="wrap page">
      <p className="eyebrow">รายงานสำหรับครู</p>
      <h1>เปรียบเทียบก่อนและหลังเรียน</h1>
      <p className="intro">โจทย์คนละชุดที่จับคู่ทักษะเดียวกัน · {result.notice}</p>
      <div className="comparison-list">
        {result.skills.map((skill) => (
          <article className="comparison-row card" key={skill.skillCode}>
            <div>
              <span>{subjectLabels[skill.subject] || skill.subject}</span>
              <h2>{skill.skillLabel}</h2>
            </div>
            <div>
              <small>ก่อนเรียน · {skill.beforeCount} ข้อ</small>
              <strong>{skill.beforeAccuracy === null ? "—" : `${skill.beforeAccuracy}%`}</strong>
            </div>
            <div>
              <small>หลังเรียน · {skill.afterCount} ข้อ</small>
              <strong>{skill.afterAccuracy === null ? "—" : `${skill.afterAccuracy}%`}</strong>
            </div>
            <div>
              <small>ความเปลี่ยนแปลง</small>
              <strong>
                {skill.changePoints === null
                  ? "ควรเช็กเพิ่ม"
                  : `${skill.changePoints > 0 ? "+" : ""}${skill.changePoints} จุด`}
              </strong>
            </div>
          </article>
        ))}
      </div>
      <p className="form-hint">แสดงความต่างของผลทำโจทย์เท่านั้น ไม่ใช้คะแนนทำนายการสอบติด</p>
    </section>
  );
}
