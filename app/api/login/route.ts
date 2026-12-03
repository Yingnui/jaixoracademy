import { NextResponse } from "next/server";
import { z } from "zod";
import {
  api,
  authorized,
  boundedJson,
  cookieName,
  jsonError,
  limited,
  sameOrigin,
  site,
} from "@/lib/server";
export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError("คำขอไม่ถูกต้อง", 403);
  try {
    if (await limited(req, "login", 12, 900)) return jsonError("กรุณาลองใหม่ภายหลัง", 429);
    const v = z
      .object({ email: z.email().max(254), password: z.string().min(1).max(256) })
      .safeParse(await boundedJson(req).catch(() => null));
    if (!v.success) return jsonError("ตรวจสอบอีเมลและรหัสผ่าน", 400);
    const auth = await api<{ access_token: string; expires_in: number }>(
      "/auth/v1/token?grant_type=password",
      v.data,
    ).catch(() => null);
    if (!auth || !(await authorized(auth.access_token)))
      return jsonError("เข้าสู่ระบบไม่ได้ กรุณาตรวจสอบสิทธิ์และข้อมูล", 401);
    const res = NextResponse.json({ ok: true });
    res.cookies.set(cookieName, auth.access_token, {
      httpOnly: true,
      secure: site().protocol === "https:",
      sameSite: "strict",
      path: "/academy",
      maxAge: Math.min(auth.expires_in, 3600),
    });
    return res;
  } catch {
    return jsonError("ระบบเข้าสู่ระบบยังไม่พร้อม", 503);
  }
}
