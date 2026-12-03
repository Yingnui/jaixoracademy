"use client";
import { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, LoaderCircle, MessagesSquare } from "lucide-react";
import { budgets, consentText, formats, line, subjects } from "@/lib/content";
import { selection, type Selection, calculate, money, type Price } from "@/lib/tuition";
import { inquiry } from "@/lib/schema";
import { academyPath } from "@/lib/paths";
type IntakeForm = {
  parent: string;
  phone: string;
  line: string;
  nickname: string;
  grade: "ป.5" | "ป.6";
  school: string;
  targetSchool: string;
  year: string;
  program: string;
  weak: string[];
  format: string;
  budget: string;
  consent: boolean;
  website: string;
  requestId: string;
};
function initialQuote(search: string): Selection | null {
  try {
    const value = JSON.parse(search) as unknown;
    const checked = selection.safeParse(value);
    return checked.success ? checked.data : null;
  } catch {
    return null;
  }
}
export function Registration({ rates, enabled }: { rates: Price[]; enabled: boolean }) {
  const router = useRouter(),
    params = useSearchParams();
  const initial = useMemo(() => initialQuote(params.get("q") || ""), [params]);
  const [step, setStep] = useState(0),
    [saving, setSaving] = useState(false),
    [sent, setSent] = useState(""),
    [error, setError] = useState("");
  const [state, setState] = useState<IntakeForm>({
    parent: "",
    phone: "",
    line: "",
    nickname: "",
    grade: "ป.5",
    school: "",
    targetSchool: "โรงเรียนสระบุรีวิทยาคม",
    year: "2570",
    program: "ห้องเรียนทั่วไป",
    weak: [],
    format: "ยังไม่แน่ใจ",
    budget: budgets[0],
    consent: false,
    website: "",
    requestId: "",
  });
  const set = <K extends keyof IntakeForm>(key: K, value: IntakeForm[K]) =>
    setState((old) => ({ ...old, [key]: value }));
  const setWeak = (subject: string, checked: boolean) =>
    set("weak", checked ? [...state.weak, subject] : state.weak.filter((x) => x !== subject));
  const quote = useMemo(() => {
    try {
      return initial ? calculate(initial, rates) : null;
    } catch {
      return null;
    }
  }, [initial, rates]);
  async function submit() {
    setError("");
    const req = {
      ...state,
      requestId: state.requestId || crypto.randomUUID(),
      year: Number(state.year),
      consent: state.consent,
      selection: initial,
    };
    const checked = inquiry.safeParse(req);
    if (!checked.success) {
      setError("กรุณาตรวจสอบชื่อ เบอร์โทร ชั้นเรียน และความยินยอม");
      return;
    }
    if (!enabled) {
      setError("ระบบรับข้อมูลออนไลน์ยังไม่เปิด ติดต่อผ่าน LINE เพื่อขอนัดหมายได้");
      return;
    }
    set("requestId", req.requestId);
    setSaving(true);
    try {
      const result = await fetch(academyPath("/api/inquiry"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(checked.data),
      });
      const body = await result.json();
      if (!result.ok) {
        setError(body.error || "ส่งข้อมูลไม่ได้ กรุณาลองใหม่");
        return;
      }
      setSent(body.reference);
      setStep(3);
    } catch {
      setError("เชื่อมต่อไม่ได้ กรุณาลองอีกครั้ง");
    } finally {
      setSaving(false);
    }
  }
  const back = () => {
    setError("");
    setStep(Math.max(0, step - 1));
  };
  return sent ? (
    <div className="success-panel">
      <span className="success-mark">✓</span>
      <h2>รับข้อมูลแล้ว</h2>
      <p>
        รหัสอ้างอิง <strong>{sent}</strong>
      </p>
      <p>เจ้าหน้าที่จะติดต่อผู้ปกครองตามข้อมูลที่ให้ไว้</p>
      <a className="button" href={line}>
        <MessagesSquare size={17} /> คุยทาง LINE
      </a>
      <button className="text-button" onClick={() => router.push("/")}>
        กลับหน้าหลัก
      </button>
    </div>
  ) : (
    <div className="registration-layout">
      <section className="register-card" aria-labelledby="register-title">
        <p className="caption">สำหรับผู้ปกครอง</p>
        <h2 id="register-title">
          {["ข้อมูลผู้ปกครองและนักเรียน", "เป้าหมายการเรียน", "ตรวจทานและยินยอม"][step]}
        </h2>
        <ol className="steps" aria-label="ขั้นตอนการสมัคร">
          {["ข้อมูล", "เป้าหมาย", "ยืนยัน"].map((x, i) => (
            <li
              key={x}
              aria-current={step === i ? "step" : undefined}
              className={step === i ? "current" : i < step ? "complete" : ""}
            >
              <span>{i < step ? "✓" : i + 1}</span>
              {x}
            </li>
          ))}
        </ol>
        {step === 0 && (
          <div className="fields">
            <label>
              ชื่อผู้ปกครอง <span className="required">*</span>
              <input
                autoComplete="name"
                maxLength={100}
                required
                value={state.parent}
                onChange={(e) => set("parent", e.target.value)}
                placeholder="ชื่อที่ใช้ติดต่อ"
              />
            </label>
            <label>
              เบอร์โทรผู้ปกครอง <span className="required">*</span>
              <input
                type="tel"
                autoComplete="tel"
                required
                inputMode="tel"
                maxLength={14}
                value={state.phone}
                onChange={(e) => set("phone", e.target.value)}
                placeholder="0XX-XXX-XXXX"
              />
            </label>
            <label>
              LINE ผู้ปกครอง
              <input
                maxLength={80}
                value={state.line}
                onChange={(e) => set("line", e.target.value)}
                placeholder="@LINE หรือชื่อที่ค้นหาได้"
              />
            </label>
            <label>
              ชื่อเล่นนักเรียน <span className="required">*</span>
              <input
                maxLength={80}
                required
                value={state.nickname}
                onChange={(e) => set("nickname", e.target.value)}
                placeholder="ไม่ต้องระบุชื่อจริง"
              />
            </label>
            <label>
              ชั้นเรียนปัจจุบัน
              <select
                value={state.grade}
                onChange={(e) => set("grade", e.target.value as IntakeForm["grade"])}
              >
                <option>ป.5</option>
                <option>ป.6</option>
              </select>
            </label>
            <label>
              โรงเรียนปัจจุบัน
              <input
                maxLength={100}
                value={state.school}
                onChange={(e) => set("school", e.target.value)}
                placeholder="ชื่อโรงเรียน (เว้นว่างได้)"
              />
            </label>
          </div>
        )}
        {step === 1 && (
          <div className="fields">
            <label>
              โรงเรียนเป้าหมาย
              <input
                maxLength={100}
                value={state.targetSchool}
                onChange={(e) => set("targetSchool", e.target.value)}
                placeholder="เช่น โรงเรียนสระบุรีวิทยาคม"
              />
            </label>
            <label>
              ปีการศึกษาเป้าหมาย
              <select value={state.year} onChange={(e) => set("year", e.target.value)}>
                {Array.from({ length: 6 }, (_, i) => String(2570 + i)).map((y) => (
                  <option key={y}>{y}</option>
                ))}
              </select>
            </label>
            <label>
              แผนการเรียน
              <input
                maxLength={80}
                value={state.program}
                onChange={(e) => set("program", e.target.value)}
                placeholder="ห้องเรียนหรือแผนที่สนใจ"
              />
            </label>
            <fieldset>
              <legend>วิชาที่อยากเสริม</legend>
              <div className="option-grid">
                {subjects.map((s) => (
                  <label className="check" key={s}>
                    <input
                      type="checkbox"
                      checked={state.weak.includes(s)}
                      onChange={(e) => setWeak(s, e.target.checked)}
                    />
                    {s}
                  </label>
                ))}
              </div>
            </fieldset>
            <label>
              รูปแบบการเรียนที่สนใจ
              <select value={state.format} onChange={(e) => set("format", e.target.value)}>
                <option>ยังไม่แน่ใจ</option>
                {formats.map((f) => (
                  <option key={f}>{f}</option>
                ))}
              </select>
            </label>
            <label>
              งบประมาณต่อเดือน
              <select value={state.budget} onChange={(e) => set("budget", e.target.value)}>
                {budgets.map((b) => (
                  <option key={b}>{b}</option>
                ))}
              </select>
            </label>
          </div>
        )}
        {step === 2 && (
          <div>
            <h3>ข้อมูลที่ส่ง</h3>
            <dl className="review">
              {[
                ["ผู้ปกครอง", state.parent],
                ["เบอร์ติดต่อ", state.phone],
                ["LINE", state.line || "ไม่ได้ระบุ"],
                ["นักเรียน", state.nickname + " · " + state.grade],
                ["โรงเรียนเป้าหมาย", state.targetSchool || "ไม่ได้ระบุ"],
                ["วิชาที่สนใจ", state.weak.join(", ") || "ประเมินทั้ง 5 วิชา"],
                ["รูปแบบ / งบ", state.format + " · " + state.budget],
              ].map(([a, b]) => (
                <div key={a}>
                  <dt>{a}</dt>
                  <dd>{b}</dd>
                </div>
              ))}
            </dl>
            {quote && (
              <p className="estimate">
                ค่าบริการที่เลือกประมาณ {money(quote.monthly)} บาท/เดือน ยังไม่ใช่ใบเสนอราคาที่อนุมัติ
              </p>
            )}
            <label className="consent">
              <input
                type="checkbox"
                checked={state.consent}
                onChange={(e) => set("consent", e.target.checked)}
              />
              <span>
                {consentText} อ่าน{" "}
                <a target="_blank" href="/policies/privacy">
                  นโยบายความเป็นส่วนตัว
                </a>{" "}
                และ{" "}
                <a target="_blank" href="/policies/child">
                  การคุ้มครองข้อมูลเด็ก
                </a>{" "}
                <span className="required">*</span>
              </span>
            </label>
            <label className="honeypot" aria-hidden="true" tabIndex={-1}>
              Website
              <input
                autoComplete="off"
                name="website"
                tabIndex={-1}
                value={state.website}
                onChange={(e) => set("website", e.target.value)}
              />
            </label>
          </div>
        )}
        {error && (
          <p role="alert" className="form-error">
            {error}
          </p>
        )}
        <div className="form-actions">
          {step > 0 && (
            <button className="button secondary" onClick={back}>
              <ArrowLeft size={16} /> ย้อนกลับ
            </button>
          )}
          {step < 2 ? (
            <button
              className="button"
              onClick={() => {
                setError("");
                if (
                  step === 0 &&
                  (!state.parent.trim() || !state.phone || !state.nickname.trim())
                ) {
                  setError("กรุณากรอกชื่อผู้ปกครอง เบอร์โทร และชื่อเล่นนักเรียน");
                  return;
                }
                setStep(step + 1);
              }}
            >
              ถัดไป <ArrowRight size={16} />
            </button>
          ) : (
            <button
              className="button"
              disabled={!state.consent || saving}
              onClick={() => void submit()}
            >
              {saving ? <LoaderCircle className="spinner" size={17} /> : <ArrowRight size={17} />}{" "}
              {saving ? "กำลังส่งข้อมูล" : "ยืนยันส่งข้อมูล"}
            </button>
          )}
        </div>
        {step === 2 && (
          <p className="fineprint">
            ข้อมูลเก็บไว้ไม่เกิน 180 วัน ปิดหน้าต่างเมื่อส่งแล้วไม่ได้ลบคำขอ ติดต่อขอแก้ไขหรือลบข้อมูลได้ทาง LINE
          </p>
        )}
      </section>
      <aside className="privacy-note">
        <h3>แจ้งความสนใจได้ฟรี</h3>
        <p>ไม่ต้องสมัครบัญชีนักเรียน และไม่ต้องระบุชื่อจริงของเด็ก เจ้าหน้าที่ติดต่อกลับผู้ปกครองเพื่อคุยเรื่องการประเมินก่อน</p>
        <p>ข้อสอบและนัดเรียนยังไม่เปิดจากหน้านี้</p>
        <a href={line} className="text-link">
          ติดต่อทาง LINE <ArrowRight size={16} />
        </a>
      </aside>
    </div>
  );
}
