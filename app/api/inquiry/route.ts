import { boundedJson, intakeOpen, api, prices, sameOrigin, jsonError, limited } from "@/lib/server";
import { inquiry } from "@/lib/schema";
import { consentText, consentVersion } from "@/lib/content";
import { calculate } from "@/lib/tuition";
export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError("กรุณาส่งผ่านหน้าเว็บไซต์", 403);
  if (!intakeOpen()) return jsonError("ขณะนี้รับเรื่องทาง LINE หรือโทรศัพท์", 503);
  try {
    if (await limited(req, "intake", 12, 600))
      return jsonError("ส่งบ่อยเกินไป กรุณาลองอีกครั้งภายหลัง", 429);
    const parsed = inquiry.safeParse(await boundedJson(req).catch(() => null));
    if (!parsed.success) return jsonError("กรุณาตรวจข้อมูล เบอร์โทร และการยินยอมอีกครั้ง", 400);
    const { requestId, selection, consent, website, ...data } = parsed.data;
    if (!consent || website) return jsonError("ข้อมูลไม่ถูกต้อง", 400);
    if (await limited(req, "phone", 4, 3600, data.phone))
      return jsonError("ได้รับคำขอหลายครั้ง กรุณาติดต่อทาง LINE", 429);
    const catalog = selection ? await prices() : [];
    let quote = null;
    try {
      quote = selection ? calculate(selection, catalog) : null;
    } catch {
      return jsonError("ราคาเปลี่ยนแปลง กรุณากลับไปคำนวณใหม่", 409);
    }
    await api(
      "/rest/v1/rpc/academy_intake",
      {
        p_id: requestId,
        p_data: data,
        p_version: consentVersion,
        p_consent: consentText,
        p_selection: selection,
        p_quote: quote,
      },
      undefined,
      true,
    );
    return Response.json({ reference: requestId.slice(0, 8).toUpperCase() }, { status: 201 });
  } catch {
    return jsonError("ระบบยังบันทึกไม่ได้ กรุณาลองอีกครั้งหรือติดต่อทาง LINE", 503);
  }
}
