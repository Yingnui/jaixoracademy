import "server-only";
import { api, staffToken, type PriceRecord } from "./server";
import proposals from "./proposals.json";
export async function adminPrices(): Promise<PriceRecord[]> {
  const token = await staffToken();
  if (!token) return [];
  if (!process.env.SUPABASE_URL)
    return proposals.map((p, i) => ({
      ...p,
      id: "00000000-0000-4000-8000-" + String(i + 1).padStart(12, "0"),
      status: "draft",
      valid_from: "2026-12-01",
      valid_until: null,
    }));
  return api<PriceRecord[]>(
    "/rest/v1/academy_prices?select=*&order=code,valid_from.desc",
    undefined,
    token,
  );
}
export const isoToday = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" });
