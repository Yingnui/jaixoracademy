import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Calculator,
  FlaskConical,
  Globe,
  Languages,
  MessagesSquare,
} from "lucide-react";
import { Founder } from "@/components/Founder";
import { Pricing } from "@/components/Pricing";
import { line, method, subjects, formats } from "@/lib/content";
import { intakeOpen, prices, site } from "@/lib/server";
import { tuitionV2Enabled } from "@/lib/features";
export const dynamic = "force-dynamic";
export const metadata = { alternates: { canonical: site().toString() } };
const icons = [Calculator, FlaskConical, Languages, BookOpen, Globe];
export default async function Home() {
  const rates = await prices().catch(() => []);
  const registrationOpen = intakeOpen();
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "EducationalOrganization",
            name: "Jaixora Academy",
            url: site().toString(),
            telephone: "+66642425244",
            areaServed: "Saraburi, Thailand",
            description: "Personalized Learning & AI-Powered Tutoring",
          }),
        }}
      />
      <div className="wrap hero">
        <div>
          <h1>
            เด็กทุกคนมีเส้นทาง
            <br />
            สู่ความสำเร็จ
            <br />
            <em>ที่แตกต่างกัน</em>
          </h1>
          <p>
            ค้นหาจุดแข็ง พัฒนาจุดอ่อน วางแผนการเรียนรายบุคคล
            <br className="wide" /> ด้วยครูผู้สอนและเทคโนโลยี AI
          </p>
          <div className="actions">
            <a className="button" href={line}>
              สมัครสอบฟรีทาง LINE <ArrowRight size={18} />
            </a>
            <a className="text-link" href={line}>
              <MessagesSquare size={19} /> ปรึกษาครูพี่นุ้ย
            </a>
            <Link className="text-link" href="/programs">ดูโปรแกรมการเรียน 2570 <ArrowRight size={17} /></Link>
          </div>
        </div>
        <div className="art">
          <Image
            src="/academy/learning.webp"
            alt="ภาพประกอบนักเรียนฝึกทำโจทย์ในสมุด"
            width={1100}
            height={825}
            sizes="(max-width:760px) 94vw, 48vw"
            priority
          />
        </div>
      </div>
      <div className="subject-band">
        <div className="wrap subject-row">
          {subjects.map((s, i) => {
            const Icon = icons[i];
            return (
              <div key={s}>
                <Icon aria-hidden size={27} />
                <span>{s}</span>
              </div>
            );
          })}
        </div>
      </div>
      <section className="wrap section split">
        <div>
          <h2>
            จากการประเมิน
            <br />
            สู่แผนการเรียนของลูก
          </h2>
          <p>
            เตรียมสอบเข้า ม.1 สระบุรี สำหรับนักเรียน ป.5 และ ป.6 ที่มีเป้าหมายสอบเข้าสระบุรีวิทยาคม ปีการศึกษา 2570
            เป็นต้นไป
          </p>
        </div>
        <ol className="method">
          {method.map(([en, th, desc]) => (
            <li key={en}>
              <div>
                <strong>{th}</strong>
                <small lang="en">{en}</small>
              </div>
              <p>{desc}</p>
            </li>
          ))}
        </ol>
      </section>
      <section className="tint" id="diagnostic">
        <div className="wrap section duo">
          <div>
            <h2>สอบวัดระดับก่อนเรียน</h2>
            <p>
              ทำแบบวัดกลาง 4 วิชา ได้แก่ คณิตศาสตร์ วิทยาศาสตร์ ภาษาไทย และภาษาอังกฤษ โดยแยกชุด ป.5 และ ป.6
              และเพิ่มโจทย์เสริมตามโรงเรียนกับประเภทห้องได้หลังครูตรวจทาน
            </p>
            <a className="text-link" href={line}>
              ประสานนัดวัดระดับทาง LINE <ArrowRight size={17} />
            </a>
          </div>
          <div className="paper">
            <h3>ตัวอย่างรายงาน · ข้อมูลสาธิต</h3>
            <dl>
              <dt>จุดแข็ง</dt>
              <dd>เปรียบเทียบเศษส่วนที่มีตัวส่วนเท่ากัน</dd>
              <dt>ทักษะที่ควรเสริม</dt>
              <dd>แปลงโจทย์ปัญหาเป็นประโยคสัญลักษณ์</dd>
              <dt>กิจกรรมสัปดาห์ถัดไป</dt>
              <dd>วาดภาพแทนโจทย์ แล้วอธิบายวิธีคิดให้ผู้ปกครองฟัง</dd>
            </dl>
          </div>
        </div>
      </section>
      <section id="formats" className="wrap section split">
        <div>
          <h2>รูปแบบการเรียน</h2>
          <p>เลือกความสนใจเพื่อให้ครูช่วยวางแผน การเปิดกลุ่ม พื้นที่ให้บริการ และเวลาของครูจะยืนยันเป็นรายครอบครัว</p>
        </div>
        <ul className="format-list">
          {formats.map((s, i) => (
            <li key={s}>
              <span>{s}</span>
              {[0, 1, 7].includes(i) && <small>อยู่ระหว่างเตรียมบริการ</small>}
            </li>
          ))}
        </ul>
      </section>
      <section className="tint" id="tuition">
        <div className="wrap section">
          <h2>วางงบค่าเรียน</h2>
          <p>ดูอัตราเสนอเบื้องต้นต่อคน และลองเลือกชั่วโมงเรียนที่เหมาะกับครอบครัว</p>
          <Link className="text-link" href="/pricing">
            ดูตารางราคาทั้งหมด <ArrowUpRight size={17} />
          </Link>
          {tuitionV2Enabled() && <p><Link className="button" href="/pricing/planner">วางแผนหลายวิชาและดูค่าเรียนโดยประมาณ</Link></p>}
          <Pricing rates={rates} />
        </div>
      </section>
      <section className="wrap section" id="tutors">
        <Founder />
        <div className="tutor-note">
          <h3>ครูผู้สอน</h3>
          <p>กำลังเตรียมรายชื่อครูตามรายวิชา ผู้ปกครองระบุวิชาและรูปแบบที่สนใจให้ครูพี่นุ้ยช่วยประสานได้</p>
        </div>
      </section>
      <section className="wrap section split faq">
        <h2>คำถามที่พบบ่อย</h2>
        <div>
          {[
            [
              "ลูกอยู่ ป.5 สมัครได้ไหม",
              "ได้ เลือก ป.5 ในใบแจ้งความสนใจ เพื่อให้ครูเตรียมการประเมินพื้นฐานที่เหมาะกับชั้นเรียน",
            ],
            [
              "ขอนัดสอบวัดระดับได้อย่างไร",
              "ติดต่อครูพี่นุ้ยผ่าน LINE OA เพื่อประสานการนัดหมายและรายละเอียดก่อนเริ่ม",
            ],
            [
              "สมัครผ่านเว็บไซต์ได้ไหม",
              registrationOpen
                ? "ผู้ปกครองกรอกแบบฟอร์มแจ้งความสนใจได้ เจ้าหน้าที่จะติดต่อกลับเพื่อยืนยันรายละเอียด"
                : "ขณะนี้รับสมัครและประสานกับผู้ปกครองผ่าน LINE OA โดยตรง ยังไม่มีแบบฟอร์มรับข้อมูลบนเว็บไซต์",
            ],
            [
              "เลือกเรียนที่บ้านได้ไหม",
              "ระบุพื้นที่ผ่านการปรึกษากับครู การเดินทางและค่าใช้จ่ายขึ้นอยู่กับพื้นที่ นัดที่บ้านนักเรียนขั้นต่ำครั้งละ 2 ชั่วโมง",
            ],
          ].map(([q, a]) => (
            <details key={q}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>
      <section className="closing">
        <div className="wrap">
          <h2>เริ่มวางแผนการเรียนของลูก</h2>
          {registrationOpen && (
            <Link className="button" href="/register">แจ้งความสนใจผ่านเว็บไซต์ <ArrowRight size={17} /></Link>
          )}
          <a className="button" href={line}>
            ติดต่อสมัครเรียนทาง LINE <ArrowRight size={17} />
          </a>
        </div>
      </section>
      <a className="sticky-cta button" href={line}>
        สมัครสอบฟรีทาง LINE
      </a>
    </>
  );
}
