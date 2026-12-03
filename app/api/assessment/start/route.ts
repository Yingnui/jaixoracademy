import { assessmentStartSchema } from "@/lib/exam";
import { api, boundedJson, examStudentToken, jsonError, limited, sameOrigin } from "@/lib/server";
import { assessmentEnabled } from "@/lib/features";

export async function POST(req: Request) {
  if (!assessmentEnabled()) return jsonError("ระบบวัดระดับออนไลน์ยังไม่เปิดให้บริการ", 404);
  if (!sameOrigin(req)) return jsonError("คำขอไม่ถูกต้อง", 403);
  const token = await examStudentToken();
  if (!token) return jsonError("กรุณาเข้าสู่ระบบบัญชีนักเรียน", 401);
  try {
    if (await limited(req, "exam_start", 10, 3600))
      return jsonError("เริ่มแบบวัดบ่อยเกินไป กรุณาลองใหม่ภายหลัง", 429);
    const input = assessmentStartSchema.safeParse(await boundedJson(req).catch(() => null));
    if (!input.success) return jsonError("กรุณาตรวจสอบชั้นเรียน โรงเรียน และประเภทห้อง", 400);
    const started = await api<{
      attemptId: string;
      seriesId: string;
      phase: string;
      questionCount: number;
    }>(
      "/rest/v1/rpc/academy_exam_start",
      {
        p_school_id: input.data.schoolId,
        p_room_choice_id: input.data.roomChoiceId,
        p_grade: input.data.grade,
        p_phase: input.data.phase,
        p_series_id: input.data.seriesId ?? null,
      },
      token,
    );
    return Response.json(started, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message.includes("Backend returned 400"))
      return jsonError("ชุดวัดระดับยังอยู่ระหว่างตรวจทานโดยครู กรุณาติดต่อครูเพื่อทราบกำหนดการ", 409);
    if (message.includes("Backend returned 401") || message.includes("Backend returned 403"))
      return jsonError("บัญชีนี้ยังไม่ได้รับสิทธิ์ทำแบบวัด กรุณาติดต่อผู้ปกครองหรือครู", 403);
    return jsonError("ระบบวัดระดับยังไม่พร้อม กรุณาติดต่อครู", 503);
  }
}
