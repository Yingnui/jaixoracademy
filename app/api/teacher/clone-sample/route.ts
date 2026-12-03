import { sampleCloneSchema } from "@/lib/exam";
import { api, boundedJson, examStaffToken, jsonError, limited, sameOrigin } from "@/lib/server";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError("คำขอไม่ถูกต้อง", 403);
  const token = await examStaffToken();
  if (!token) return jsonError("กรุณาเข้าสู่ระบบครู", 401);
  const input = sampleCloneSchema.safeParse(await boundedJson(req).catch(() => null));
  if (!input.success) return jsonError("เลือกชุดตัวอย่างและเป้าหมายอีกครั้ง", 400);
  try {
    if (await limited(req, "exam_clone_sample", 5, 86400, token))
      return jsonError("สร้างชุดร่างครบจำนวนที่กำหนดในวันนี้แล้ว", 429);
    const result = await api<{ pairCode: string; beforeSetId: string; afterSetId: string }>(
      "/rest/v1/rpc/academy_exam_clone_sample_pair",
      {
        p_source_set_id: input.data.setId,
        p_scope: input.data.scope,
        p_school_id: input.data.scope === "school_room" ? input.data.schoolId : null,
        p_room_choice_id: input.data.scope === "school_room" ? input.data.roomChoiceId : null,
      },
      token,
    );
    return Response.json(result, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch {
    return jsonError("สร้างชุดร่างไม่ได้ ตรวจสิทธิ์และสถานะของชุดตัวอย่างอีกครั้ง", 409);
  }
}
