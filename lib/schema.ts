import { z } from "zod";
import { budgets, formats, subjects } from "./content";
import { selection } from "./tuition";
const short = z.string().trim().max(100);
export const inquiry = z
  .object({
    requestId: z.uuid(),
    parent: short.min(1),
    phone: z
      .string()
      .trim()
      .transform((v) => v.replace(/[ -]/g, ""))
      .pipe(z.string().regex(/^0[1-9]\d{7,8}$/)),
    line: short,
    nickname: short.min(1),
    grade: z.enum(["ป.5", "ป.6"]),
    school: short,
    targetSchool: short,
    year: z.coerce.number().int().min(2570).max(2600),
    program: short,
    weak: z.array(z.enum(subjects)).max(5),
    format: z.enum(["ยังไม่แน่ใจ", ...formats]),
    budget: z.enum(budgets),
    consent: z.literal(true),
    website: z.literal(""),
    selection: selection.nullable(),
  })
  .strict();
export type LeadData = Omit<
  z.infer<typeof inquiry>,
  "requestId" | "selection" | "consent" | "website"
>;
export function csvCell(value: unknown) {
  let s = String(value ?? "");
  if (/^[\s\uFEFF]*[=+@-]|^[\t\r\n]/u.test(s)) s = "'" + s;
  return '"' + s.replaceAll('"', '""') + '"';
}
