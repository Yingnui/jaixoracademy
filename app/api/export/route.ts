import { api, jsonError, type Lead, sameOrigin, staffToken } from "@/lib/server";
import { csvCell } from "@/lib/schema";
export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError("คำขอไม่ถูกต้อง", 403);
  const token = await staffToken();
  if (!token) return jsonError("กรุณาเข้าสู่ระบบ", 401);
  const offset = Number((await req.formData()).get("offset") || 0);
  if (!Number.isSafeInteger(offset) || offset < 0 || offset > 1000000)
    return jsonError("หน้าไม่ถูกต้อง", 400);
  const leads = await api<Lead[]>("/rest/v1/rpc/academy_export", { p_offset: offset }, token);
  const rows = [
    ["รหัส", "วันที่ (กรุงเทพฯ)", "ผู้ปกครอง", "โทร", "LINE", "ชื่อเล่น", "ชั้น", "สถานะ"],
    ...leads.map((l) => [
      l.id,
      new Date(l.created_at).toLocaleString("th-TH", { timeZone: "Asia/Bangkok" }),
      l.data.parent,
      l.data.phone,
      l.data.line,
      l.data.nickname,
      l.data.grade,
      l.stage,
    ]),
  ];
  return new Response("\ufeff" + rows.map((row) => row.map(csvCell).join(",")).join("\r\n"), {
    headers: {
      "Content-Type": "text/csv;charset=utf-8",
      "Content-Disposition": 'attachment; filename="academy-inquiries-' + offset + '.csv"',
      "Cache-Control": "private, no-store",
    },
  });
}
