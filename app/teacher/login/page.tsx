import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/LoginForm";
import { examStaffToken } from "@/lib/server";

export const metadata: Metadata = {
  title: "เข้าสู่ระบบครู",
  robots: { index: false, follow: false },
};

export default async function TeacherLoginPage() {
  if (await examStaffToken()) redirect("/teacher/assessments");
  return (
    <section className="wrap page narrow">
      <p className="eyebrow">พื้นที่ครูและผู้ตรวจข้อสอบ</p>
      <h1>เข้าสู่ระบบเพื่อดูผลวัดระดับ</h1>
      <p className="intro">
        บัญชีครูจะเห็นเฉพาะนักเรียนที่ได้รับมอบหมาย และผู้ตรวจข้อสอบจะเห็นคลังคำถามสำหรับตรวจทาน
      </p>
      <LoginForm endpoint="/api/teacher/login" destination="/teacher/assessments" />
    </section>
  );
}
