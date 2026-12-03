import { NextResponse } from "next/server";
import { z } from "zod";
import { assessmentEnabled } from "@/lib/features";
import {
  api,
  boundedJson,
  studentCookieName,
  jsonError,
  limited,
  sameOrigin,
  site,
} from "@/lib/server";

const loginInput = z.object({ email: z.email().max(254), password: z.string().min(1).max(256) });

export async function POST(req: Request) {
  if (!assessmentEnabled()) return jsonError("ระบบวัดระดับออนไลน์ยังไม่เปิดให้บริการ", 404);
  if (!sameOrigin(req)) return jsonError("คำขอไม่ถูกต้อง", 403);
  try {
    if (await limited(req, "exam_student_login", 8, 900)) return jsonError("กรุณาลองใหม่ภายหลัง", 429);
    const parsed = loginInput.safeParse(await boundedJson(req).catch(() => null));
    if (!parsed.success) return jsonError("ตรวจสอบอีเมลและรหัสผ่าน", 400);
    const session = await api<{ access_token: string; expires_in: number }>(
      "/auth/v1/token?grant_type=password",
      parsed.data,
    ).catch(() => null);
    if (!session) return jsonError("เข้าสู่ระบบไม่ได้ กรุณาตรวจสอบบัญชี", 401);
    const isStudent = await api<boolean>(
      "/rest/v1/rpc/academy_is_exam_student",
      {},
      session.access_token,
    ).catch(() => false);
    if (!isStudent) return jsonError("บัญชีนี้ยังไม่ได้รับสิทธิ์นักเรียน กรุณาติดต่อผู้ปกครองหรือครู", 403);
    const response = NextResponse.json({ ok: true });
    response.cookies.set(studentCookieName, session.access_token, {
      httpOnly: true,
      secure: site().protocol === "https:",
      sameSite: "strict",
      path: "/academy",
      maxAge: Math.min(session.expires_in, 3600),
    });
    return response;
  } catch {
    return jsonError("ระบบเข้าสู่ระบบยังไม่พร้อม", 503);
  }
}
