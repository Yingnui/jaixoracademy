import { z } from "zod";
import { api, examStudentToken, jsonError } from "@/lib/server";
import { assessmentEnabled } from "@/lib/features";

const maxBytes = 2 * 1024 * 1024;
const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function GET(req: Request) {
  if (!assessmentEnabled()) return jsonError("ระบบวัดระดับออนไลน์ยังไม่เปิดให้บริการ", 404);
  const token = await examStudentToken();
  if (!token) return jsonError("กรุณาเข้าสู่ระบบบัญชีนักเรียน", 401);
  const url = new URL(req.url);
  const attemptId = url.searchParams.get("attemptId") || "";
  const itemId = url.searchParams.get("itemId") || "";
  if (!z.uuid().safeParse(attemptId).success || !z.uuid().safeParse(itemId).success)
    return jsonError("ไม่พบไฟล์ประกอบข้อสอบ", 404);

  try {
    const path = await api<string>(
      "/rest/v1/rpc/academy_exam_asset_allowed",
      { p_attempt_id: attemptId, p_item_id: itemId },
      token,
    );
    const base = process.env.SUPABASE_URL?.replace(/\/$/, "");
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!base || !serviceKey || !path) return jsonError("ไฟล์ข้อสอบยังไม่พร้อม", 503);
    const objectPath = path.split("/").map(encodeURIComponent).join("/");
    const result = await fetch(`${base}/storage/v1/object/academy-exam-assets/${objectPath}`, {
      headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` },
      cache: "no-store",
      signal: AbortSignal.timeout(9000),
    });
    if (!result.ok) return jsonError("ไม่พบไฟล์ประกอบข้อสอบ", 404);
    const contentType = (result.headers.get("content-type") || "").split(";")[0].toLowerCase();
    if (!allowedTypes.has(contentType)) return jsonError("ชนิดไฟล์ไม่รองรับ", 415);
    const declaredSize = Number(result.headers.get("content-length") || 0);
    if (declaredSize > maxBytes) return jsonError("ไฟล์มีขนาดใหญ่เกินไป", 413);
    const reader = result.body?.getReader();
    if (!reader) return jsonError("อ่านไฟล์ไม่ได้", 404);
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        return jsonError("ไฟล์มีขนาดใหญ่เกินไป", 413);
      }
      chunks.push(value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return new Response(bytes, {
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(size),
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
      },
    });
  } catch {
    return jsonError("โหลดไฟล์ประกอบไม่ได้", 404);
  }
}
