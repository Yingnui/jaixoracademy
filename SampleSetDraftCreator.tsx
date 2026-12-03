"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { ExamTargets } from "@/lib/exam";

export function SampleSetDraftCreator({ setId, targets }: { setId: string; targets: ExamTargets }) {
  const router = useRouter();
  const [scope, setScope] = useState<"central" | "school_room">("central");
  const [schoolId, setSchoolId] = useState(targets.schools[0]?.id || "");
  const [roomChoiceId, setRoomChoiceId] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const rooms = targets.roomChoices.filter((room) => room.schoolId === schoolId);

  async function clone() {
    setBusy(true);
    setMessage("");
    const response = await fetch("/api/teacher/clone-sample", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        scope === "central" ? { setId, scope } : { setId, scope, schoolId, roomChoiceId },
      ),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      setMessage(result.error || "สร้างชุดร่างไม่ได้");
      setBusy(false);
      return;
    }
    setMessage("สร้างคู่ชุดร่างแล้ว ต้องตรวจคำถาม เฉลย ทักษะ แหล่งที่มา และสิทธิ์ก่อนเผยแพร่");
    setBusy(false);
    router.refresh();
  }

  return (
    <div className="review-controls">
      <label>
        สร้างสำเนาร่างในคลังพร้อมใช้
        <select
          value={scope}
          onChange={(event) => setScope(event.target.value as "central" | "school_room")}
        >
          <option value="central">แบบวัดกลาง</option>
          <option value="school_room">ชุดเสริมตามโรงเรียนและประเภทห้อง</option>
        </select>
      </label>
      {scope === "school_room" && (
        <>
          <label>
            โรงเรียนเป้าหมาย
            <select
              value={schoolId}
              onChange={(event) => {
                setSchoolId(event.target.value);
                setRoomChoiceId("");
              }}
            >
              {targets.schools.map((school) => (
                <option key={school.id} value={school.id}>
                  {school.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            ประเภทห้อง
            <select
              required
              value={roomChoiceId}
              onChange={(event) => setRoomChoiceId(event.target.value)}
            >
              <option value="">เลือกประเภทห้อง</option>
              {rooms.map((room) => (
                <option key={room.id} value={room.id}>
                  {room.label}
                </option>
              ))}
            </select>
          </label>
        </>
      )}
      <button
        className="button secondary"
        type="button"
        disabled={busy || !targets.schools.length || (scope === "school_room" && !roomChoiceId)}
        onClick={clone}
      >
        {busy ? "กำลังสร้างชุดร่าง" : "สร้างคู่ชุดร่างเพื่อให้ครูตรวจ"}
      </button>
      <small>ตัวอย่างต้นทางเป็นโจทย์แต่งใหม่ ไม่ใช่ข้อสอบจริง ชุดที่สร้างยังเป็นร่างและนักเรียนทำไม่ได้</small>
      {message && (
        <p role="status" className="form-hint">
          {message}
        </p>
      )}
    </div>
  );
}
