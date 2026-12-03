import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Registration } from "@/components/Registration";
import { line } from "@/lib/content";
import { intakeOpen, prices, sitePath } from "@/lib/server";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "แจ้งความสนใจเรียนและขอนัดประเมิน",
  alternates: { canonical: sitePath("register").toString() },
  robots: { index: false, follow: false },
};
export default async function Register() {
  if (!intakeOpen()) redirect(line);
  const rates = await prices().catch(() => []);
  return (
    <section className="wrap page">
      <h1>แจ้งความสนใจเรียนและขอนัดประเมิน</h1>
      <p>สำหรับผู้ปกครอง เจ้าหน้าที่จะติดต่อกลับเพื่อยืนยันรายละเอียดและการนัดหมาย</p>
      <Suspense fallback={<p role="status">กำลังโหลดแบบฟอร์ม…</p>}>
        <Registration rates={rates} enabled />
      </Suspense>
    </section>
  );
}
