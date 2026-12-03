import "server-only";
import { cookies } from "next/headers";
import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import proposals from "./proposals.json";
import { consentVersion } from "./content";
import { isTrustedOrigin } from "./paths";
import type { Price, Selection, calculate } from "./tuition";
import type { LeadData } from "./schema";
export const site = () => {
  const configured = process.env.SITE_URL || "https://jaixora.com/academy/";
  return new URL(configured.endsWith("/") ? configured : `${configured}/`);
};
export const sitePath = (path: string) => new URL(path.replace(/^\/+/, ""), site());
const url = () => process.env.SUPABASE_URL?.replace(/\/$/, "");
const anon = () => process.env.SUPABASE_ANON_KEY || "";
export function intakeOpen() {
  return Boolean(
    url() &&
    anon() &&
    process.env.SUPABASE_SERVICE_ROLE_KEY &&
    (process.env.RATE_LIMIT_SECRET?.length || 0) >= 32 &&
    process.env.CONSENT_VERSION === consentVersion,
  );
}
export async function api<T>(
  path: string,
  body?: unknown,
  token?: string,
  service = false,
): Promise<T> {
  const key = service ? process.env.SUPABASE_SERVICE_ROLE_KEY : anon();
  if (!url() || !key) throw Error("Backend unavailable");
  const res = await fetch(url() + path, {
    method: body === undefined ? "GET" : "POST",
    cache: "no-store",
    headers: {
      apikey: key,
      Authorization: "Bearer " + (token || key),
      "Content-Type": "application/json",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(9000),
  });
  if (!res.ok) throw Error("Backend returned " + res.status);
  const raw = await res.text();
  if (!raw) return undefined as T;
  return JSON.parse(raw) as T;
}
export type PriceRecord = Price & {
  id: string;
  status: string;
  valid_from: string;
  valid_until: string | null;
};
export async function prices(): Promise<Price[]> {
  if (!url()) return proposals;
  const rows = await api<Price[]>(
    "/rest/v1/academy_prices?select=code,label,amount,kind,waives_plan&order=valid_from.desc,updated_at.desc,id.desc",
  );
  return [...new Map(rows.toReversed().map((p) => [p.code, p])).values()];
}
export async function authorized(token: string) {
  return Boolean(
    token && (await api<boolean>("/rest/v1/rpc/academy_is_staff", {}, token).catch(() => false)),
  );
}
export const cookieName = "academy_session";
export const studentCookieName = "academy_student_session";
export const examStaffCookieName = "academy_exam_staff_session";
export async function staffToken() {
  const t = (await cookies()).get(cookieName)?.value || "";
  return (await authorized(t)) ? t : null;
}
export async function examStudentToken() {
  const t = (await cookies()).get(studentCookieName)?.value || "";
  if (!t) return null;
  return (await api<boolean>("/rest/v1/rpc/academy_is_exam_student", {}, t).catch(() => false))
    ? t
    : null;
}
export async function examStaffToken() {
  const t = (await cookies()).get(examStaffCookieName)?.value || "";
  if (!t) return null;
  return (await api<boolean>("/rest/v1/rpc/academy_is_exam_staff", {}, t).catch(() => false))
    ? t
    : null;
}
export function sameOrigin(req: Request) {
  return isTrustedOrigin(req.headers.get("origin"), site().origin);
}
export function jsonError(message: string, status: number) {
  return Response.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
}
export async function limited(
  req: Request,
  action: string,
  count: number,
  seconds: number,
  identifier?: string,
) {
  const forwarded =
    process.env.VERCEL === "1"
      ? req.headers.get("x-vercel-forwarded-for")?.split(",")[0].trim()
      : null;
  const address = forwarded && isIP(forwarded) ? forwarded : "shared-ingress";
  const secret = process.env.RATE_LIMIT_SECRET;
  if (!secret || secret.length < 32) throw Error("Limiter unavailable");
  const key = createHmac("sha256", secret)
    .update(action + "|" + (identifier ?? address))
    .digest("hex");
  return !(await api<boolean>(
    "/rest/v1/rpc/academy_limit",
    { p_key: key, p_max: count, p_seconds: seconds },
    undefined,
    true,
  ));
}
export type Lead = {
  id: string;
  created_at: string;
  stage: string;
  data: LeadData;
  consent_version?: string;
  selection: Selection | null;
  quote: ReturnType<typeof calculate> | null;
  quote_state: string;
};
export async function boundedJson(req: Request) {
  if (!req.headers.get("content-type")?.startsWith("application/json"))
    throw Error("Invalid content type");
  const reader = req.body?.getReader();
  if (!reader) throw Error("Missing body");
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 12000) {
      await reader.cancel();
      throw Error("Large body");
    }
    chunks.push(value);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
