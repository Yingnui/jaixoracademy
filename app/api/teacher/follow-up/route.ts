import { followUpSchema } from "@/lib/exam";
import { api, boundedJson, examStaffToken, jsonError, sameOrigin } from "@/lib/server";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError("คำขอไม่ถูกต้อง", 403);
  const token = await examStaffToken();
  if (!token) return jsonError("กรุณาเข้าสู่ระบบครู", 401);
  const input = followUpSchema.safeParse(await boundedJson(req).catch(() => null));
  if (!input.success) return jsonError("ไม่พบชุดประเมินนี้", 400);
  try {
    await api(
      "/rest/v1/rpc/academy_exam_enable_followup",
      { p_series_id: input.data.seriesId },
      token,
    );
    return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return jsonError("เปิดแบบวัดหลังเรียนไม่ได้ ต้องมีผลก่อนเรียนและครูต้องได้รับมอบหมาย", 409);
  }
}
