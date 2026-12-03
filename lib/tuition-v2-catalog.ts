import "server-only";
import { api } from "./server";
import { tuitionPolicy, type TuitionPolicy } from "./tuition-v2";
import type { Price } from "./tuition";

const baseline: TuitionPolicy = {
  version: "base-published-rates", products: [], discounts: [],
  stacking: "additive", capBasisPoints: 0, homeMinimumMinutes: 120,
};

export async function tuitionCatalog() {
  const { prices, policy, today } = await api<{
    prices: (Price & { id: string; updated_at: string })[];
    policy: unknown;
    today: string;
  }>("/rest/v1/rpc/academy_tuition_catalog_v2", {}, undefined, true);
  return { prices, today, policy: tuitionPolicy.parse(policy ?? baseline) };
}
