import { z } from "zod";
import { api, boundedJson, examStudentToken, jsonError, limited, sameOrigin } from "@/lib/server";
import { assessmentEnabled } from "@/lib/features";

const submitInput = z.object({ attemptId: z.uuid() });

export async function POST(req: Request) {
  if (!assessmentEnabled()) return jsonError("ระบบวัดระดับออนไลน์ยังไม่เปิดให้บริการ", 404);
  if (!sameOrigin(req)) return jsonError("คำขอไม่ถูกต้อง", 403);
  const token = await examStudentToken();
  if (!token) return jsonError("กรุณาเข้าสู่ระบบบัญชีนักเรียน", 401);
  try {
    const input = submitInput.safeParse(await boundedJson(req).catch(() => null));
    if (!input.success) return jsonError("ไม่พบแบบวัดนี้", 400);
    if (await limited(req, "exam_submit", 5, 3600, input.data.attemptId))
      return jsonError("ส่งแบบวัดบ่อยเกินไป", 429);
    const result = await api(
      "/rest/v1/rpc/academy_exam_submit",
      { p_attempt_id: input.data.attemptId },
      token,
    );
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return jsonError("ส่งแบบวัดไม่ได้ กรุณาตรวจสถานะหรือขอความช่วยเหลือจากครู", 409);
  }
}
