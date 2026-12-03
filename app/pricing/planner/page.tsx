import { notFound } from "next/navigation";
import { PublishedTuitionPlanner } from "@/components/PublishedTuitionPlanner";

import { tuitionV2Enabled } from "@/lib/features";

export const dynamic = "force-dynamic";
export const metadata = { title: "วางแผนการเรียนและประเมินค่าเรียน", robots: { index: false } };

export default async function Planner() {
  if (!tuitionV2Enabled()) notFound();
  return (
    <div className="wrap page">
      <h1>วางแผนการเรียนและประเมินค่าเรียน</h1>
      <p className="intro">
        วางแผนหลายวิชาแยกกันได้ เลือกเรียนกับครูเฉพาะวิชาที่ต้องการและจัดเวลาฝึกเองสำหรับวิชาอื่น
      </p>
      <p className="tuition-note">
        ระบบส่งเฉพาะข้อมูลคำนวณที่จำเป็นไปยังเซิร์ฟเวอร์และไม่บันทึกเป็นใบสมัครหรือใบเสนอราคา
        คะแนนที่กรอกเองเป็นข้อมูลอ้างอิงเท่านั้น
      </p>
      <PublishedTuitionPlanner />
    </div>
  );
}
