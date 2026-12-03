"use client";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { academyPath } from "@/lib/paths";
export function AdminActions() {
  const r = useRouter();
  return (
    <button
      className="button secondary"
      onClick={async () => {
        const res = await fetch(academyPath("/api/logout"), { method: "POST" });
        if (res.ok) r.push("/login");
      }}
    >
      <LogOut size={15} /> ออกจากระบบ
    </button>
  );
}
