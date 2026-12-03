import { z } from "zod";
import { api, examStudentToken, jsonError } from "@/lib/server";
import { assessmentEnabled } from "@/lib/features";

export async function GET(_req: Request, context: { params: Promise<{ attemptId: string }> }) {
  if (!assessmentEnabled()) return jsonError("ระบบวัดระดับออนไลน์ยังไม่เปิดให้บริการ", 404);
  const token = await examStudentToken();
  if (!token) return jsonError("กรุณาเข้าสู่ระบบบัญชีนักเรียน", 401);
  const { attemptId } = await context.params;
  if (!z.uuid().safeParse(attemptId).success) return jsonError("ไม่พบผลแบบวัดนี้", 404);
  try {
    const result = await api(
      "/rest/v1/rpc/academy_exam_student_result",
      { p_attempt_id: attemptId },
      token,
    );
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return jsonError("ไม่พบผลแบบวัด หรือยังส่งคำตอบไม่ครบ", 404);
  }
}
