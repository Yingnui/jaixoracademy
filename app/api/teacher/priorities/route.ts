import { prioritiesSchema } from "@/lib/exam";
import { api, boundedJson, examStaffToken, jsonError, sameOrigin } from "@/lib/server";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError("คำขอไม่ถูกต้อง", 403);
  const token = await examStaffToken();
  if (!token) return jsonError("กรุณาเข้าสู่ระบบครู", 401);
  const input = prioritiesSchema.safeParse(await boundedJson(req).catch(() => null));
  if (!input.success) return jsonError("เลือกได้ไม่เกิน 3 ทักษะ", 400);
  try {
    await api(
      "/rest/v1/rpc/academy_exam_save_priorities",
      {
        p_attempt_id: input.data.attemptId,
        p_skill_codes: input.data.skillCodes,
      },
      token,
    );
    return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return jsonError("บันทึกหัวข้อเร่งด่วนไม่ได้ กรุณาตรวจสิทธิ์ของครู", 403);
  }
}
