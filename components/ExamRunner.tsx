"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Flag, Send } from "lucide-react";
import { academyPath } from "@/lib/paths";

type ResponseValue = { option_id: string } | { value: boolean } | { text: string } | null;
type ExamItem = {
  id: string;
  position: number;
  subject: string;
  topic: string;
  skillLabel: string;
  type: string;
  prompt: Record<string, string>;
  options: { id: string; text: string }[];
  imageAssetPath: string | null;
  estimatedSeconds: number;
  flagged: boolean;
  answered: boolean;
  response: ResponseValue;
};
export type ExamData = {
  attemptId: string;
  seriesId: string;
  grade: string;
  phase: "before" | "after";
  status: string;
  deadlineAt: string;
  school: string;
  room: string;
  items: ExamItem[];
};

const subjectName: Record<string, string> = {
  math: "คณิตศาสตร์",
  science: "วิทยาศาสตร์",
  thai: "ภาษาไทย",
  english: "ภาษาอังกฤษ",
};

export function ExamRunner({ exam }: { exam: ExamData }) {
  const router = useRouter();
  const [active, setActive] = useState(0);
  const [responses, setResponses] = useState<Record<string, ResponseValue>>(() =>
    Object.fromEntries(exam.items.map((item) => [item.id, item.response])),
  );
  const [flags, setFlags] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(exam.items.map((item) => [item.id, item.flagged])),
  );
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [now, setNow] = useState(0);
  const submitStarted = useRef(false);
  const submitRef = useRef<(force?: boolean) => Promise<void>>(async () => {});
  const answerTimers = useRef(new Map<string, number>());
  const pendingAnswers = useRef(new Map<string, ResponseValue>());
  const inFlight = useRef(new Set<Promise<boolean>>());
  const answerQueue = useRef(new Map<string, Promise<boolean>>());
  const item = exam.items[active];
  const secondsLeft =
    now > 0 ? Math.max(0, Math.floor((new Date(exam.deadlineAt).getTime() - now) / 1000)) : 0;
  const answeredCount = useMemo(
    () => Object.values(responses).filter((response) => response !== null).length,
    [responses],
  );

  useEffect(() => {
    const timer = window.setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (new Date(exam.deadlineAt).getTime() - current <= 0) void submitRef.current(true);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [exam.deadlineAt]);

  async function persistAnswer(itemId: string, value: ResponseValue) {
    setSaving(true);
    setError("");
    const previous = answerQueue.current.get(itemId);
    const request = (async () => {
      await previous?.catch(() => false);
      try {
        const response = await fetch(academyPath("/api/assessment/answer"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ attemptId: exam.attemptId, itemId, response: value }),
        });
        if (!response.ok) {
          const result = await response.json().catch(() => ({}));
          setError(result.error || "บันทึกคำตอบไม่ได้");
          return false;
        }
        return true;
      } catch {
        setError("บันทึกคำตอบไม่ได้ กรุณาตรวจการเชื่อมต่อ");
        return false;
      }
    })();
    answerQueue.current.set(itemId, request);
    const success = await request;
    if (answerQueue.current.get(itemId) === request) answerQueue.current.delete(itemId);
    if (pendingAnswers.current.get(itemId) === value) pendingAnswers.current.delete(itemId);
    if (pendingAnswers.current.size === 0 && inFlight.current.size <= 1) setSaving(false);
    return success;
  }

  function saveAnswer(value: ResponseValue) {
    setResponses((current) => ({ ...current, [item.id]: value }));
    const request = persistAnswer(item.id, value);
    inFlight.current.add(request);
    void request.finally(() => {
      inFlight.current.delete(request);
      if (inFlight.current.size === 0 && pendingAnswers.current.size === 0) setSaving(false);
    });
  }

  function queueTextAnswer(value: ResponseValue) {
    setResponses((current) => ({ ...current, [item.id]: value }));
    pendingAnswers.current.set(item.id, value);
    setSaving(true);
    const previous = answerTimers.current.get(item.id);
    if (previous) window.clearTimeout(previous);
    answerTimers.current.set(
      item.id,
      window.setTimeout(() => {
        answerTimers.current.delete(item.id);
        const pending = pendingAnswers.current.get(item.id);
        if (pending !== undefined) {
          const request = persistAnswer(item.id, pending);
          inFlight.current.add(request);
          void request.finally(() => {
            inFlight.current.delete(request);
            if (inFlight.current.size === 0 && pendingAnswers.current.size === 0) setSaving(false);
          });
        }
      }, 350),
    );
  }

  async function toggleFlag() {
    const next = !flags[item.id];
    setFlags((current) => ({ ...current, [item.id]: next }));
    try {
      const response = await fetch(academyPath("/api/assessment/flag"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ attemptId: exam.attemptId, itemId: item.id, flagged: next }),
      });
      if (!response.ok) setError("บันทึกสถานะข้อที่ทำเครื่องหมายไม่ได้");
    } catch {
      setError("เชื่อมต่อระบบบันทึกข้อที่ทำเครื่องหมายไม่ได้");
    }
  }

  async function submit(force = false) {
    if (submitStarted.current) return;
    if (!force && !window.confirm("ส่งแบบวัดและบันทึกคำตอบตอนนี้หรือไม่?")) return;
    submitStarted.current = true;
    setBusy(true);
    setError("");
    try {
      for (const [itemId, timer] of answerTimers.current) {
        window.clearTimeout(timer);
        answerTimers.current.delete(itemId);
        const pending = pendingAnswers.current.get(itemId);
        if (pending !== undefined) {
          const request = persistAnswer(itemId, pending);
          inFlight.current.add(request);
          void request.finally(() => inFlight.current.delete(request));
        }
      }
      const saved = await Promise.all([...inFlight.current]);
      if (!force && saved.includes(false)) {
        submitStarted.current = false;
        setBusy(false);
        return;
      }
      const response = await fetch(academyPath("/api/assessment/submit"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ attemptId: exam.attemptId }),
      });
      if (response.ok) {
        router.push("/assessment/result/" + exam.attemptId);
        return;
      }
      const result = await response.json().catch(() => ({}));
      setError(result.error || "ส่งแบบวัดไม่ได้");
      submitStarted.current = false;
      setBusy(false);
    } catch {
      setError("เชื่อมต่อระบบส่งแบบวัดไม่ได้ กรุณาลองอีกครั้ง");
      submitStarted.current = false;
      setBusy(false);
    }
  }

  useEffect(
    () => () => {
      for (const timer of answerTimers.current.values()) window.clearTimeout(timer);
    },
    [],
  );

  useEffect(() => {
    submitRef.current = submit;
  });

  if (!item) return <p role="alert">ไม่พบข้อคำถามในแบบวัดนี้</p>;

  return (
    <section className="exam-shell">
      <div className="exam-heading">
        <div>
          <p className="eyebrow">{exam.phase === "before" ? "แบบวัดก่อนเรียน" : "แบบวัดหลังเรียน"}</p>
          <h1>แบบวัดความพร้อม {exam.grade}</h1>
          <p>
            {exam.school} · {exam.room}
          </p>
        </div>
        <div className="exam-clock" aria-live="polite">
          <span>เวลาที่เหลือ</span>
          <strong>
            {now === 0
              ? "--:--"
              : `${Math.floor(secondsLeft / 60)
                  .toString()
                  .padStart(2, "0")}:${(secondsLeft % 60).toString().padStart(2, "0")}`}
          </strong>
        </div>
      </div>
      <div
        className="exam-progress"
        role="progressbar"
        aria-label="ความคืบหน้าในการตอบ"
        aria-valuemin={0}
        aria-valuemax={exam.items.length}
        aria-valuenow={answeredCount}
        aria-valuetext={`ตอบแล้ว ${answeredCount} จาก ${exam.items.length} ข้อ`}
      >
        <span style={{ width: `${(answeredCount / exam.items.length) * 100}%` }} />
      </div>
      <div className="exam-layout">
        <div className="exam-question card">
          <div className="exam-meta">
            <span>{subjectName[item.subject] || item.subject}</span>
            <span>
              ข้อ {active + 1} / {exam.items.length}
            </span>
          </div>
          <h2>{item.topic}</h2>
          {item.prompt.passage && <div className="reading-passage">{item.prompt.passage}</div>}
          {item.imageAssetPath && (
            // The URL is a same-origin endpoint that checks the active attempt before proxying the private object.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              className="exam-image"
              src={`/api/assessment/asset?attemptId=${exam.attemptId}&itemId=${item.id}`}
              alt="ภาพประกอบโจทย์"
            />
          )}
          <p className="exam-prompt">{item.prompt.question || "อ่านข้อความแล้วเลือกคำตอบ"}</p>
          {item.type === "true_false" ? (
            <fieldset className="exam-options">
              <legend>เลือกคำตอบ</legend>
              {[
                { value: true, text: "จริง" },
                { value: false, text: "ไม่จริง" },
              ].map((option) => (
                <label className="exam-option" key={String(option.value)}>
                  <input
                    type="radio"
                    name={item.id}
                    checked={
                      (responses[item.id] as { value?: boolean } | null)?.value === option.value
                    }
                    onChange={() => void saveAnswer({ value: option.value })}
                  />
                  {option.text}
                </label>
              ))}
            </fieldset>
          ) : item.type === "fill_blank" ? (
            <label className="exam-fill">
              คำตอบ
              <input
                maxLength={500}
                value={(responses[item.id] as { text?: string } | null)?.text || ""}
                onChange={(event) => queueTextAnswer({ text: event.target.value })}
              />
            </label>
          ) : (
            <fieldset className="exam-options">
              <legend>เลือกคำตอบ</legend>
              {item.options.map((option) => (
                <label className="exam-option" key={option.id}>
                  <input
                    type="radio"
                    name={item.id}
                    checked={
                      (responses[item.id] as { option_id?: string } | null)?.option_id === option.id
                    }
                    onChange={() => void saveAnswer({ option_id: option.id })}
                  />
                  {option.text}
                </label>
              ))}
            </fieldset>
          )}
          {error && (
            <p role="alert" className="form-error">
              {error}
            </p>
          )}
          <div className="exam-nav-actions">
            <button type="button" className="button secondary" onClick={toggleFlag}>
              <Flag size={16} /> {flags[item.id] ? "เลิกทำเครื่องหมาย" : "ทำเครื่องหมายไว้"}
            </button>
            <span aria-live="polite">{saving ? "กำลังบันทึก…" : "บันทึกอัตโนมัติแล้ว"}</span>
          </div>
        </div>
        <aside className="exam-sidebar card" aria-label="เลือกข้อคำถาม">
          <h2>ข้อคำถาม</h2>
          <div className="exam-item-grid">
            {exam.items.map((question, index) => (
              <button
                type="button"
                key={question.id}
                className={`${active === index ? "active" : ""} ${responses[question.id] ? "answered" : ""} ${flags[question.id] ? "flagged" : ""}`}
                onClick={() => setActive(index)}
                aria-label={`ข้อ ${index + 1}${responses[question.id] ? " ตอบแล้ว" : " ยังไม่ตอบ"}${flags[question.id] ? " ทำเครื่องหมาย" : ""}`}
              >
                {index + 1}
              </button>
            ))}
          </div>
          <p className="form-hint">
            ตอบแล้ว {answeredCount} จาก {exam.items.length} ข้อ
          </p>
          <button
            className="button exam-submit"
            disabled={busy || saving}
            onClick={() => void submit()}
          >
            <Send size={16} /> {busy ? "กำลังส่ง" : "ส่งแบบวัด"}
          </button>
          <p className="form-hint">ระบบจะตรวจคำตอบหลังส่งแบบวัดเท่านั้น</p>
        </aside>
      </div>
    </section>
  );
}
