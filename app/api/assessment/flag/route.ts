import { flagSchema } from "@/lib/exam";
import { api, boundedJson, examStudentToken, jsonError, limited, sameOrigin } from "@/lib/server";
import { assessmentEnabled } from "@/lib/features";

export async function POST(req: Request) {
  if (!assessmentEnabled()) return jsonError("ระบบวัดระดับออนไลน์ยังไม่เปิดให้บริการ", 404);
  if (!sameOrigin(req)) return jsonError("คำขอไม่ถูกต้อง", 403);
  const token = await examStudentToken();
  if (!token) return jsonError("กรุณาเข้าสู่ระบบบัญชีนักเรียน", 401);
  try {
    const input = flagSchema.safeParse(await boundedJson(req).catch(() => null));
    if (!input.success) return jsonError("ตรวจสอบคำขออีกครั้ง", 400);
    if (await limited(req, "exam_flag", 120, 60, input.data.attemptId))
      return jsonError("กรุณารอสักครู่", 429);
    await api(
      "/rest/v1/rpc/academy_exam_flag",
      {
        p_attempt_id: input.data.attemptId,
        p_item_id: input.data.itemId,
        p_flagged: input.data.flagged,
      },
      token,
    );
    return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return jsonError("ทำเครื่องหมายไม่ได้ แบบวัดอาจหมดเวลาหรือถูกส่งแล้ว", 409);
  }
}
