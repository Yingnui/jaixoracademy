import "server-only";
import type { ParsedTuitionRequest } from "@/lib/tuition-v2";
import { TuitionWizard } from "@/components/TuitionWizard";
import { tuitionCatalog } from "@/lib/tuition-v2-catalog";
import { aiTutorEnabled } from "@/lib/features";
import { line } from "@/lib/content";

export async function PublishedTuitionPlanner({
  initialSubjects = [],
}: {
  initialSubjects?: ParsedTuitionRequest["subjects"];
}) {
  const catalog = await tuitionCatalog().catch(() => null);
  const products =
    catalog?.policy.products.flatMap(({ code, status, includesAi }) => {
      if (status !== "published" || (includesAi && !aiTutorEnabled())) return [];
      const price = catalog.prices.find(
        (entry) => entry.code === code && ["month", "year", "package"].includes(entry.kind),
      );
      return price
        ? [{ code, label: price.label, kind: price.kind, amount: price.amount, includesAi }]
        : [];
    }) ?? [];
  const travelZones =
    catalog?.prices
      .filter((price) => price.kind === "area")
      .map((price) => ({ code: price.code, label: price.label, amount: price.amount })) ?? [];
  return (
    <>
      {" "}
      {catalog ? (
        <TuitionWizard
          initialSubjects={initialSubjects}
          products={products}
          travelZones={travelZones}
          aiAvailable={aiTutorEnabled() && products.some((product) => product.includesAi)}
        />
      ) : (
        <p>
          ยังโหลดราคาที่เผยแพร่ไม่ได้ กรุณาลองใหม่หรือ{" "}
          <a className="text-link" href={line}>
            ติดต่อครูทาง LINE
          </a>
        </p>
      )}
    </>
  );
}
