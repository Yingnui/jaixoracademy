import Link from "next/link";
import { redirect } from "next/navigation";
import { staffToken } from "@/lib/server";
import { adminPrices } from "@/lib/pricing";
import { PriceEditor } from "@/components/PriceEditor";
export const dynamic = "force-dynamic";
export const metadata = { title: "จัดการราคา", robots: { index: false, follow: false } };
export default async function Page() {
  if (!(await staffToken())) redirect("/login");
  let rows;
  try {
    rows = await adminPrices();
  } catch {
    return (
      <div className="wrap page">
        <Link href="/admin">← คำขอเรียน</Link>
        <h1>จัดการราคา</h1>
        <p role="alert">เชื่อมต่อฐานข้อมูลไม่ได้ กรุณาลองใหม่</p>
      </div>
    );
  }
  return (
    <div className="wrap page">
      <Link href="/admin">← คำขอเรียน</Link>
      <h1>จัดการราคา</h1>
      <p className="intro">
        รายการราคา ส่วนลด และค่าเดินทาง ดูอัตราที่มีผลเผยแพร่แล้วได้ที่ <Link href="/pricing">หน้าค่าเรียน</Link>
      </p>
      <p><Link className="text-link" href="/admin/pricing/policies">จัดการแพ็กเกจ สิทธิ์ชั่วโมง และส่วนลด →</Link></p>
      <PriceEditor prices={rows} />
    </div>
  );
}
