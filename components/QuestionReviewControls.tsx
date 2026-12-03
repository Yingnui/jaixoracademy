"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { academyPath } from "@/lib/paths";

export function QuestionReviewControls({
  questionId,
  version,
  collection,
  status,
}: {
  questionId: string;
  version: number;
  collection: "sample" | "ready";
  status: string;
}) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const action =
    status === "draft"
      ? "review"
      : status === "review"
        ? "approve"
        : status === "approved" && collection === "ready"
          ? "publish"
          : "";
  const label =
    action === "review"
      ? "เริ่มตรวจทาน"
      : action === "approve"
        ? "รับรองข้อสอบ"
        : action === "publish"
          ? "เผยแพร่ข้อสอบ"
          : "สถานะปัจจุบัน";

  async function update() {
    setBusy(true);
    setError("");
    const response = await fetch(academyPath("/api/teacher/question-review"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questionId, version, action }),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      setError(result.error || "เปลี่ยนสถานะไม่ได้");
      setBusy(false);
      return;
    }
    setBusy(false);
    router.refresh();
  }

  return (
    <div className="review-controls">
      {action ? (
        <button type="button" className="button secondary" onClick={update} disabled={busy}>
          {busy ? "กำลังบันทึก" : label}
        </button>
      ) : (
        <span className="status-pill">
          {status === "archived" ? "เก็บถาวร" : "ตัวอย่างยังเผยแพร่ไม่ได้"}
        </span>
      )}
      {collection === "sample" && <small>ชุดตัวอย่างแยกจากคลังพร้อมใช้</small>}
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
    </div>
  );
}
