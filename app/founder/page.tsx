import { Founder } from "@/components/Founder";
import { site } from "@/lib/server";
export const metadata = {
  title: "เกี่ยวกับครูพี่นุ้ย จริยา ช้างฤทธิไกร",
  alternates: { canonical: new URL("founder", site()).toString() },
};
export default function Page() {
  return (
    <div className="wrap page">
      <h1>รู้จักผู้ก่อตั้ง</h1>
      <Founder full />
      <section className="narrow">
        <h2>แนวทางของ Jaixora Academy</h2>
        <p>
          เราวางแผนเตรียมสอบรายบุคคลโดยเริ่มจากระดับชั้นและสิ่งที่นักเรียนเข้าใจ เลือกรูปแบบการเรียนร่วมกับผู้ปกครอง
          แล้วใช้ผลฝึกฝนมาปรับแผน เป้าหมายแรกคือนักเรียน ป.5 และ ป.6 ในจังหวัดสระบุรี
        </p>
      </section>
    </div>
  );
}
