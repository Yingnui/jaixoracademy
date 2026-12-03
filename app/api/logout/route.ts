import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { api, cookieName, jsonError, sameOrigin, sitePath } from "@/lib/server";
export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError("คำขอไม่ถูกต้อง", 403);
  const token = (await cookies()).get(cookieName)?.value;
  if (token) await api("/auth/v1/logout?scope=local", {}, token).catch(() => null);
  const res = NextResponse.redirect(sitePath("login"), 303);
  res.cookies.delete(cookieName);
  return res;
}
