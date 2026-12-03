import { Pricing } from "@/components/Pricing";
import Link from "next/link";
import { prices } from "@/lib/server";
import { locations } from "@/lib/content";
import { money } from "@/lib/tuition";
import { site } from "@/lib/server";
import { tuitionV2Enabled } from "@/lib/features";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "ค่าเรียนและเครื่องคำนวณค่าเรียน",
  alternates: { canonical: new URL("pricing", site()).toString() },
};
export default async function Page() {
  const rows = await prices().catch(() => []);
  return (
    <div className="wrap page">
      <h1>ค่าเรียนและแพ็กเกจ</h1>
      <p className="intro">อัตราเสนอเบื้องต้นต่อคน สำหรับวางแผนก่อนคุยกับครู</p>
      {tuitionV2Enabled() && <p><Link className="button" href="/pricing/planner">เริ่มวางแผนหลายวิชาและคำนวณค่าเรียน</Link></p>}
      <p><Link className="text-link" href="/programs#program-rates">ดูแพ็กเกจและอัตราที่เสนอสำหรับโปรแกรมปี 2570</Link></p>
      <div className="table-scroll">
        <table>
          <caption>ค่าเรียนกับครู (บาทต่อชั่วโมง)</caption>
          <thead>
            <tr>
              {["สถานที่", "กลุ่ม 4–8 คน", "กลุ่ม 2–3 คน", "ตัวต่อตัว"].map((x) => (
                <th key={x}>{x}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Object.entries(locations).map(([k, v]) => (
              <tr key={k}>
                <th>{v}</th>
                {["large", "small", "private"].map((s) => (
                  <td key={s}>{rows.find((p) => p.code === k + "_" + s)?.amount ?? "รอยืนยัน"}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>บ้านนักเรียนขั้นต่ำ 2 ชั่วโมงต่อครั้ง ค่าเดินทางตามพื้นที่ที่ครูยืนยัน</p>
      <div className="rate-groups">
        {[
          ["AI สำหรับเรียนด้วยตนเอง", ["month", "year"]],
          ["แพ็กเกจครูและ AI", ["package"]],
          ["การประเมินและแผน", ["once"]],
        ].map(([title, kinds]) => (
          <section key={String(title)}>
            <h2>{title}</h2>
            {rows
              .filter((p) => kinds.includes(p.kind))
              .map((p) => (
                <p className="rate" key={p.code}>
                  <span>{p.label}</span>
                  <b>
                    {money(p.amount)} ฿/
                    {p.kind === "year" ? "ปี" : p.kind === "once" ? "ครั้ง" : "เดือน"}
                  </b>
                </p>
              ))}
          </section>
        ))}
      </div>
      <p>
        แผนละเอียดอาจได้รับการยกเว้นค่าแผนเมื่อเลือกแพ็กเกจที่ร่วมรายการ บริการ AI และแพ็กเกจผสมอยู่ระหว่างเตรียมเปิด
      </p>
      <Pricing rates={rows} />
    </div>
  );
}
