import { boundedJson, jsonError, limited, sameOrigin } from "@/lib/server";
import { calculateTuitionV2, tuitionRequest } from "@/lib/tuition-v2";
import { tuitionCatalog } from "@/lib/tuition-v2-catalog";
import { aiTutorEnabled, tuitionV2Enabled } from "@/lib/features";

export async function POST(req: Request) {
  if (!tuitionV2Enabled()) return jsonError("โปรแกรมวางแผนยังไม่เปิดให้บริการ", 404);
  if (!sameOrigin(req)) return jsonError("กรุณาส่งผ่านหน้าเว็บไซต์ Academy", 403);
  const input = tuitionRequest.safeParse(await boundedJson(req).catch(() => null));
  if (!input.success) return jsonError("กรุณาตรวจวิชาที่เลือกและรายการเรียน", 400);
  try {
    if (await limited(req, "tuition_estimate", 45, 60)) return jsonError("กรุณาลองอีกครั้งในอีกสักครู่", 429);
    const catalog = await tuitionCatalog();
    const requestedProduct = catalog.policy.products.find((product) => product.code === input.data.product && product.status === "published");
    if (requestedProduct?.includesAi && !aiTutorEnabled()) return jsonError("แพ็กเกจ AI ยังไม่เปิดให้เลือก กรุณาเลือกเฉพาะบริการที่พร้อมใช้งาน", 409);
    const estimate = calculateTuitionV2(input.data, catalog.prices, catalog.policy, catalog.today);
    const aiCodes = new Set(catalog.policy.products.filter((product) => product.status === "published" && product.includesAi).map((product) => product.code));
    if (!aiTutorEnabled()) estimate.recommendations = estimate.recommendations.filter((option) => !option.code || !aiCodes.has(option.code));
    if (!estimate.recommendations.length) estimate.recommendationStatus = "ยังไม่มีแพ็กเกจที่เผยแพร่และเปิดใช้ได้ตรงกับกิจกรรมเพื่อเปรียบเทียบ";
    return Response.json({ estimate, pricedOn: catalog.today }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return jsonError("ยังตรวจราคาที่เผยแพร่ไม่ได้ กรุณาลองใหม่หรือติดต่อครู", 503);
  }
}
