"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { line, subjects } from "@/lib/content";
import { academyPath } from "@/lib/paths";
import { money } from "@/lib/tuition";
import {
  tuitionRequest,
  type calculateTuitionV2,
  type ParsedTuitionRequest,
} from "@/lib/tuition-v2";

type SubjectPlan = ParsedTuitionRequest["subjects"][number];
type Activity = SubjectPlan["activities"][number];
type TeacherActivity = Extract<Activity, { type: "teacher" }>;
type Estimate = ReturnType<typeof calculateTuitionV2>;
type ProductOption = {
  code: string;
  label: string;
  kind: string;
  amount: number;
  includesAi: boolean;
};

const stages = [
  "ข้อมูลและเป้าหมาย",
  "คะแนนและระดับ",
  "รูปแบบรายวิชา",
  "เวลาและตาราง",
  "งบและแพ็กเกจ",
  "แผนและค่าใช้จ่าย",
];
const goalOptions = [
  ["foundation", "ปูพื้นฐาน"],
  ["grades", "เพิ่มเกรด"],
  ["m1_entrance", "เตรียมสอบเข้า ม.1"],
  ["special_room", "เตรียมสอบเข้าห้องเรียนพิเศษ"],
  ["gifted", "Gifted"],
  ["ep", "English Program"],
  ["mep", "Mini English Program"],
  ["subject_focus", "พัฒนาวิชาเฉพาะด้าน"],
  ["intensive", "ติวเร่งรัดก่อนสอบ"],
  ["future_skills", "พัฒนาทักษะแห่งอนาคต"],
  ["custom", "เป้าหมายอื่น"],
] as const;
const dayOptions = [
  ["mon", "จ."],
  ["tue", "อ."],
  ["wed", "พ."],
  ["thu", "พฤ."],
  ["fri", "ศ."],
  ["sat", "ส."],
  ["sun", "อา."],
] as const;
const storageKey = "academy-tuition-v2-preferences";
const stagesDefault: Pick<
  ParsedTuitionRequest,
  | "goals"
  | "assessmentMode"
  | "subjects"
  | "studyDays"
  | "weeklyStudyMinutes"
  | "examDate"
  | "examDateType"
  | "preparationMonths"
  | "prepaymentMonths"
  | "detailedPlan"
> = {
  goals: [],
  assessmentMode: "none",
  subjects: [],
  studyDays: [],
  weeklyStudyMinutes: 480,
  examDate: null,
  examDateType: "estimated",
  preparationMonths: null,
  prepaymentMonths: 1,
  detailedPlan: "basic",
};
const teacherDefaults: TeacherActivity = {
  type: "teacher",
  location: "online",
  size: "private",
  sessionMinutes: 60,
  sessionsPerMonth: 4,
};
const baht = (value: number) => money(value / 100) + " บาท";
const hours = (value: number) => money(value / 60) + " ชม.";
const monthlyMinutes = (activity: Activity) => activity.sessionMinutes * activity.sessionsPerMonth;
const newPractice = (type: "independent" | "ai"): Activity => ({
  type,
  sessionMinutes: 30,
  sessionsPerMonth: 4,
  starts: undefined,
  ends: undefined,
});
const desktopSummaryQuery = "(min-width: 961px)";
const subscribeDesktopSummary = (callback: () => void) => {
  const media = window.matchMedia(desktopSummaryQuery);
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
};
const getDesktopSummary = () => window.matchMedia(desktopSummaryQuery).matches;
const getServerDesktopSummary = () => false;

function dateInThai(value: string) {
  return new Intl.DateTimeFormat("th-TH-u-ca-buddhist", {
    dateStyle: "long",
    timeZone: "Asia/Bangkok",
  }).format(new Date(value + "T12:00:00+07:00"));
}

export function TuitionWizard({
  products,
  travelZones,
  aiAvailable,
  initialSubjects = [],
}: {
  products: ProductOption[];
  travelZones: { code: string; label: string; amount: number }[];
  aiAvailable: boolean;
  initialSubjects?: SubjectPlan[];
}) {
  const [step, setStep] = useState(0);
  const [filter, setFilter] = useState("");
  const [plan, setPlan] = useState<ParsedTuitionRequest>({ ...stagesDefault, assessmentMode: initialSubjects.length ? "manual" : "none", subjects: initialSubjects });
  const [estimate, setEstimate] = useState<Estimate | null>(null);
  const [error, setError] = useState("");
  const [draftStatus, setDraftStatus] = useState("");
  const [loading, setLoading] = useState(false);
  const desktopSummary = useSyncExternalStore(
    subscribeDesktopSummary,
    getDesktopSummary,
    getServerDesktopSummary,
  );
  const [mobileSummaryOpen, setMobileSummaryOpen] = useState(false);
  const [bulkLocation, setBulkLocation] = useState<TeacherActivity["location"]>("online");
  const [bulkSize, setBulkSize] = useState<TeacherActivity["size"]>("private");
  const [bulkSessionMinutes, setBulkSessionMinutes] = useState(60);
  const [bulkSessionsPerMonth, setBulkSessionsPerMonth] = useState(4);

  useEffect(() => {
    if (step < 4 || !plan.subjects.length) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError("");
      try {
        // School names remain in this browser; only minimal planning and calculation inputs are sent.
        const calculation: Record<string, unknown> = { ...plan };
        delete calculation.currentSchool;
        delete calculation.targetSchool;
        delete calculation.goals;
        delete calculation.customGoal;
        calculation.subjects = plan.subjects.map((row) => {
          const safeRow = { ...row };
          delete safeRow.goal;
          return safeRow;
        });
        const response = await fetch(academyPath("/api/tuition/estimate"), {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(calculation),
          signal: controller.signal,
        });
        const result = await response.json();
        if (controller.signal.aborted) return;
        if (!response.ok) throw new Error(result.error || "คำนวณค่าเรียนไม่ได้");
        setEstimate(result.estimate);
      } catch (cause) {
        if (!controller.signal.aborted) {
          setEstimate(null);
          setError(cause instanceof Error ? cause.message : "คำนวณค่าเรียนไม่ได้");
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 350);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [plan, step]);

  const selectedHours = useMemo(
    () =>
      plan.subjects
        .flatMap((row) => row.activities)
        .reduce((total, activity) => total + monthlyMinutes(activity), 0),
    [plan.subjects],
  );

  function updateSubject(key: SubjectPlan["subject"], update: (row: SubjectPlan) => SubjectPlan) {
    setEstimate(null);
    setPlan((current) => ({
      ...current,
      subjects: current.subjects.map((row) => (row.subject === key ? update(row) : row)),
    }));
  }
  function selectSubjects(keys: readonly SubjectPlan["subject"][]) {
    setEstimate(null);
    setPlan((current) => ({
      ...current,
      subjects: keys.map(
        (key) =>
          current.subjects.find((row) => row.subject === key) ?? {
            subject: key,
            score: null,
            target: null,
            priority: "normal",
            activities: [],
          },
      ),
    }));
  }
  function updateActivity(key: SubjectPlan["subject"], index: number, activity: Activity) {
    updateSubject(key, (current) => ({
      ...current,
      activities: current.activities.map((item, i) => (i === index ? activity : item)),
    }));
  }
  function updatePlan(change: Partial<ParsedTuitionRequest>) {
    setEstimate(null);
    setPlan((current) => ({ ...current, ...change }));
  }
  function applyBulkTeacherConfig() {
    setEstimate(null);
    setPlan((current) => ({
      ...current,
      subjects: current.subjects.map((row) => {
        const teacherActivityExists = row.activities.some((item) => item.type === "teacher");
        const activity = {
          ...teacherDefaults,
          location: bulkLocation,
          size: bulkSize,
          sessionMinutes: bulkSessionMinutes,
          sessionsPerMonth: bulkSessionsPerMonth,
        };
        const activities = teacherActivityExists
          ? row.activities.map((item) =>
              item.type === "teacher"
                ? {
                    ...item,
                    location: bulkLocation,
                    size: bulkSize,
                    sessionMinutes: bulkSessionMinutes,
                    sessionsPerMonth: bulkSessionsPerMonth,
                  }
                : item,
            )
          : [...row.activities, activity];
        return { ...row, activities };
      }),
    }));
  }
  function save() {
    const safeDraft = {
      ...plan,
      currentGrade: undefined,
      currentSchool: undefined,
      targetSchool: undefined,
      targetAcademicYear: undefined,
      targetProgram: undefined,
      goals: [],
      customGoal: undefined,
      assessmentMode: "none",
      examDate: null,
      preparationMonths: null,
      monthlyBudgetSatang: undefined,
      promoCode: undefined,
      travelZone: undefined,
      product: undefined,
      detailedPlan: "basic",
      subjects: plan.subjects.map((row) => {
        const safeRow = { ...row, score: null, target: null };
        delete safeRow.goal;
        return safeRow;
      }),
    };
    try {
      localStorage.setItem(storageKey, JSON.stringify(safeDraft));
      setDraftStatus("บันทึกเฉพาะรูปแบบเรียนไว้ในเบราว์เซอร์นี้แล้ว (ไม่บันทึกโรงเรียนหรือคะแนน)");
    } catch {
      setDraftStatus("บันทึกในเบราว์เซอร์นี้ไม่ได้");
    }
  }
  function resume() {
    try {
      const restored = tuitionRequest.safeParse(
        JSON.parse(localStorage.getItem(storageKey) ?? "null"),
      );
      if (!restored.success) throw new Error();
      setEstimate(null);
      setPlan(restored.data);
      setStep(2);
      setDraftStatus("เปิดร่างรูปแบบเรียนแล้ว กรุณากรอกข้อมูลส่วนตัวและคะแนนอีกครั้งถ้าต้องการ");
    } catch {
      setDraftStatus("ไม่พบร่างที่เปิดได้");
    }
  }
  function toggleGoal(value: string, checked: boolean) {
    const values = plan.goals ?? [];
    updatePlan({ goals: checked ? [...values, value] : values.filter((item) => item !== value) });
  }
  function next() {
    const checked = tuitionRequest.safeParse(plan);
    if (!checked.success) {
      setError(checked.error.issues[0]?.message || "กรุณาตรวจข้อมูลอีกครั้ง");
      return;
    }
    if (step === 0 && !plan.subjects.length) {
      setError("เลือกอย่างน้อยหนึ่งวิชาก่อนดำเนินการต่อ");
      return;
    }
    if (
      plan.examDate &&
      plan.examDate <= new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" })
    ) {
      setError("วันที่สอบต้องเป็นวันในอนาคต หรือเว้นว่างถ้ายังไม่ทราบวันสอบ");
      return;
    }
    setError("");
    setStep((value) => Math.min(5, value + 1));
  }

  return (
    <div className="tuition-wizard">
      <section className="register-card tuition-form">
        <div className="tuition-step-head">
          <p>
            ขั้นตอน {step + 1} จาก {stages.length}
          </p>
          <progress aria-label="ความคืบหน้าการวางแผน" max={stages.length} value={step + 1} />
          <h2>{stages[step]}</h2>
        </div>

        {step === 0 && (
          <>
            <p className="tuition-note">
              ข้อมูลโรงเรียนและเป้าหมายเก็บไว้ในหน้าปัจจุบันของเบราว์เซอร์เพื่อช่วยวางแผนเท่านั้น
              จะไม่ส่งไปกับคำขอคำนวณราคา
            </p>
            <div className="fields">
              <label>
                ระดับชั้นปัจจุบัน
                <select
                  value={plan.currentGrade ?? ""}
                  onChange={(event) =>
                    updatePlan({
                      currentGrade: (event.currentTarget.value ||
                        undefined) as ParsedTuitionRequest["currentGrade"],
                    })
                  }
                >
                  <option value="">เลือกชั้นเรียน</option>
                  <option value="p5">ป.5</option>
                  <option value="p6">ป.6</option>
                  <option value="other">ชั้นอื่น</option>
                </select>
              </label>
              <label>
                โรงเรียนปัจจุบัน (ไม่บังคับ)
                <input
                  maxLength={120}
                  value={plan.currentSchool ?? ""}
                  onChange={(event) =>
                    updatePlan({ currentSchool: event.currentTarget.value || undefined })
                  }
                />
              </label>
              <label>
                โรงเรียนเป้าหมาย (ไม่บังคับ)
                <input
                  maxLength={120}
                  placeholder="เช่น สระบุรีวิทยาคม"
                  value={plan.targetSchool ?? ""}
                  onChange={(event) =>
                    updatePlan({ targetSchool: event.currentTarget.value || undefined })
                  }
                />
              </label>
              <label>
                ปีการศึกษาเป้าหมาย
                <select
                  value={plan.targetAcademicYear ?? ""}
                  onChange={(event) =>
                    updatePlan({
                      targetAcademicYear: event.currentTarget.value
                        ? Number(event.currentTarget.value)
                        : undefined,
                    })
                  }
                >
                  <option value="">ยังไม่กำหนด</option>
                  {[2570, 2571, 2572, 2573, 2574, 2575].map((year) => (
                    <option value={year} key={year}>
                      {year}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                ประเภทห้องหรือโปรแกรม (ไม่บังคับ)
                <input
                  maxLength={120}
                  placeholder="เช่น ห้องเรียนทั่วไป, Gifted, EP"
                  value={plan.targetProgram ?? ""}
                  onChange={(event) =>
                    updatePlan({ targetProgram: event.currentTarget.value || undefined })
                  }
                />
              </label>
            </div>
            <fieldset>
              <legend>เป้าหมายการเรียน (เลือกได้หลายข้อ)</legend>
              <div className="option-grid">
                {goalOptions.map(([value, label]) => (
                  <label className="check" key={value}>
                    <input
                      type="checkbox"
                      checked={(plan.goals ?? []).includes(value)}
                      onChange={(event) => toggleGoal(value, event.currentTarget.checked)}
                    />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
            {(plan.goals ?? []).includes("custom") && (
              <label>
                เป้าหมายอื่น
                <input
                  maxLength={120}
                  value={plan.customGoal ?? ""}
                  onChange={(event) =>
                    updatePlan({ customGoal: event.currentTarget.value || undefined })
                  }
                />
              </label>
            )}
            <fieldset>
              <legend>เลือกวิชา (เลือกได้หลายวิชา)</legend>
              <label>
                ค้นหาวิชา
                <input value={filter} onChange={(event) => setFilter(event.currentTarget.value)} />
              </label>
              <div className="actions">
                <button
                  type="button"
                  className="button secondary"
                  onClick={() => selectSubjects(subjects)}
                >
                  เลือกทุกวิชา
                </button>
                <button
                  type="button"
                  className="button secondary"
                  onClick={() => selectSubjects([])}
                >
                  ยกเลิกทั้งหมด
                </button>
              </div>
              <div className="option-grid">
                {subjects
                  .filter((name) => name.includes(filter.trim()))
                  .map((name) => (
                    <label className="check" key={name}>
                      <input
                        type="checkbox"
                        checked={plan.subjects.some((row) => row.subject === name)}
                        onChange={(event) =>
                          selectSubjects(
                            event.currentTarget.checked
                              ? [...plan.subjects.map((row) => row.subject), name]
                              : plan.subjects
                                  .map((row) => row.subject)
                                  .filter((value) => value !== name),
                          )
                        }
                      />
                      {name}
                    </label>
                  ))}
              </div>
            </fieldset>
          </>
        )}

        {step === 1 && (
          <>
            <fieldset>
              <legend>ข้อมูลคะแนน</legend>
              <label className="check">
                <input
                  type="radio"
                  name="assessment-mode"
                  checked={plan.assessmentMode === "none"}
                  onChange={() =>
                    updatePlan({
                      assessmentMode: "none",
                      subjects: plan.subjects.map((row) => ({ ...row, score: null, target: null })),
                    })
                  }
                />{" "}
                ยังไม่มีคะแนน ใช้แผนเบื้องต้น
              </label>
              <label className="check">
                <input
                  type="radio"
                  name="assessment-mode"
                  checked={plan.assessmentMode === "manual"}
                  onChange={() => updatePlan({ assessmentMode: "manual" })}
                />{" "}
                กรอกคะแนนเดิมด้วยตนเอง (ค่าประมาณ)
              </label>
            </fieldset>
            {plan.assessmentMode === "manual" ? (
              plan.subjects.map((row) => (
                <fieldset className="tuition-subject" key={row.subject}>
                  <legend>{row.subject}</legend>
                  <div className="fields">
                    <label>
                      คะแนนปัจจุบัน (0–100)
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step={1}
                        value={row.score ?? ""}
                        onChange={(event) => {
                          const value = event.currentTarget.value;
                          updateSubject(row.subject, (current) => ({
                            ...current,
                            score: value === "" ? null : Number(value),
                          }));
                        }}
                      />
                    </label>
                    <label>
                      คะแนนเป้าหมาย (ไม่บังคับ)
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step={1}
                        value={row.target ?? ""}
                        onChange={(event) => {
                          const value = event.currentTarget.value;
                          updateSubject(row.subject, (current) => ({
                            ...current,
                            target: value === "" ? null : Number(value),
                          }));
                        }}
                      />
                    </label>
                    <label>
                      ความสำคัญ
                      <select
                        value={row.priority}
                        onChange={(event) =>
                          updateSubject(row.subject, (current) => ({
                            ...current,
                            priority: event.currentTarget.value as SubjectPlan["priority"],
                          }))
                        }
                      >
                        <option value="high">เร่งเสริมก่อน</option>
                        <option value="normal">ปกติ</option>
                        <option value="low">เสริมภายหลัง</option>
                      </select>
                    </label>
                  </div>
                  <p className="tuition-note">
                    คะแนนที่กรอกเองเป็นข้อมูลอ้างอิง ยังไม่ใช่ผลสอบวัดระดับของ Academy
                  </p>
                </fieldset>
              ))
            ) : (
              <p>คะแนนที่ยังไม่มีจะแสดงว่า “ควรเช็กเพิ่ม” ไม่ตีความเป็นศูนย์ และไม่ใช้คะแนนทำนายผลสอบเข้า</p>
            )}
          </>
        )}

        {step === 2 && (
          <>
            <p className="tuition-note">
              กำหนดจำนวนครั้งและเวลาต่อรอบเดือนเอง เพื่อคำนวณตามตารางที่เลือกโดยไม่สมมติว่า 1 เดือนมี 4 สัปดาห์
            </p>
            <fieldset className="bulk-config">
              <legend>ตั้งค่าครูให้หลายวิชาในครั้งเดียว (ปรับรายวิชาภายหลังได้)</legend>
              <div className="fields">
                <label>
                  สถานที่
                  <select
                    value={bulkLocation}
                    onChange={(event) =>
                      setBulkLocation(event.currentTarget.value as TeacherActivity["location"])
                    }
                  >
                    <option value="online">ออนไลน์</option>
                    <option value="tutor">บ้านครู</option>
                    <option value="home">บ้านนักเรียน</option>
                  </select>
                </label>
                <label>
                  รูปแบบกลุ่ม
                  <select
                    value={bulkSize}
                    onChange={(event) =>
                      setBulkSize(event.currentTarget.value as TeacherActivity["size"])
                    }
                  >
                    <option value="private">ตัวต่อตัว</option>
                    <option value="small">กลุ่ม 2–3 คน</option>
                    <option value="large">กลุ่ม 4–8 คน</option>
                  </select>
                </label>
                <label>
                  นาทีต่อครั้ง
                  <input
                    type="number"
                    min={15}
                    max={480}
                    step={15}
                    value={bulkSessionMinutes}
                    onChange={(event) => setBulkSessionMinutes(Number(event.currentTarget.value))}
                  />
                </label>
                <label>
                  จำนวนครั้งต่อรอบเดือน
                  <input
                    type="number"
                    min={0}
                    max={60}
                    value={bulkSessionsPerMonth}
                    onChange={(event) => setBulkSessionsPerMonth(Number(event.currentTarget.value))}
                  />
                </label>
              </div>
              <button type="button" className="button secondary" onClick={applyBulkTeacherConfig}>
                ใช้กับทุกวิชาที่เลือก
              </button>
            </fieldset>
            {plan.subjects.map((row) => (
              <fieldset className="tuition-subject" key={row.subject}>
                <legend>{row.subject}</legend>
                <label>
                  เป้าหมายเฉพาะวิชา (ไม่บังคับ)
                  <input
                    maxLength={120}
                    value={row.goal ?? ""}
                    onChange={(event) =>
                      updateSubject(row.subject, (current) => ({
                        ...current,
                        goal: event.currentTarget.value || undefined,
                      }))
                    }
                  />
                </label>
                <div className="tuition-activities">
                  {row.activities.map((activity, index) => (
                    <article className="tuition-activity" key={index}>
                      <div className="tuition-activity-head">
                        <strong>
                          {activity.type === "teacher"
                            ? "เรียนกับครู"
                            : activity.type === "ai"
                              ? "ฝึกด้วย AI"
                              : "ฝึกด้วยตนเอง"}
                        </strong>
                        <button
                          type="button"
                          className="text-link"
                          onClick={() =>
                            updateSubject(row.subject, (current) => ({
                              ...current,
                              activities: current.activities.filter((_, i) => i !== index),
                            }))
                          }
                        >
                          ลบรายการ
                        </button>
                      </div>
                      <div className="fields">
                        <label>
                          นาทีต่อครั้ง
                          <input
                            aria-label={`${row.subject} นาทีต่อครั้ง ${index + 1}`}
                            type="number"
                            min={15}
                            max={480}
                            step={15}
                            value={activity.sessionMinutes}
                            onChange={(event) =>
                              updateActivity(row.subject, index, {
                                ...activity,
                                sessionMinutes: Number(event.currentTarget.value),
                              })
                            }
                          />
                        </label>
                        <label>
                          จำนวนครั้งต่อรอบเดือน
                          <input
                            aria-label={`${row.subject} จำนวนครั้งต่อเดือน ${index + 1}`}
                            type="number"
                            min={0}
                            max={60}
                            step={1}
                            value={activity.sessionsPerMonth}
                            onChange={(event) =>
                              updateActivity(row.subject, index, {
                                ...activity,
                                sessionsPerMonth: Number(event.currentTarget.value),
                              })
                            }
                          />
                        </label>
                        <p>เวลารวม {hours(monthlyMinutes(activity))} ต่อรอบเดือน</p>
                        {activity.type === "teacher" && (
                          <>
                            <label>
                              สถานที่
                              <select
                                aria-label={`${row.subject} สถานที่เรียน ${index + 1}`}
                                value={activity.location}
                                onChange={(event) =>
                                  updateActivity(row.subject, index, {
                                    ...activity,
                                    location: event.currentTarget
                                      .value as TeacherActivity["location"],
                                  })
                                }
                              >
                                <option value="online">ออนไลน์</option>
                                <option value="tutor">บ้านครู</option>
                                <option value="home">บ้านนักเรียน</option>
                              </select>
                            </label>
                            <label>
                              ขนาดกลุ่ม
                              <select
                                aria-label={`${row.subject} ขนาดกลุ่ม ${index + 1}`}
                                value={activity.size}
                                onChange={(event) =>
                                  updateActivity(row.subject, index, {
                                    ...activity,
                                    size: event.currentTarget.value as TeacherActivity["size"],
                                  })
                                }
                              >
                                <option value="private">ตัวต่อตัว</option>
                                <option value="small">กลุ่ม 2–3 คน</option>
                                <option value="large">กลุ่ม 4–8 คน</option>
                              </select>
                            </label>
                            {activity.location === "home" && (
                              <label>
                                เลขครั้งที่ไปบ้าน (ใช้เลขเดียวกันเมื่อติวหลายวิชาในครั้งเดียว)
                                <input
                                  aria-label={`${row.subject} ครั้งเดินทาง ${index + 1}`}
                                  type="number"
                                  min={1}
                                  max={80}
                                  value={activity.visit ?? ""}
                                  onChange={(event) =>
                                    updateActivity(row.subject, index, {
                                      ...activity,
                                      visit: event.currentTarget.value
                                        ? Number(event.currentTarget.value)
                                        : undefined,
                                    })
                                  }
                                />
                              </label>
                            )}
                            <p className="tuition-note">
                              ระบบยังไม่มีรายชื่อครูที่ยืนยันให้เลือก จะแสดงตามอัตราสถาบันและให้เจ้าหน้าที่ช่วยแนะนำครู
                            </p>
                          </>
                        )}
                        {activity.type === "ai" && (
                          <p className="tuition-note">
                            บริการ AI ยังไม่เปิดให้ใช้งาน ยอดส่วนนี้จะแสดงเป็นรอยืนยันและไม่ถูกคิดเงิน
                          </p>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
                <div className="actions">
                  <button
                    type="button"
                    className="button secondary"
                    disabled={row.activities.length >= 24}
                    onClick={() =>
                      updateSubject(row.subject, (current) => ({
                        ...current,
                        activities: [...current.activities, teacherDefaults],
                      }))
                    }
                  >
                    เพิ่มเรียนกับครู
                  </button>
                  <button
                    type="button"
                    className="button secondary"
                    disabled={row.activities.length >= 24}
                    onClick={() =>
                      updateSubject(row.subject, (current) => ({
                        ...current,
                        activities: [...current.activities, newPractice("independent")],
                      }))
                    }
                  >
                    เพิ่มฝึกเอง
                  </button>
                  {aiAvailable && (
                    <button
                      type="button"
                      className="button secondary"
                      disabled={row.activities.length >= 24}
                      onClick={() =>
                        updateSubject(row.subject, (current) => ({
                          ...current,
                          activities: [...current.activities, newPractice("ai")],
                        }))
                      }
                    >
                      เพิ่มฝึกด้วย AI
                    </button>
                  )}
                </div>
              </fieldset>
            ))}
            {!aiAvailable && (
              <p className="tuition-note">บริการ AI Tutor ยังไม่เปิด จึงไม่แสดงเป็นรูปแบบเรียนที่เลือกได้</p>
            )}
          </>
        )}

        {step === 3 && (
          <>
            <div className="fields">
              <label>
                วันสอบจริงหรือวันที่คาดไว้
                <input
                  type="date"
                  value={plan.examDate ?? ""}
                  onChange={(event) =>
                    updatePlan({
                      examDate: event.currentTarget.value || null,
                      examDateType: "estimated",
                    })
                  }
                />
              </label>
              <label>
                ระยะเวลาเตรียมตัว (ถ้ายังไม่ทราบวันสอบ)
                <select
                  value={plan.preparationMonths ?? ""}
                  onChange={(event) =>
                    updatePlan({
                      preparationMonths: event.currentTarget.value
                        ? Number(event.currentTarget.value)
                        : null,
                    })
                  }
                >
                  <option value="">ยังไม่กำหนด</option>
                  {[1, 2, 3, 4, 6, 9, 12, 18, 24, 36].map((months) => (
                    <option value={months} key={months}>
                      {months} เดือน
                    </option>
                  ))}
                </select>
              </label>
              <label>
                เวลาที่มีต่อสัปดาห์ (ชั่วโมง)
                <input
                  type="number"
                  min={0}
                  max={40}
                  step={0.5}
                  value={plan.weeklyStudyMinutes / 60}
                  onChange={(event) =>
                    updatePlan({
                      weeklyStudyMinutes: Math.round(Number(event.currentTarget.value) * 60),
                    })
                  }
                />
              </label>
            </div>
            <fieldset>
              <legend>วันสะดวกเรียน (เลือกได้หลายวัน)</legend>
              <div className="day-options">
                {dayOptions.map(([value, label]) => (
                  <label className="check" key={value}>
                    <input
                      type="checkbox"
                      checked={plan.studyDays.includes(value)}
                      onChange={(event) =>
                        updatePlan({
                          studyDays: event.currentTarget.checked
                            ? [...plan.studyDays, value]
                            : plan.studyDays.filter((day) => day !== value),
                        })
                      }
                    />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
            <p className="tuition-note">
              ระบุวันสอบหรือจำนวนเดือนเพื่อดูเวลาที่เหลือ ระบบนับวันตามปฏิทิน หากยังไม่กำหนดวันสอบจะแสดงว่า
              “ยังไม่กำหนด”
            </p>
          </>
        )}

        {step === 4 && (
          <>
            <div className="fields">
              <label>
                งบรายเดือน (บาท)
                <input
                  type="number"
                  min={0}
                  max={1000000}
                  step={1}
                  value={
                    plan.monthlyBudgetSatang === undefined ? "" : plan.monthlyBudgetSatang / 100
                  }
                  onChange={(event) =>
                    updatePlan({
                      monthlyBudgetSatang:
                        event.currentTarget.value === ""
                          ? undefined
                          : Math.round(Number(event.currentTarget.value) * 100),
                    })
                  }
                />
              </label>
              <label>
                แพ็กเกจที่เผยแพร่
                <select
                  value={plan.product ?? ""}
                  onChange={(event) =>
                    updatePlan({ product: event.currentTarget.value || undefined })
                  }
                >
                  <option value="">คิดตามรายการเรียน</option>
                  {products.map((product) => (
                    <option key={product.code} value={product.code}>
                      {product.label} · {baht(product.amount)}
                      {product.kind === "year" ? "/ปี" : "/เดือน"}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                แผนการเรียน
                <select
                  value={plan.detailedPlan}
                  onChange={(event) =>
                    updatePlan({
                      detailedPlan: event.currentTarget
                        .value as ParsedTuitionRequest["detailedPlan"],
                    })
                  }
                >
                  <option value="basic">คำแนะนำพื้นฐาน (ไม่คิดค่าแผน)</option>
                  <option value="detailed">แผนรายบุคคลฉบับละเอียด</option>
                </select>
              </label>
              <label>
                ชำระค่าเรียนล่วงหน้า
                <select
                  value={plan.prepaymentMonths}
                  onChange={(event) =>
                    updatePlan({
                      prepaymentMonths: Number(
                        event.currentTarget.value,
                      ) as ParsedTuitionRequest["prepaymentMonths"],
                    })
                  }
                >
                  <option value={1}>รายเดือน</option>
                  <option value={3}>3 เดือน</option>
                  <option value={6}>6 เดือน</option>
                  <option value={12}>12 เดือน</option>
                </select>
              </label>
              <label>
                พื้นที่เดินทาง (ถ้ามีอัตราเผยแพร่)
                <select
                  value={plan.travelZone ?? ""}
                  onChange={(event) =>
                    updatePlan({ travelZone: event.currentTarget.value || undefined })
                  }
                >
                  <option value="">ยังไม่ทราบพื้นที่</option>
                  {travelZones.map((zone) => (
                    <option key={zone.code} value={zone.code}>
                      {zone.label} · {baht(zone.amount)}/ครั้ง
                    </option>
                  ))}
                </select>
              </label>
              <label>
                รหัสส่งเสริมการขาย (ถ้ามี)
                <input
                  maxLength={60}
                  autoCapitalize="none"
                  value={plan.promoCode ?? ""}
                  onChange={(event) =>
                    updatePlan({
                      promoCode:
                        event.currentTarget.value.toLowerCase().replace(/[^a-z0-9_]/g, "") ||
                        undefined,
                    })
                  }
                />
              </label>
            </div>
            {!products.length && (
              <p className="tuition-note">
                ยังไม่มีแพ็กเกจที่มีสิทธิ์ใช้งานครบและเผยแพร่ยืนยัน จึงแสดงเฉพาะรายการเรียนตามอัตราที่เผยแพร่
              </p>
            )}
          </>
        )}

        {step === 5 && (
          <div className="tuition-final">
            <h3>แผนการเรียนเบื้องต้น</h3>
            <p>
              ชั้น{" "}
              {plan.currentGrade === "p5"
                ? "ป.5"
                : plan.currentGrade === "p6"
                  ? "ป.6"
                  : plan.currentGrade === "other"
                    ? "ชั้นอื่น"
                    : "ยังไม่ระบุ"}
              {plan.targetSchool ? ` · เป้าหมาย ${plan.targetSchool}` : ""}
              {plan.targetAcademicYear ? ` · ปีการศึกษา ${plan.targetAcademicYear}` : ""}
              {plan.targetProgram ? ` · ${plan.targetProgram}` : ""}
            </p>
            {plan.goals.length > 0 && (
              <p>
                เป้าหมาย:{" "}
                {plan.goals
                  .map((goal) => goalOptions.find(([value]) => value === goal)?.[1] ?? goal)
                  .join(" · ")}
                {plan.customGoal ? ` (${plan.customGoal})` : ""}
              </p>
            )}
            {estimate?.learningPlan && (
              <>
                <p>ลำดับที่จะทบทวนก่อน (อิงข้อมูลที่กรอก ไม่ใช่ผลสอบเข้า):</p>
                <ol>
                  {estimate.learningPlan.firstThreePriorities.map((item) => (
                    <li key={item.subject}>
                      <strong>{item.subject}</strong> · {item.status} · {item.reason}
                    </li>
                  ))}
                </ol>
                <div className="table-scroll">
                  <table>
                    <caption>ตารางเวลาแนะนำต่อสัปดาห์</caption>
                    <thead>
                      <tr>
                        <th>วิชา</th>
                        <th>คะแนนอ้างอิง</th>
                        <th>ข้อเสนอเบื้องต้น</th>
                        <th>นาทีต่อสัปดาห์</th>
                      </tr>
                    </thead>
                    <tbody>
                      {estimate.learningPlan.weeklySchedule.map((item) => (
                        <tr key={item.subject}>
                          <th>{item.subject}</th>
                          <td>{item.score === null ? "ควรเช็กเพิ่ม" : `${item.score}/100`}</td>
                          <td>{item.status}</td>
                          <td>{item.recommendedWeeklyMinutes}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="tuition-note">
                  ระบบจัดสรรเวลาตามระดับความสำคัญและคะแนนอ้างอิงที่กรอก แผนยังไม่ได้รับการตรวจรับรองจากครู
                </p>
              </>
            )}
            {estimate?.timeline.remainingDays !== null &&
            estimate?.timeline.remainingDays !== undefined ? (
              <p>
                เหลือประมาณ {estimate.timeline.remainingDays} วัน · {estimate.timeline.phase} ·
                เป้าหมาย {dateInThai(estimate.timeline.targetDate!)}
              </p>
            ) : (
              <p>ยังไม่กำหนดวันสอบหรือระยะเวลาเตรียมตัว</p>
            )}
            <p>
              เวลาที่เลือกในรายการเรียน {hours(selectedHours)} ต่อรอบเดือน · เรียนด้วยตนเอง{" "}
              {hours(estimate?.independentMinutes ?? 0)} · AI {hours(estimate?.aiMinutes ?? 0)}
            </p>
            <p className="tuition-note">
              ราคานี้เป็นประมาณการตามอัตราที่เผยแพร่ ไม่ใช่การสมัคร ใบแจ้งหนี้ หรือการรับชำระเงิน
              เจ้าหน้าที่ต้องตรวจตาราง ราคาเดินทาง และความพร้อมก่อนออกใบเสนอราคาจริง
            </p>
            <a className="button" href={line}>
              ขอให้เจ้าหน้าที่ตรวจใบเสนอราคาทาง LINE
            </a>
          </div>
        )}

        {error && (
          <p role="alert" className="form-error">
            {error}
          </p>
        )}
        <div className="actions tuition-actions">
          <button
            type="button"
            className="button secondary"
            disabled={step === 0}
            onClick={() => {
              setError("");
              setStep((value) => value - 1);
            }}
          >
            ย้อนกลับ
          </button>
          {step < 5 && (
            <button type="button" className="button" onClick={next}>
              ถัดไป
            </button>
          )}
          <button type="button" className="button secondary" onClick={save}>
            บันทึกร่างในเครื่อง
          </button>
          <button type="button" className="button secondary" onClick={resume}>
            เปิดร่างเดิม
          </button>
        </div>
        {draftStatus && <p role="status">{draftStatus}</p>}
      </section>

      <aside className="tuition-aside">
        <details
          className="register-card tuition-summary"
          open={desktopSummary || mobileSummaryOpen}
          onToggle={(event) => {
            if (!desktopSummary) setMobileSummaryOpen(event.currentTarget.open);
          }}
        >
          <summary>สรุปค่าเรียนโดยประมาณ</summary>
          {loading ? (
            <p role="status">กำลังคำนวณจากราคาและเงื่อนไขที่เผยแพร่</p>
          ) : error ? (
            <p role="alert" className="form-error">
              {error}
            </p>
          ) : estimate ? (
            <>
              {estimate.pending.length > 0 && (
                <div className="pending-box">
                  <strong>รายการรอตรวจยืนยัน</strong>
                  <ul>
                    {estimate.pending.map((message) => (
                      <li key={message}>{message}</li>
                    ))}
                  </ul>
                </div>
              )}
              <p>
                เลือก {estimate.selectedSubjects} วิชา · มีค่าเรียนครูที่คิดเพิ่ม {estimate.eligibleSubjects}{" "}
                วิชา
              </p>
              {plan.targetSchool && (
                <p>
                  โรงเรียนเป้าหมาย: {plan.targetSchool} <small>(เก็บในเบราว์เซอร์นี้)</small>
                </p>
              )}
              <dl className="tuition-totals">
                <div>
                  <dt>ค่าเรียนครูก่อนส่วนลด/ทุน</dt>
                  <dd>{baht(estimate.teacherBeforeCommercialDiscountSatang)}</dd>
                </div>
                {estimate.scholarshipSatang > 0 && (
                  <div>
                    <dt>ทุนที่ครอบคลุมรายการ</dt>
                    <dd>−{baht(estimate.scholarshipSatang)}</dd>
                  </div>
                )}
                {estimate.discountSatang > 0 && (
                  <div>
                    <dt>ส่วนลดที่ผ่านเงื่อนไข</dt>
                    <dd>−{baht(estimate.discountSatang)}</dd>
                  </div>
                )}
                {estimate.monthlyProductSatang > 0 && (
                  <div>
                    <dt>{estimate.productLabel ?? "แพ็กเกจรายเดือน"}</dt>
                    <dd>{baht(estimate.monthlyProductSatang)}</dd>
                  </div>
                )}
                <div>
                  <dt>ค่าเดินทาง {estimate.visits ? `(${estimate.visits} ครั้ง)` : ""}</dt>
                  <dd>{baht(estimate.travelSatang)}</dd>
                </div>
                <div>
                  <dt>แผนละเอียด (ครั้งเดียว)</dt>
                  <dd>
                    {estimate.includesPlan && plan.detailedPlan === "detailed"
                      ? "รวมในแพ็กเกจ"
                      : baht(estimate.oneTimeSatang)}
                  </dd>
                </div>
                <div className="tuition-highlight">
                  <dt>
                    {estimate.annualUpfrontSatang > 0
                      ? "ยอดรายเดือน (ไม่รวมค่าสมาชิกรายปี)"
                      : "ยอดต่อรอบเดือนโดยประมาณ"}
                  </dt>
                  <dd>{baht(estimate.monthlySatang)}</dd>
                </div>
                {estimate.annualUpfrontSatang > 0 && (
                  <div>
                    <dt>สมาชิกรายปีชำระล่วงหน้า</dt>
                    <dd>{baht(estimate.annualUpfrontSatang)}</dd>
                  </div>
                )}
                <div>
                  <dt>ชำระครั้งแรกโดยประมาณ</dt>
                  <dd>{baht(estimate.firstSatang)}</dd>
                </div>
                <div>
                  <dt>ค่าเรียนและแพ็กเกจเฉลี่ยต่อชั่วโมงเรียน</dt>
                  <dd>
                    {estimate.effectiveHourlySatang === null
                      ? "—"
                      : baht(estimate.effectiveHourlySatang)}
                  </dd>
                </div>
                <div>
                  <dt>ชำระล่วงหน้า</dt>
                  <dd>{estimate.prepaymentMonths} รอบเดือน</dd>
                </div>
                {estimate.budgetSatang !== null && (
                  <div>
                    <dt>
                      {estimate.budgetVarianceSatang! >= 0
                        ? "งบคงเหลือเทียบค่าเฉลี่ย"
                        : "เกินงบเทียบค่าเฉลี่ย"}
                    </dt>
                    <dd>{baht(Math.abs(estimate.budgetVarianceSatang!))}</dd>
                  </div>
                )}
              </dl>
              {estimate.annualUpfrontSatang > 0 && (
                <p className="tuition-note">
                  ค่าเฉลี่ยเพื่อเปรียบเทียบรวม {baht(estimate.monthlyEquivalentSatang)}/เดือน;
                  ค่าสมาชิกรายปีชำระจริง {baht(estimate.annualUpfrontSatang)} ไม่คิดในยอดรายเดือนข้างต้น
                </p>
              )}
              {estimate.budgetVarianceSatang !== null && estimate.budgetVarianceSatang < 0 && (
                <p className="form-error">
                  ยอดสูงกว่างบที่ระบุ ลองปรับรูปแบบและจำนวนครั้งด้วยตนเอง ระบบจะไม่ลดชั่วโมงให้อัตโนมัติ
                </p>
              )}
              <details className="tuition-breakdown">
                <summary>ดูรายการรายวิชาและการใช้สิทธิ์</summary>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>วิชา</th>
                        <th>รวมเดิม</th>
                        <th>สิทธิ์ที่ใช้</th>
                        <th>คิดเพิ่ม</th>
                        <th>ยอดสุทธิ</th>
                      </tr>
                    </thead>
                    <tbody>
                      {estimate.subjects.map((row) => (
                        <tr key={row.subject}>
                          <th>{row.subject}</th>
                          <td>{baht(row.originalSatang)}</td>
                          <td>{hours(row.includedMinutes)}</td>
                          <td>{hours(row.billableMinutes)}</td>
                          <td>{row.needsQuote ? "ขอใบเสนอราคา" : baht(row.payableSatang)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {estimate.unusedEntitlements.map((item, index) => (
                  <p key={index}>สิทธิ์ชั่วโมงกลุ่ม {item.unused} นาทีที่ยังไม่ได้ใช้</p>
                ))}
                {estimate.discounts.length > 0 && (
                  <p>
                    ส่วนลดที่เลือก:{" "}
                    {estimate.discounts
                      .map((item) => `${item.code} ${money(item.basisPoints / 100)}%`)
                      .join(" · ")}
                  </p>
                )}
                {estimate.excludedDiscounts.length > 0 && (
                  <details>
                    <summary>เงื่อนไขส่วนลดอื่น</summary>
                    <ul>
                      {estimate.excludedDiscounts.map((item) => (
                        <li key={item.code}>
                          {item.code}: {item.reason}
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </details>
              {estimate.learningPlan.needsAssessment && (
                <p className="tuition-note">บางวิชายังไม่มีคะแนนอ้างอิง ควรเช็กเพิ่มก่อนจัดแผนละเอียด</p>
              )}
              <section
                className="package-recommendations"
                aria-labelledby="bundle-recommendations-heading"
              >
                <h3 id="bundle-recommendations-heading">เปรียบเทียบแพ็กเกจ</h3>
                {estimate.recommendations.length ? (
                  <ul>
                    {estimate.recommendations.map((option) => (
                      <li key={option.tier + String(option.code)}>
                        <strong>
                          {option.tier === "economy"
                            ? "ประหยัด"
                            : option.tier === "balanced"
                              ? "แนะนำ"
                              : "เข้มข้น"}{" "}
                          · {option.label}
                        </strong>
                        <p>
                          {option.explanation} · เฉลี่ย {baht(option.monthlyEquivalentSatang)}/เดือน ·
                          รวมสิทธิ์ครู {hours(option.includedMinutes)}
                        </p>
                        {option.annualUpfrontSatang > 0 && (
                          <p>ค่าสมาชิกรายปีชำระจริง {baht(option.annualUpfrontSatang)}</p>
                        )}
                        {option.differenceSatang > 0 && (
                          <p>
                            ค่าใช้จ่ายเฉลี่ยต่อเดือนต่ำกว่าการคิดตามรายการ {baht(option.differenceSatang)}{" "}
                            สำหรับกิจกรรมที่เลือก
                          </p>
                        )}
                        {!option.withinBudget && <p className="form-error">ตัวเลือกนี้เกินงบที่ระบุ</p>}
                        {option.code && (
                          <button
                            type="button"
                            className="button secondary"
                            disabled={plan.product === option.code}
                            onClick={() => updatePlan({ product: option.code ?? undefined })}
                          >
                            {plan.product === option.code ? "เลือกแพ็กเกจนี้แล้ว" : "ลองคำนวณด้วยแพ็กเกจนี้"}
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p>{estimate.recommendationStatus}</p>
                )}
              </section>
              {estimate.totalProgramSatang === null ? (
                <p className="tuition-note">
                  ยอดรวมตลอดโปรแกรม: รอยืนยัน ({estimate.totalProgramReason})
                </p>
              ) : (
                <p>
                  ยอดประมาณตลอดช่วง {estimate.totalProgramMonths} เดือน:{" "}
                  {baht(estimate.totalProgramSatang)}
                </p>
              )}
            </>
          ) : (
            <p>เลือกวิชาและจัดรูปแบบเรียน จากนั้นไปขั้นงบประมาณเพื่อให้ระบบคำนวณอัตราที่เผยแพร่</p>
          )}
        </details>
      </aside>
    </div>
  );
}
