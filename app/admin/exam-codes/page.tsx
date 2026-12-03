import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ExamCodeManager, type ExamAccessCode } from "@/components/ExamCodeManager";
import { api, staffToken } from "@/lib/server";
import { assessmentEnabled } from "@/lib/features";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "จัดการรหัสสอบฟรี",
  robots: { index: false, follow: false },
};

export default async function ExamAccessCodesPage() {
  const token = await staffToken();
  if (!token) redirect("/login");
  const codes = await api<ExamAccessCode[]>(
    "/rest/v1/rpc/academy_exam_access_codes",
    { p_limit: 50 },
    token,
  ).catch(() => []);
  return (
    <section className="wrap page">
      <p className="eyebrow">ระบบสอบวัดระดับ · ผู้ดูแล</p>
      <h1>รหัสสอบฟรี</h1>
      <p className="intro">รหัสใช้ได้ครั้งเดียว ผูกกับบัญชีนักเรียน และไม่เก็บรหัสจริงไว้ในฐานข้อมูล</p>
      {!assessmentEnabled() && (
        <div className="notice-card" role="note">
          <strong>ระบบสอบยังปิดอยู่</strong>
          <p>ยังไม่สามารถออกรหัสจนกว่าจะอนุมัติข้อความผู้ปกครองและชุดข้อสอบพร้อมใช้</p>
        </div>
      )}
      <ExamCodeManager initialCodes={codes} canIssue={assessmentEnabled()} />
    </section>
  );
}
