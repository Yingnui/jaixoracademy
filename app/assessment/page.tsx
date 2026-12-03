import type { Metadata } from "next";
import Link from "next/link";
import { ExamAccessCode } from "@/components/ExamAccessCode";
import { api, examStudentToken, site } from "@/lib/server";
import { fallbackExamTargets, subjectLabels, type ExamTargets } from "@/lib/exam";
import { line } from "@/lib/content";
import { assessmentEnabled } from "@/lib/features";

export const metadata: Metadata = {
  title: "สอบวัดระดับก่อนเรียน ป.5–ป.6",
  description:
    "เลือกโรงเรียนเป้าหมายและประเภทห้อง เพื่อเริ่มแบบวัดพื้นฐาน 4 วิชา เมื่อครูเผยแพร่ชุดข้อสอบที่ผ่านการตรวจแล้ว",
  alternates: { canonical: new URL("assessment", site()).toString() },
};

export default async function AssessmentPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!assessmentEnabled()) {
    return (
      <section className="wrap page narrow assessment-page">
        <p className="eyebrow">ประเมินพื้นฐานก่อนเรียน</p>
        <h1>ประสานนัดวัดระดับกับครูพี่นุ้ย</h1>
        <p className="intro">
          ขณะนี้ยังไม่เปิดแบบวัดออนไลน์บนเว็บไซต์ ผู้ปกครองติดต่อทาง LINE OA เพื่อสอบถามและประสานการนัดหมายได้โดยตรง
        </p>
        <h2>โครงการสอบวัดศักยภาพและประเมินความพร้อมนักเรียนสู่ระดับมัธยมศึกษา</h2>
        <p>Jaixora National Student Potential Assessment อยู่ระหว่างจัดทำข้อสอบสำหรับ ป.4–ป.6 ทั่วประเทศ เพื่อให้ครูและผู้ปกครองเห็นทักษะที่ควรฝึกก่อนเตรียมสอบเข้า ม.1</p>
        <a className="button" href={line}>
          ติดต่อ LINE OA @936wdzqy
        </a>
      </section>
    );
  }
  const token = await examStudentToken();
  const params = await searchParams;
  let targets: ExamTargets = fallbackExamTargets;
  try {
    targets = await api<ExamTargets>("/rest/v1/rpc/academy_exam_targets");
  } catch {
    // Public choice fallback keeps the page useful before Academy credentials are configured.
  }
  const initial = {
    grade: typeof params.grade === "string" ? params.grade : undefined,
    schoolId: typeof params.schoolId === "string" ? params.schoolId : undefined,
    roomChoiceId: typeof params.roomChoiceId === "string" ? params.roomChoiceId : undefined,
    phase: typeof params.phase === "string" ? params.phase : undefined,
    seriesId: typeof params.seriesId === "string" ? params.seriesId : undefined,
  };

  return (
    <section className="wrap page assessment-page">
      <p className="eyebrow">ประเมินพื้นฐานก่อนเรียน</p>
      <h1>เริ่มจากรู้จุดแข็งของนักเรียน</h1>
      <p className="intro">
        แบบวัดกลางครอบคลุมคณิตศาสตร์ วิทยาศาสตร์ ภาษาไทย และภาษาอังกฤษ
        เพิ่มชุดเสริมตามโรงเรียนและประเภทห้องได้เมื่อครูตรวจข้อสอบแล้ว
      </p>
      <div className="subject-chips" aria-label="วิชาที่ประเมิน">
        {Object.entries(subjectLabels).map(([code, label]) => (
          <span key={code}>{label}</span>
        ))}
      </div>
      <p className="form-hint">
        เลือกระดับ ป.4 ป.5 หรือ ป.6 และเลือกโรงเรียนเป้าหมาย ประเภทห้องใช้วางแนวทางเบื้องต้นเท่านั้น
        ไม่ระบุว่าเป็นข้อสอบจริงของโรงเรียน
      </p>
      {token ? (
        <ExamAccessCode targets={targets} initial={initial} />
      ) : (
        <div className="card exam-login-callout">
          <h2>ทำแบบวัดด้วยบัญชีนักเรียน</h2>
          <p>บัญชีนี้ต้องได้รับการจัดเตรียมและดูแลโดยผู้ปกครอง หากยังไม่มีบัญชี ติดต่อครูพี่นุ้ยเพื่อประสานการเปิดสิทธิ์</p>
          <Link className="button" href="/assessment/login">
            เข้าสู่ระบบนักเรียน
          </Link>
        </div>
      )}
      <p className="assessment-footnote">
        ชุดตัวอย่างอยู่ในคลังรอตรวจทาน และยังไม่เปิดให้นักเรียนทำจนกว่าครูจะตรวจและอนุมัติ
      </p>
    </section>
  );
}
