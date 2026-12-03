"use client";

import { useState } from "react";
import { subjects } from "@/lib/content";

const monthsOptions = [[1, "Express"], [3, "Intensive"], [6, "Accelerator"], [12, "Mastery"]] as const;
const exampleScores = [65, 70, 35, 80, 75];

function distributeTime(scores: number[], target: number, hours: number) {
  const weights = scores.map((score) => 5 + Math.max(0, target - score));
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  const exact = weights.map((weight) => (hours * 4 * weight) / total);
  const units = exact.map(Math.floor);
  const order = exact.map((value, index) => ({ index, remainder: value - units[index] }))
    .sort((a, b) => b.remainder - a.remainder);
  const remaining = hours * 4 - units.reduce((sum, value) => sum + value, 0);
  for (const { index } of order.slice(0, remaining)) units[index]++;
  return units.map((value) => value / 4);
}

export function LearningPlanner() {
  const [scores, setScores] = useState<(number | "")[]>(exampleScores);
  const [months, setMonths] = useState(6);
  const [target, setTarget] = useState(80);
  const [hours, setHours] = useState<number | "">(8);
  const validScores = scores.every((score) => typeof score === "number" && Number.isInteger(score) && score >= 0 && score <= 100);
  const validHours = typeof hours === "number" && Number.isInteger(hours) && hours >= 1 && hours <= 40;
  const plan = validScores && validHours ? distributeTime(scores.map(Number), target, hours) : null;
  const average = validScores ? Math.round(scores.map(Number).reduce((sum, score) => sum + score, 0) / subjects.length) : null;
  const priority = validScores ? Math.min(...scores.map(Number)) : null;
  const prioritySubjects = priority !== null && priority < target
    ? subjects.filter((_, index) => scores[index] === priority).join("、")
    : "ทบทวนทุกวิชา";
  return (
    <div className="program-planner">
      <div className="fields">
        {subjects.map((subject, index) => (
          <label key={subject}>
            {subject} (%)
            <input type="number" min={0} max={100} step={1} inputMode="numeric"
              value={scores[index]} onChange={(e) => {
                const score = e.currentTarget.value;
                setScores((current) => current.map((value, i) => i === index ? score === "" ? "" : Number(score) : value));
              }} />
          </label>
        ))}
        <label>
          ระยะเวลาก่อนสอบ
          <select value={months} onChange={(e) => setMonths(Number(e.currentTarget.value))}>
            {monthsOptions.map(([value]) => <option key={value} value={value}>{value} เดือน</option>)}
          </select>
        </label>
        <label>
          คะแนนเป้าหมาย
          <select value={target} onChange={(e) => setTarget(Number(e.currentTarget.value))}>
            {[70, 80, 90].map((value) => <option key={value} value={value}>{value}%</option>)}
          </select>
        </label>
        <label>
          ชั่วโมงเรียนต่อสัปดาห์
          <input type="number" min={1} max={40} step={1} inputMode="numeric" value={hours}
            onChange={(e) => setHours(e.currentTarget.value === "" ? "" : Number(e.currentTarget.value))} />
        </label>
      </div>
      <div className="program-plan-result" aria-live="polite">
        {plan && typeof hours === "number" ? (
          <>
            <p>คะแนนเฉลี่ย <strong>{average}%</strong> · เวลาเรียนโดยประมาณ <strong>{months * 4 * hours} ชม.</strong></p>
            <h3>สัดส่วนเวลาเรียนต่อสัปดาห์</h3>
            <ul className="program-allocations">
              {plan.map((value, index) => (
                <li key={subjects[index]}>
                  <span>{subjects[index]}</span>
                  <progress aria-label={subjects[index]} value={value} max={hours} />
                  <strong>{value} ชม.</strong>
                </li>
              ))}
            </ul>
            <p>วิชาที่ควรเร่งพัฒนา <strong>{prioritySubjects}</strong></p>
            <p>แนวทางตามเวลาที่เหลือ <strong>{monthsOptions.find(([value]) => value === months)?.[1]}</strong></p>
          </>
        ) : <p>ใส่คะแนนเป็นจำนวนเต็ม 0–100 และชั่วโมงต่อสัปดาห์เป็นจำนวนเต็ม 1–40</p>}
      </div>
    </div>
  );
}
