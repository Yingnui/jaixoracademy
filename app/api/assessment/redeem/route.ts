import { createHash } from "node:crypto";
import { z } from "zod";
import { assessmentEnabled } from "@/lib/features";
import { api, boundedJson, examStudentToken, jsonError, limited, sameOrigin } from "@/lib/server";

const inputSchema = z
  .object({
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^JX-FREE-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{10}$/),
  })
  .strict();

type Redemption = {
  id: string;
  status: "redeemed" | "started" | "completed";
  expiresAt: string;
  attemptId: string | null;
};

export async function POST(req: Request) {
  if (!assessmentEnabled()) return jsonError("ระบบวัดระดับออนไลน์ยังไม่เปิดให้บริการ", 404);
  if (!sameOrigin(req)) return jsonError("คำขอไม่ถูกต้อง", 403);
  const token = await examStudentToken();
  if (!token) return jsonError("กรุณาเข้าสู่ระบบบัญชีนักเรียน", 401);
  try {
    if (await limited(req, "exam_code_redeem_ip", 12, 900))
      return jsonError("ลองใช้รหัสบ่อยเกินไป กรุณารอสักครู่", 429);
    if (await limited(req, "exam_code_redeem_user", 6, 900, token))
      return jsonError("ลองใช้รหัสบ่อยเกินไป กรุณารอสักครู่", 429);
    const parsed = inputSchema.safeParse(await boundedJson(req).catch(() => null));
    if (!parsed.success) return jsonError("ตรวจสอบรูปแบบรหัสเข้าสอบอีกครั้ง", 400);
    const codeHash = createHash("sha256").update(parsed.data.code).digest("hex");
    const redemption = await api<Redemption>(
      "/rest/v1/rpc/academy_exam_redeem_access_code",
      { p_code_hash: codeHash },
      token,
    );
    return Response.json(redemption, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message.includes("Backend returned 400") || message.includes("Backend returned 403"))
      return jsonError("รหัสนี้ใช้ไม่ได้ หมดอายุ หรือไม่ตรงกับบัญชีนักเรียน", 404);
    return jsonError("ระบบตรวจรหัสยังไม่พร้อม กรุณาลองอีกครั้ง", 503);
  }
}
