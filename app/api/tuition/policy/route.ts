import { NextResponse } from "next/server";
import { z } from "zod";
import { api, boundedJson, jsonError, sameOrigin, staffToken } from "@/lib/server";
import { tuitionPolicy } from "@/lib/tuition-v2";

const version = z.string().regex(/^[a-zA-Z0-9._-]{1,80}$/);
const saveRequest = z.object({
  action: z.literal("save"),
  version,
  effectiveFrom: z.iso.date(),
  effectiveUntil: z.iso.date().nullable(),
  configuration: z.unknown(),
}).strict();
const publishRequest = z.object({ action: z.literal("publish"), version }).strict();
const requestSchema = z.discriminatedUnion("action", [saveRequest, publishRequest]);

export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError("คำขอไม่ถูกต้อง", 403);
  const token = await staffToken();
  if (!token) return jsonError("กรุณาเข้าสู่ระบบ", 401);
  const body = requestSchema.safeParse(await boundedJson(req).catch(() => null));
  if (!body.success) return jsonError("กรุณาตรวจข้อมูลนโยบายอีกครั้ง", 400);
  try {
    if (body.data.action === "publish") {
      await api("/rest/v1/rpc/academy_tuition_policy_publish", { p_version: body.data.version }, token);
      return NextResponse.json({ status: "published" });
    }
    const parsed = tuitionPolicy.safeParse(body.data.configuration);
    if (!parsed.success || parsed.data.version !== body.data.version) return jsonError("ข้อมูลนโยบายไม่ผ่านการตรวจสอบ", 400);
    if (body.data.effectiveUntil && body.data.effectiveUntil < body.data.effectiveFrom) return jsonError("วันที่สิ้นสุดต้องไม่ก่อนวันเริ่ม", 400);
    const { version: policyVersion, ...configuration } = parsed.data;
    await api("/rest/v1/rpc/academy_tuition_policy_save", {
      p_version: policyVersion,
      p_effective_from: body.data.effectiveFrom,
      p_effective_until: body.data.effectiveUntil,
      p_configuration: configuration,
    }, token);
    return NextResponse.json({ status: "draft_saved" });
  } catch {
    return jsonError("บันทึกไม่ได้ ตรวจสิทธิ์และวันที่ของนโยบาย แล้วลองอีกครั้ง", 409);
  }
}
