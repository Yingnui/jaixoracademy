import { redirect } from "next/navigation";
import { staffToken } from "@/lib/server";
import { LoginForm } from "@/components/LoginForm";
export const metadata = { title: "เข้าสู่ระบบเจ้าหน้าที่", robots: { index: false, follow: false } };
export default async function Page() {
  if (await staffToken()) redirect("/admin");
  return (
    <div className="wrap page narrow">
      <h1>เข้าสู่ระบบเจ้าหน้าที่</h1>
      <p>สำหรับผู้ดูแลระบบและผู้ประสานงานที่ได้รับบัญชี</p>
      <LoginForm />
    </div>
  );
}
