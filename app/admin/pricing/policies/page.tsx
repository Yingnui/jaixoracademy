import Link from "next/link";
import { redirect } from "next/navigation";
import { PolicyEditor, type PolicyRevision } from "@/components/PolicyEditor";
import { api, staffToken } from "@/lib/server";

export const dynamic = "force-dynamic";
export const metadata = { title: "นโยบายแพ็กเกจและส่วนลด", robots: { index: false, follow: false } };

export default async function Page() {
  const token = await staffToken();
  if (!token) redirect("/login");
  let result: { canPublish: boolean; policies: PolicyRevision[] };
  try {
    result = await api("/rest/v1/rpc/academy_tuition_policy_admin", {}, token);
  } catch {
    return <div className="wrap page"><Link href="/admin/pricing">← จัดการราคา</Link><h1>แพ็กเกจและส่วนลด</h1>
      <p role="alert">ยังอ่านนโยบายจากฐานข้อมูลไม่ได้ ต้องติดตั้ง migration ของ Academy ก่อน</p></div>;
  }
  return <div className="wrap page">
    <Link href="/admin/pricing">← จัดการราคา</Link>
    <h1>แพ็กเกจ สิทธิ์ และส่วนลด</h1>
    <p className="intro">แก้ไขนโยบายเป็นฉบับร่างก่อน ส่วนลดที่ยังเป็นร่างจะไม่ถูกใช้กับการคำนวณ เผยแพร่ได้เฉพาะ Super Admin และระบบจะตรวจราคา/วันมีผลอีกครั้ง</p>
    <PolicyEditor canPublish={result.canPublish} policies={result.policies} />
  </div>;
}
