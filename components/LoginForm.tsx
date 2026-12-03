"use client";
import { useState } from "react";
import { academyPath } from "@/lib/paths";
import { useHydrated } from "@/components/useHydrated";
export function LoginForm({
  endpoint = "/api/login",
  destination = "/admin",
}: {
  endpoint?: string;
  destination?: string;
} = {}) {
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    ready = useHydrated();
  return (
    <form
      action={academyPath(endpoint)}
      className="register-card fields"
      method="post"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError("");
        try {
          const f = new FormData(e.currentTarget);
          const r = await fetch(academyPath(endpoint), {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: f.get("email"), password: f.get("password") }),
          });
          if (r.ok) {
            // Reload after the server sets the HttpOnly session cookie so the destination
            // is rendered with the new authorization state.
            window.location.assign(academyPath(destination));
            return;
          }
          const v = await r.json().catch(() => ({}));
          setError(v.error || "เข้าสู่ระบบไม่ได้");
        } catch {
          setError("เชื่อมต่อระบบไม่ได้ กรุณาลองอีกครั้ง");
        } finally {
          setBusy(false);
        }
      }}
    >
      <label>
        อีเมล
        <input autoComplete="username" type="email" required name="email" maxLength={254} />
      </label>
      <label>
        รหัสผ่าน
        <input
          autoComplete="current-password"
          type="password"
          required
          name="password"
          maxLength={256}
        />
      </label>
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      <button className="button" disabled={busy || !ready}>
        {!ready ? "กำลังเตรียมระบบ" : busy ? "กำลังตรวจสอบ" : "เข้าสู่ระบบ"}
      </button>
    </form>
  );
}
