"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { api, staffToken } from "@/lib/server";

const schema = z.object({
  grade: z.coerce.number().int().min(4).max(6),
  subject: z.enum(["math", "science", "english", "thai", "social", "logic"]),
  prompt: z.string().trim().min(5).max(3000),
  skill: z.string().trim().min(1).max(120),
  options: z
    .array(z.string().trim().min(1).max(500))
    .length(4)
    .refine((v) => new Set(v.map((o) => o.normalize("NFKC").toLowerCase())).size === 4),
  answer: z.coerce.number().int().min(0).max(3),
  explanation: z.string().trim().min(1).max(2000),
  difficulty: z.coerce.number().int().min(1).max(5),
});
export async function queueQuestion(data: FormData) {
  const token = await staffToken();
  if (!token) redirect("/login");
  const parsed = schema.safeParse({ ...Object.fromEntries(data), options: data.getAll("option") });
  if (!parsed.success) redirect("/admin/question-factory?notice=invalid");
  let status = "saved";
  try {
    await api("/rest/v1/rpc/academy_factory_queue", { p_item: parsed.data }, token);
  } catch {
    status = "failed";
  }
  redirect(
    "/admin/question-factory?grade=" +
      parsed.data.grade +
      "&subject=" +
      parsed.data.subject +
      "&notice=" +
      status,
  );
}
