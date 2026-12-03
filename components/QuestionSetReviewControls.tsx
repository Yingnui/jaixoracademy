"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { academyPath } from "@/lib/paths";

export function QuestionSetReviewControls({
  setId,
  status,
  isSample,
}: {
  setId: string;
  status: string;
  isSample: boolean;
}) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const action =
    status === "draft"
      ? "review"
      : status === "review"
        ? "approve"
        : status === "approved" && !isSample
          ? "publish"
          : "";
  const label =
    action === "review"
      ? "ส่งชุดเข้าตรวจ"
      : action === "approve"
        ? "รับรองชุดข้อสอบ"
        : action === "publish"
          ? "เผยแพร่ชุดข้อสอบ"
          : "สถานะปัจจุบัน";

  async function update() {
    setBusy(true);
    setError("");
    const response = await fetch(academyPath("/api/teacher/set-review"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ setId, action }),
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
        <button type="button" className="button secondary" disabled={busy} onClick={update}>
          {busy ? "กำลังบันทึก" : label}
        </button>
      ) : (
        <span className="status-pill">{isSample ? "ตัวอย่างไม่เผยแพร่" : status}</span>
      )}
      {isSample && <small>ชุดตัวอย่างรอตรวจ แยกจากชุดพร้อมใช้</small>}
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
    </div>
  );
}
