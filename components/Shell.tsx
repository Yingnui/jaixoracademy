import Link from "next/link";
import { BookOpen, Menu, Megaphone, ArrowUpRight, Phone, MessagesSquare } from "lucide-react";
import { line, phone } from "@/lib/content";
import { intakeOpen } from "@/lib/server";
import { tuitionV2Enabled } from "@/lib/features";
export function Brand() {
  return (
    <Link className="brand" href="/">
      <span className="brand-icon">
        <BookOpen size={29} aria-hidden="true" />
      </span>
      <span>
        JAIXORA<small>ACADEMY</small>
      </span>
    </Link>
  );
}
const nav = [
  ["หน้าหลัก", "/"],
  ["โปรแกรม 2570", "/programs"],
  ["รูปแบบการเรียน", "/#formats"],
  ["ค่าเรียน", "/pricing"],
  ["วางแผนค่าเรียน", "/pricing/planner"],
  ["ครูผู้สอน", "/#tutors"],
  ["สอบวัดระดับ", "/assessment"],
  ["เกี่ยวกับเรา", "/founder"],
  ["เข้าสู่ระบบ", "/login"],
];
export function Header() {
  const registrationOpen = intakeOpen();
  const navigation = tuitionV2Enabled() ? nav : nav.filter(([, href]) => href !== "/pricing/planner");
  return (
    <>
      <a className="skip" href="#main">
        ข้ามไปเนื้อหา
      </a>
      <div className="announcement">
        <Megaphone size={15} /> เปิดรับนักเรียนเตรียมสอบเข้า ม.1 ปีการศึกษา 2570 เป็นต้นไป
      </div>
      <header className="mast">
        <div className="wrap navrow">
          <Brand />
          <nav className="desktop" aria-label="เมนูหลัก">
            {navigation.map(([a, b]) => (
              <Link key={b} href={b}>
                {a}
              </Link>
            ))}
          </nav>
          {registrationOpen ? (
            <Link className="button small" href="/register">
              สมัครเรียน <ArrowUpRight size={16} />
            </Link>
          ) : (
            <a className="button small" href={line}>
              สมัครเรียน <ArrowUpRight size={16} />
            </a>
          )}
          <details className="mobile-menu">
            <summary aria-label="เปิดเมนู">
              <Menu />
            </summary>
            <nav aria-label="เมนูมือถือ">
              {navigation.map(([a, b]) => (
                <Link key={b} href={b}>
                  {a}
                </Link>
              ))}
              {registrationOpen && <Link href="/register">สมัครเรียน</Link>}
            </nav>
          </details>
        </div>
      </header>
    </>
  );
}
export function Footer() {
  return (
    <footer>
      <div className="wrap foot">
        <div>
          <Brand />
          <p>เรียนตรงจุด พัฒนาตรงคน สู่โรงเรียนในฝัน</p>
          <a href={line}>
            <MessagesSquare size={16} /> LINE @936wdzqy
          </a>
          　
          <a href="tel:0642425244">
            <Phone size={15} /> {phone}
          </a>
        </div>
        <div className="footlinks">
          {[
            ["นโยบายความเป็นส่วนตัว", "privacy"],
            ["เงื่อนไขการใช้บริการ", "terms"],
            ["การคุ้มครองข้อมูลเด็ก", "child"],
            ["นโยบายการคืนเงิน", "refund"],
          ].map(([a, b]) => (
            <Link key={b} href={"/policies/" + b}>
              {a}
            </Link>
          ))}
          <Link href="/contact">ติดต่อเรา</Link>
          <a href="https://www.jaixora.com/">JAIXORA Corporate ↗</a>
        </div>
      </div>
    </footer>
  );
}
