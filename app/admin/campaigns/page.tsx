import { redirect } from "next/navigation";
import { api, staffToken } from "@/lib/server";
export const dynamic = "force-dynamic";
export const metadata = { title: "ผลแคมเปญสอบฟรี", robots: { index: false, follow: false } };
type Campaign = {
  campaign: string;
  issued: number;
  redeemed: number;
  started: number;
  completed: number;
  completion_percent: number | null;
};
export default async function Campaigns() {
  const token = await staffToken();
  if (!token) redirect("/login");
  const rows = await api<Campaign[]>("/rest/v1/rpc/academy_campaign_overview", {}, token).catch(
    () => null,
  );
  return (
    <section className="wrap page">
      <h1>ผลแคมเปญสอบฟรี</h1>
      <p>นับจากรหัสสอบแต่ละใบ อัตราสอบเสร็จคิดจากจำนวนที่เริ่มสอบแล้ว</p>
      {rows === null ? (
        <p role="alert">โหลดข้อมูลแคมเปญไม่ได้</p>
      ) : rows.length === 0 ? (
        <p>ยังไม่มีรหัสสอบในแคมเปญ</p>
      ) : (
        rows.map((r) => (
          <article key={r.campaign} className="card">
            <h2>{r.campaign}</h2>
            <dl>
              {[
                ["ออกรหัส", r.issued],
                ["แลกรหัส", r.redeemed],
                ["เริ่มสอบ", r.started],
                ["สอบเสร็จ", r.completed],
                [
                  "อัตราสอบเสร็จ",
                  r.completion_percent === null ? "ยังไม่มีผู้เริ่มสอบ" : r.completion_percent + "%",
                ],
              ].map(([label, count]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{count}</dd>
                </div>
              ))}
            </dl>
          </article>
        ))
      )}
    </section>
  );
}
