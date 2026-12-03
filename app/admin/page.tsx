import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowDownToLine, ArrowUpRight } from "lucide-react";
import { api, staffToken, type Lead } from "@/lib/server";
import { stages, stageThai } from "@/lib/content";
import { AdminActions } from "@/components/AdminActions";
import { todayThai } from "@/lib/time";
import { academyPath } from "@/lib/paths";
export const dynamic = "force-dynamic";
export const metadata = { title: "ระบบจัดการคำขอเรียน", robots: { index: false, follow: false } };
export default async function Admin() {
  const token = await staffToken();
  if (!token) redirect("/login");
  const leads = await api<Lead[]>(
    "/rest/v1/academy_leads?select=id,created_at,stage,data,selection,quote,quote_state&order=created_at.desc&limit=50",
    undefined,
    token,
  ).catch(() => null);
  if (!leads)
    return (
      <div className="wrap page">
        <h1>ระบบเจ้าหน้าที่</h1>
        <p role="alert">เชื่อมต่อฐานข้อมูลไม่ได้</p>
      </div>
    );
  return (
    <div className="wrap page">
      <div className="admin-head">
        <div>
          <p className="caption">ผู้ดูแลระบบ · กทม.</p>
          <h1>
            คำขอเรียน <span className="count">{leads.length}</span>
          </h1>
          <p>ล่าสุด 50 รายการ · จัดเก็บข้อมูลตามวันที่ในกรุงเทพฯ</p>
        </div>
        <div className="actions">
          <Link className="button secondary" href="/teacher/assessments">
            ผลวัดระดับ
          </Link>
          <Link className="button secondary" href="/admin/question-factory">ตรวจต้นฉบับข้อสอบ</Link>
          <Link className="button secondary" href="/teacher/question-bank">
            คลังข้อสอบ
          </Link>
          <Link className="button secondary" href="/admin/campaigns">ผลแคมเปญสอบฟรี</Link>
          <Link className="button secondary" href="/admin/exam-codes">
            รหัสสอบฟรี
          </Link>
          <Link className="button secondary" href="/admin/pricing">
            จัดการราคา <ArrowUpRight size={16} />
          </Link>
          <form action={academyPath("/api/export")} method="post">
            <button className="button secondary">
              <ArrowDownToLine size={16} /> ส่งออก CSV
            </button>
          </form>
          <AdminActions />
        </div>
      </div>
      {leads.length === 0 ? (
        <section className="empty-state">
          <h2>ยังไม่มีรายการ</h2>
          <p>คำขอใหม่จากผู้ปกครองจะแสดงที่นี่</p>
        </section>
      ) : (
        <div className="lead-list">
          {leads.map((lead) => (
            <article className="lead-card" key={lead.id}>
              <div className="lead-title">
                <div>
                  <h2>{lead.data.parent}</h2>
                  <p>
                    {lead.data.nickname} · {lead.data.grade} · {lead.data.phone}
                  </p>
                </div>
                <span className="badge">
                  {stageThai[stages.indexOf(lead.stage as (typeof stages)[number])] || lead.stage}
                </span>
              </div>
              <p>
                {lead.data.targetSchool || "ไม่ระบุโรงเรียนเป้าหมาย"} ·{" "}
                {lead.data.weak.join(", ") || "ทุกวิชา"}
              </p>
              <p>{todayThai(lead.created_at)} · ความยินยอมถูกบันทึกไว้</p>
              <details>
                <summary>รายละเอียดและสถานะ</summary>
                <p>
                  LINE {lead.data.line || "ไม่ได้ระบุ"} · {lead.data.format} · งบ {lead.data.budget}
                </p>
                <p>
                  รูปแบบบริการที่เลือก {lead.selection ? JSON.stringify(lead.selection) : "ยังไม่ได้เลือก"}
                </p>
                {lead.quote && (
                  <div className="quote-approval">
                    <p>
                      ประมาณการ {lead.quote.monthly} บาท/เดือน · เสนอค่าเดินทาง{" "}
                      {lead.quote.travelPending ? "รอยืนยัน" : "คำนวณแล้ว"} · สถานะ {lead.quote_state}
                    </p>
                    <form action={academyPath("/api/manage")} method="post">
                      <input type="hidden" name="id" value={lead.id} />
                      <button
                        name="action"
                        value="approve"
                        disabled={lead.quote_state !== "requested" || lead.quote.travelPending}
                      >
                        อนุมัติใบเสนอราคา
                      </button>
                    </form>
                    <p>ส่งราคาให้ผู้ปกครองทางช่องทางที่ตกลง แล้วกดบันทึกว่าส่งแล้ว</p>
                    <form action={academyPath("/api/manage")} method="post">
                      <input type="hidden" name="id" value={lead.id} />
                      <button name="action" value="sent" disabled={lead.quote_state !== "approved"}>
                        บันทึกว่าส่งแล้ว
                      </button>
                    </form>
                  </div>
                )}
                <div className="admin-controls">
                  <form action={academyPath("/api/manage")} method="post">
                    <input type="hidden" name="id" value={lead.id} />
                    <label>
                      สถานะ{" "}
                      <select name="value" defaultValue={lead.stage}>
                        {stages.map((s, i) => (
                          <option key={s} value={s}>
                            {stageThai[i]}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button className="button small" name="action" value="stage">
                      บันทึก
                    </button>
                  </form>
                  <form
                    action={academyPath("/api/manage")}
                    method="post"
                    onSubmit={(e) => {
                      if (!window.confirm("ลบข้อมูลคำขอนี้และข้อมูลเด็กที่เกี่ยวข้องหรือไม่")) e.preventDefault();
                    }}
                  >
                    <input type="hidden" name="id" value={lead.id} />
                    <label>
                      พิมพ์ ERASE
                      <input
                        name="confirm"
                        autoComplete="off"
                        placeholder="พิมพ์ ERASE"
                        maxLength={5}
                      />
                    </label>
                    <button className="danger-button" name="action" value="erase">
                      ลบข้อมูลคำขอ
                    </button>
                  </form>
                </div>
              </details>
            </article>
          ))}
        </div>
      )}
      <section className="admin-note">
        <h2>สิทธิ์และการจัดเก็บ</h2>
        <p>
          ต้องให้ผู้ประสานงานส่งข้อความหาครอบครัวตามความยินยอมก่อนที่ข้อมูลจะหมดอายุ ระบบลบคำขอหลัง 180
          วันเมื่อเปิดใช้งานงานล้างข้อมูลรายวัน
        </p>
        <Link href="/login">เปลี่ยนบัญชี</Link>
      </section>
    </div>
  );
}
