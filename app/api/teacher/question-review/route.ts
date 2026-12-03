import { z } from "zod";
import { api, boundedJson, examStaffToken, jsonError, sameOrigin } from "@/lib/server";

const reviewInput = z.object({
  questionId: z.uuid(),
  version: z.number().int().min(1).max(100),
  action: z.enum(["review", "approve", "publish", "archive"]),
});

export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError("คำขอไม่ถูกต้อง", 403);
  const token = await examStaffToken();
  if (!token) return jsonError("กรุณาเข้าสู่ระบบครู", 401);
  const input = reviewInput.safeParse(await boundedJson(req).catch(() => null));
  if (!input.success) return jsonError("ตรวจสอบการเปลี่ยนสถานะอีกครั้ง", 400);
  try {
    await api(
      "/rest/v1/rpc/academy_exam_review_question",
      {
        p_question_id: input.data.questionId,
        p_version: input.data.version,
        p_action: input.data.action,
      },
      token,
    );
    return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return jsonError("เปลี่ยนสถานะไม่ได้ ตรวจขั้น Draft → Review → Approved → Published", 409);
  }
}
