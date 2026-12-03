import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { redirect } from "next/navigation";
import { staffToken } from "@/lib/server";
import { queueQuestion } from "./actions";
import sources from "@/lib/assessment/sources.json";

export const dynamic = "force-dynamic";
export const metadata = { title: "ตรวจต้นฉบับข้อสอบ", robots: { index: false, follow: false } };
const subjects = {
  math: "คณิตศาสตร์",
  science: "วิทยาศาสตร์",
  english: "ภาษาอังกฤษ",
  thai: "ภาษาไทย",
  social: "สังคมศึกษา",
  logic: "การคิดเชิงตรรกะ",
};
type DraftQuestion = {
  grade: number;
  subject: string;
  skill: string;
  prompt: string;
  options: string[];
  answer: number;
  explanation: string;
};
const draftFiles = ["stem.json", "languages.json", "reasoning.json"] as const;

async function readDraftBank(file: (typeof draftFiles)[number]): Promise<DraftQuestion[]> {
  try {
    const content = await readFile(join(process.cwd(), "private", "assessment", file), "utf8");
    const data: unknown = JSON.parse(content);
    return Array.isArray(data) ? (data as DraftQuestion[]) : [];
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}

export default async function Factory({
  searchParams,
}: {
  searchParams: Promise<{ grade?: string; notice?: string; subject?: string }>;
}) {
  if (!(await staffToken())) redirect("/login");
  const params = await searchParams;
  const grade = ["4", "5", "6"].includes(params.grade ?? "") ? Number(params.grade) : 4;
  const subject = Object.hasOwn(subjects, params.subject ?? "") ? params.subject! : "math";
  const drafts = (await Promise.all(draftFiles.map(readDraftBank))).flat();
  const items = drafts.filter(
    (q) => q.grade === grade && q.subject === subject,
  );
  return (
    <section className="wrap page">
      <h1>ตรวจต้นฉบับข้อสอบ</h1>
      <p>ต้นฉบับสำหรับครูตรวจความถูกต้องและความเหมาะสมกับระดับชั้น</p>
      <details>
        <summary>ทะเบียนแหล่งค้นคว้า O-NET</summary>
        <ul>
          {sources.map((source) => (
            <li key={source.url}>
              <a href={source.url}>{source.name}</a> · {source.publisher} · {source.license}
            </li>
          ))}
        </ul>
      </details>
      {params.notice && (
        <p role="status">
          {params.notice === "saved"
            ? "บันทึกฉบับร่างเข้าคลังครูแล้ว"
            : params.notice === "invalid"
              ? "ตรวจช่องคำถาม เฉลย และตัวเลือกซ้ำ"
              : "บันทึกไม่สำเร็จ กรุณาตรวจการเชื่อมต่อฐานข้อมูล"}
        </p>
      )}
      <form>
        <label>
          ระดับชั้น{" "}
          <select name="grade" defaultValue={grade}>
            {[4, 5, 6].map((g) => (
              <option key={g} value={g}>
                ป.{g}
              </option>
            ))}
          </select>
        </label>
        <label>
          วิชา{" "}
          <select name="subject" defaultValue={subject}>
            {Object.entries(subjects).map(([code, name]) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <button className="button primary">แสดงต้นฉบับ</button>
      </form>
      <p>ฉบับร่าง {items.length} ข้อ</p>
      {items.length === 0 && <p>ยังไม่มีฉบับร่างสำหรับระดับชั้นและวิชาที่เลือก</p>}
      {items.map((q) => (
        <article className="notice-card" key={q.prompt}>
          <p>{q.skill}</p>
          <h2>{q.prompt}</h2>
          <ol>
            {q.options.map((o) => (
              <li key={o}>{o}</li>
            ))}
          </ol>
          <details>
            <summary>เฉลยและเหตุผล</summary>
            <p>{q.options[q.answer]}</p>
            <p>{q.explanation}</p>
          </details>
          <details>
            <summary>แก้ไขและส่งฉบับร่างให้ครูตรวจ</summary>
            <form action={queueQuestion} className="fields">
              <input type="hidden" name="grade" value={q.grade} />
              <input type="hidden" name="subject" value={q.subject} />
              <label>
                คำถาม
                <textarea required name="prompt" defaultValue={q.prompt} />
              </label>
              <label>
                ทักษะ
                <input required name="skill" defaultValue={q.skill} />
              </label>
              {q.options.map((o, i) => (
                <label key={i}>
                  ตัวเลือก {i + 1}
                  <input required name="option" defaultValue={o} />
                </label>
              ))}
              <label>
                เฉลย
                <select name="answer" defaultValue={q.answer}>
                  {q.options.map((_, i) => (
                    <option key={i} value={i}>
                      {i + 1}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                วิธีคิด
                <textarea name="explanation" required defaultValue={q.explanation} />
              </label>
              <label>
                ระดับความยากที่ประเมิน
                <input type="number" min="1" max="5" required defaultValue="3" name="difficulty" />
              </label>
              <button className="button primary">บันทึกฉบับร่าง</button>
            </form>
          </details>
        </article>
      ))}
    </section>
  );
}
