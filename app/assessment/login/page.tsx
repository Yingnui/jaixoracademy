import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/LoginForm";
import { examStudentToken } from "@/lib/server";
import { line } from "@/lib/content";
import { assessmentEnabled } from "@/lib/features";

export const metadata: Metadata = {
  title: "บัญชีนักเรียน",
  robots: { index: false, follow: false },
};

export default async function StudentLoginPage() {
  if (!assessmentEnabled()) redirect(line);
  if (await examStudentToken()) redirect("/assessment");
  return (
    <section className="wrap page narrow">
      <p className="eyebrow">บัญชีที่ผู้ปกครองดูแล</p>
      <h1>เข้าสู่ระบบเพื่อทำแบบวัด</h1>
      <p className="intro">
        ใช้บัญชีนักเรียนที่ผู้ปกครองหรือเจ้าหน้าที่จัดเตรียมให้ หากยังไม่มีบัญชี โปรดติดต่อผู้ปกครองหรือครูพี่นุ้ย
      </p>
      <LoginForm endpoint="/api/assessment/login" destination="/assessment" />
    </section>
  );
}
