import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { LearningPlanner } from "@/components/LearningPlanner";
import { line } from "@/lib/content";
import { learningPackages, lessonSteps, programGroups, proposedHourly, timelines } from "@/lib/programs";
import { sitePath } from "@/lib/server";

export const metadata = {
  title: "โปรแกรมการเรียน 2570 | เตรียมสอบเข้า ม.1 และทักษะแห่งอนาคต",
  description: "สำรวจ 12 โปรแกรมของ Jaixora Academy ตั้งแต่ปูพื้นฐานและเตรียมสอบเข้า ม.1 ไปจนถึงภาษาอังกฤษ วิทยาศาสตร์ และทักษะดิจิทัล พร้อมเครื่องมือจัดเวลาเรียนรายวิชา",
  alternates: { canonical: sitePath("programs").toString() },
};

const thb = new Intl.NumberFormat("th-TH");
const journey = [
  ["ประเมินพื้นฐาน", "นัดประเมินฟรีกับครู ผลเบื้องต้นช่วยให้รู้ว่าควรเริ่มจากวิชาไหน"],
  ["วิเคราะห์รายบุคคล", "คุยเรื่องจุดแข็ง ทักษะที่ต้องฝึก เป้าหมาย และเวลาที่เหลือ"],
  ["ออกแบบแผนการเรียน", "ครูช่วยเลือกโปรแกรมและรูปแบบเรียนตามเป้าหมายและงบของครอบครัว"],
  ["เรียนและติดตามผล", "ทบทวนความก้าวหน้ากับผู้ปกครองและปรับแผนเมื่อเห็นผลการฝึก"],
] as const;

export default function ProgramsPage() {
  return (
    <div className="wrap page programs-page">
      <header className="program-hero">
        <p className="eyebrow">JAIXORA ACADEMY · LEARNING PROGRAMS 2027</p>
        <h1>โปรแกรมการเรียน 2570</h1>
        <p className="intro">
          เริ่มจากประเมินพื้นฐานฟรีกับครู แล้วเลือกเส้นทางเรียนตามเป้าหมายของเด็ก ตั้งแต่เตรียมสอบเข้า ม.1 ถึงทักษะภาษา วิทยาศาสตร์ และดิจิทัล
        </p>
        <div className="actions">
          <a className="button" href={line}>นัดประเมินฟรีทาง LINE <ArrowUpRight size={17} /></a>
          <a className="button secondary" href="#program-list">ดู 12 โปรแกรม</a>
        </div>
      </header>

      <section className="program-section" aria-labelledby="program-process">
        <h2 id="program-process">เริ่มเรียนอย่างไร</h2>
        <ol className="program-grid program-journey">
          {journey.map(([title, description]) => <li key={title}><strong>{title}</strong><p>{description}</p></li>)}
        </ol>
      </section>

      <section className="program-section" id="program-list" aria-labelledby="catalog-title">
        <h2 id="catalog-title">เลือกโปรแกรมตามเป้าหมาย</h2>
        <p>ราคา ช่วงชั้น และระยะเวลาด้านล่างเป็นข้อเสนอสำหรับปี 2570 กรุณาสอบถามรอบเรียนและราคากับครูก่อนสมัคร โปรแกรมจะทยอยเปิดตามความพร้อม</p>
        {programGroups.map((group) => (
          <section key={group.id} aria-labelledby={group.id} className="program-category">
            <h3 id={group.id}>{group.title}</h3>
            <div className="program-grid">
              {group.programs.map(([title, audience, description, price, unit]) => (
                <article className="program-card" key={title}>
                  <p className="program-audience">{audience}</p>
                  <h4>{title}</h4>
                  <p>{description}</p>
                  <p className="program-price">ราคาเสนอเริ่มต้น {thb.format(price)} บาท/{unit ?? "เดือน"}</p>
                </article>
              ))}
            </div>
          </section>
        ))}
      </section>

      <section className="program-section" id="planner" aria-labelledby="planner-title">
        <h2 id="planner-title">ลองจัดเวลาเรียนรายวิชา</h2>
        <p>ปรับคะแนนตัวอย่างรายวิชา เวลาที่เหลือ และชั่วโมงที่เรียนได้ เครื่องมือให้น้ำหนักวิชาที่ต่ำกว่าเป้าหมายมากกว่า และคิดเดือนละ 4 สัปดาห์ คะแนนที่กรอกใช้คำนวณในเบราว์เซอร์เท่านั้น</p>
        <LearningPlanner />
        <p className="form-hint">ผลเป็นแผนเบื้องต้นเพื่อคุยกับครู ครูจะตรวจทักษะย่อยก่อนวางแผนจริง เครื่องมือนี้ไม่ใช้ทำนายผลสอบหรือรับประกันคะแนน</p>
      </section>

      <section className="program-section" id="program-rates" aria-labelledby="package-title">
        <h2 id="package-title">รูปแบบการเรียนและราคาเสนอปี 2570</h2>
        <p>เลือกโปรแกรมตามเป้าหมายก่อน แล้วคุยกับครูว่าจะเรียนกลุ่ม ตัวต่อตัว หรือผสมกับระบบเรียนด้วยตนเอง รายละเอียดแพ็กเกจและบริการ AI ด้านล่างเป็นแผนที่เสนอ</p>
        <div className="program-grid">
          {learningPackages.map(([title, price, description]) => (
            <article className="program-card" key={title}>
              <h3>{title}</h3><p>{description}</p>
              <p className="program-price">{price ? thb.format(price) + " บาท/เดือน" : "ฟรี · นัดกับครูทาง LINE"}</p>
            </article>
          ))}
        </div>
        <div className="program-tables">
          <section aria-labelledby="hourly-title">
            <h3 id="hourly-title">อัตรารายชั่วโมงที่เสนอ</h3>
            <dl className="program-rates">
              {proposedHourly.map(([label, rate]) => <div key={label}><dt>{label}</dt><dd>{rate} บาท</dd></div>)}
            </dl>
            <p className="form-hint">อัตราต่อคน บ้านนักเรียนเสนอขั้นต่ำครั้งละ 2 ชั่วโมง ค่าเดินทางตามระยะทางและการยืนยันจากครู</p>
          </section>
          <section aria-labelledby="time-title">
            <h3 id="time-title">แนวทางเรียนตามเวลาที่มี</h3>
            <dl className="program-rates">
              {timelines.map(([label, duration, description]) => <div key={label}><dt><strong>{label}</strong><br />{description}</dt><dd>{duration}</dd></div>)}
            </dl>
          </section>
        </div>
        <Link className="text-link" href="/pricing">ดูเครื่องคำนวณและอัตราที่ใช้อ้างอิงในปัจจุบัน</Link>
      </section>

      <section className="program-section" aria-labelledby="lesson-title">
        <h2 id="lesson-title">ตัวอย่างคลาสเรียนกับครู 60 นาที</h2>
        <ol className="program-grid program-journey">
          {lessonSteps.map(([duration, title]) => <li key={title}><strong>{duration} นาที</strong><p>{title}</p></li>)}
        </ol>
        <a className="button" href={line}>ปรึกษาครูพี่นุ้ยเรื่องโปรแกรม <ArrowUpRight size={17} /></a>
      </section>
    </div>
  );
}
