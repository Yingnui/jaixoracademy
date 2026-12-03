import { z } from "zod";
import { api, boundedJson, examStaffToken, jsonError, sameOrigin } from "@/lib/server";

const inputSchema = z.object({
  setId: z.uuid(),
  action: z.enum(["review", "approve", "publish", "archive"]),
});

export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError("คำขอไม่ถูกต้อง", 403);
  const token = await examStaffToken();
  if (!token) return jsonError("กรุณาเข้าสู่ระบบครู", 401);
  const input = inputSchema.safeParse(await boundedJson(req).catch(() => null));
  if (!input.success) return jsonError("ตรวจสอบสถานะชุดข้อสอบอีกครั้ง", 400);
  try {
    if (input.data.action === "publish") {
      await api("/rest/v1/rpc/academy_exam_publish_set", { p_set_id: input.data.setId }, token);
    } else {
      await api(
        "/rest/v1/rpc/academy_exam_review_set",
        {
          p_set_id: input.data.setId,
          p_action: input.data.action,
        },
        token,
      );
    }
    return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return jsonError("เปลี่ยนสถานะไม่ได้ ตรวจทานคำถามและแบบฟอร์มคู่ก่อนเผยแพร่", 409);
  }
}
