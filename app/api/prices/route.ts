import { z } from "zod";
import { NextResponse } from "next/server";
import { api, jsonError, sameOrigin, sitePath, staffToken } from "@/lib/server";
export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError("คำขอไม่ถูกต้อง", 403);
  const t = await staffToken();
  if (!t) return jsonError("กรุณาเข้าสู่ระบบ", 401);
  const f = await req.formData();
  const p = z
    .object({
      id: z.uuid().nullable(),
      code: z.string().regex(/^[a-z][a-z0-9_]{0,59}$/),
      label: z.string().trim().min(1).max(100),
      kind: z.enum(["hour", "month", "year", "package", "once", "discount", "area"]),
      amount: z.coerce.number().min(0).max(9999999),
      status: z.enum(["draft", "published", "archived"]),
      valid_from: z.iso.date(),
      valid_until: z.iso.date().nullable(),
      waives_plan: z.boolean(),
    })
    .safeParse({
      ...Object.fromEntries(f),
      id: f.get("id") || null,
      valid_until: f.get("valid_until") || null,
      waives_plan: f.has("waives_plan"),
    });
  if (!p.success) return jsonError("ข้อมูลราคาไม่ครบ", 400);
  try {
    await api("/rest/v1/rpc/academy_price_save", { p: p.data }, t);
  } catch {
    return jsonError("บันทึกไม่ได้ กรุณาตรวจส่วนลดและช่วงวันที่", 400);
  }
  return NextResponse.redirect(sitePath("admin/pricing"), 303);
}
