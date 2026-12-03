import { NextResponse } from "next/server";
import { z } from "zod";
import { api, jsonError, sameOrigin, sitePath, staffToken } from "@/lib/server";
import { stages } from "@/lib/content";
export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError("คำขอไม่ถูกต้อง", 403);
  const token = await staffToken();
  if (!token) return jsonError("กรุณาเข้าสู่ระบบ", 401);
  const f = await req.formData(),
    id = f.get("id"),
    action = f.get("action"),
    value = f.get("value") || "";
  if (
    !z.uuid().safeParse(id).success ||
    !z.enum(["stage", "approve", "sent", "erase"]).safeParse(action).success ||
    (action === "stage" && !z.enum(stages).safeParse(value).success) ||
    (action === "erase" && f.get("confirm") !== "ERASE")
  )
    return jsonError("ตรวจสอบคำขออีกครั้ง", 400);
  try {
    await api("/rest/v1/rpc/academy_manage", { p_id: id, p_action: action, p_value: value }, token);
  } catch {
    return jsonError("บันทึกไม่ได้ กรุณาตรวจสถานะล่าสุด", 409);
  }
  return NextResponse.redirect(sitePath("admin"), 303);
}
