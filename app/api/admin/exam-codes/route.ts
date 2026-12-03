import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { assessmentEnabled } from "@/lib/features";
import { api, boundedJson, jsonError, limited, sameOrigin, staffToken } from "@/lib/server";

const issueSchema = z
  .object({
    campaignCode: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z0-9][a-z0-9_.-]{1,39}$/),
    validDays: z.number().int().min(1).max(30).default(7),
  })
  .strict();
const cancelSchema = z.object({ id: z.uuid(), action: z.literal("cancel") }).strict();
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function newAccessCode() {
  const suffix = Array.from(randomBytes(10), (byte) => alphabet[byte & 31]).join("");
  return `JX-FREE-${suffix}`;
}

export async function GET() {
  const token = await staffToken();
  if (!token) return jsonError("กรุณาเข้าสู่ระบบผู้ดูแล", 401);
  try {
    const codes = await api<unknown>(
      "/rest/v1/rpc/academy_exam_access_codes",
      { p_limit: 50 },
      token,
    );
    return Response.json(codes, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return jsonError("อ่านรายการรหัสสอบไม่ได้", 503);
  }
}

export async function POST(req: Request) {
  if (!assessmentEnabled()) return jsonError("เปิดสร้างรหัสได้เมื่อระบบสอบผ่านการอนุมัติและเปิดใช้แล้ว", 409);
  if (!sameOrigin(req)) return jsonError("คำขอไม่ถูกต้อง", 403);
  const token = await staffToken();
  if (!token) return jsonError("กรุณาเข้าสู่ระบบผู้ดูแล", 401);
  const parsed = issueSchema.safeParse(await boundedJson(req).catch(() => null));
  if (!parsed.success) return jsonError("ตรวจสอบชื่อแคมเปญและอายุรหัสอีกครั้ง", 400);
  try {
    if (await limited(req, "exam_code_issue", 20, 3600, token))
      return jsonError("สร้างรหัสครบจำนวนที่กำหนดแล้ว กรุณาลองใหม่ภายหลัง", 429);
    const code = newAccessCode();
    const result = await api<{ id: string; campaignCode: string; expiresAt: string }>(
      "/rest/v1/rpc/academy_exam_issue_access_code",
      {
        p_code_hash: createHash("sha256").update(code).digest("hex"),
        p_campaign_code: parsed.data.campaignCode,
        p_valid_days: parsed.data.validDays,
      },
      token,
    );
    return Response.json(
      { ...result, code },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return jsonError("สร้างรหัสสอบไม่ได้ กรุณาตรวจสิทธิ์และลองอีกครั้ง", 503);
  }
}

export async function PATCH(req: Request) {
  if (!sameOrigin(req)) return jsonError("คำขอไม่ถูกต้อง", 403);
  const token = await staffToken();
  if (!token) return jsonError("กรุณาเข้าสู่ระบบผู้ดูแล", 401);
  const parsed = cancelSchema.safeParse(await boundedJson(req).catch(() => null));
  if (!parsed.success) return jsonError("เลือกรหัสสอบที่ต้องการยกเลิกอีกครั้ง", 400);
  try {
    if (await limited(req, "exam_code_cancel", 20, 3600, token))
      return jsonError("ทำรายการบ่อยเกินไป กรุณาลองใหม่ภายหลัง", 429);
    const cancelled = await api<boolean>(
      "/rest/v1/rpc/academy_exam_cancel_access_code",
      { p_code_id: parsed.data.id },
      token,
    );
    if (!cancelled) return jsonError("รหัสนี้เริ่มใช้แล้วหรือถูกยกเลิกไปแล้ว", 409);
    return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return jsonError("ยกเลิกรหัสไม่ได้ กรุณาลองอีกครั้ง", 503);
  }
}
