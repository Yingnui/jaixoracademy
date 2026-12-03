import { createServer } from "node:http";

const ids = {
  school: "d1000000-0000-7000-8000-000000000001",
  room: "d2000000-0000-7000-8000-000000000001",
  series: "e3000000-0000-7000-8000-000000000001",
  before: "e4000000-0000-7000-8000-000000000001",
  after: "e4000000-0000-7000-8000-000000000002",
};
const skills = [
  [
    "math",
    "math.test_skill",
    "แบ่งจำนวนเท่า ๆ กัน",
    "มีดินสอ 24 แท่ง แบ่งให้เพื่อน 6 คนเท่า ๆ กัน แต่ละคนได้กี่แท่ง?",
    ["3 แท่ง", "4 แท่ง", "5 แท่ง", "6 แท่ง"],
  ],
  [
    "science",
    "science.test_skill",
    "เปรียบเทียบผลจากการสังเกต",
    "ควรสังเกตต่อเนื่องหลายวันก่อนสรุปหรือไม่?",
    ["จริง", "ไม่จริง"],
  ],
  [
    "thai",
    "thai.test_skill",
    "จับใจความสำคัญจากข้อความ",
    "ฝนดูแลสวนทุกเช้า เมื่อดอกไม้บานมีผึ้งบินมาหาน้ำหวาน ข้อความนี้กล่าวถึงอะไร?",
    ["การดูแลสวน", "การเดินทาง", "ฤดูหนาว", "เครื่องมือ"],
  ],
  [
    "english",
    "english.test_skill",
    "เดาความหมายจากคำรอบข้าง",
    "Mina was thirsty, so she drank water. What does thirsty mean?",
    ["ต้องการน้ำ", "ง่วงนอน", "กำลังวิ่ง", "รู้สึกหนาว"],
  ],
];
const answers = new Map();
const flags = new Map();
const priorities = new Map();
const state = { followUp: false };

function questionItems(phase) {
  const after = phase === "after";
  return {
    attemptId: after ? ids.after : ids.before,
    seriesId: ids.series,
    grade: "ป.6",
    phase,
    status: "in_progress",
    deadlineAt: new Date(Date.now() + 45 * 60 * 1000).toISOString(),
    school: "โรงเรียนสระบุรีวิทยาคม",
    room: "ห้องเรียนทั่วไป",
    items: skills.map(([subject, skillCode, skillLabel, prompt, choices], index) => ({
      id: `${after ? "f" : "e"}${index + 1}000000-0000-7000-8000-000000000001`,
      position: index + 1,
      subject,
      topic: skillLabel,
      skillCode,
      skillLabel,
      type:
        subject === "science"
          ? "true_false"
          : subject === "thai"
            ? "reading_comprehension"
            : "multiple_choice",
      prompt: { question: after ? `${prompt} (โจทย์ชุดหลังเรียน)` : prompt },
      options:
        subject === "science"
          ? [
              { id: "true", text: choices[0] },
              { id: "false", text: choices[1] },
            ]
          : choices.map((text, i) => ({ id: String.fromCharCode(97 + i), text })),
      imageAssetPath: null,
      estimatedSeconds: 60,
      flagged: Boolean(flags.get(`${after ? "after" : "before"}-${index}`)),
      answered: answers.has(`${after ? "after" : "before"}-${index}`),
      response: answers.get(`${after ? "after" : "before"}-${index}`) || null,
    })),
  };
}

function studentResult(phase) {
  const after = phase === "after";
  return {
    attemptId: after ? ids.after : ids.before,
    seriesId: ids.series,
    phase,
    grade: "ป.6",
    school: "โรงเรียนสระบุรีวิทยาคม",
    room: "ห้องเรียนทั่วไป",
    schoolId: ids.school,
    roomChoiceId: ids.room,
    followUpEnabled: state.followUp,
    submittedAt: new Date().toISOString(),
    totalQuestions: 4,
    correctQuestions: 3,
    percent: 75,
    subjects: ["math", "science", "thai", "english"].map((subject) => ({
      subject,
      total: 1,
      correct: subject === "math" ? 1 : 0,
    })),
    notice: "ผลนี้ใช้วางแผนการเรียน ไม่ได้ทำนายโอกาสสอบติด",
  };
}

function teacherReport(phase) {
  const after = phase === "after";
  const attemptId = after ? ids.after : ids.before;
  return {
    attempt: {
      attemptId,
      seriesId: ids.series,
      learnerId: "e5000000-0000-7000-8000-000000000001",
      nickname: "น้องทดสอบ",
      grade: "ป.6",
      phase,
      school: "โรงเรียนสระบุรีวิทยาคม",
      room: "ห้องเรียนทั่วไป",
      status: "submitted",
      totalQuestions: 4,
      correctQuestions: 3,
    },
    skills: skills.map(([subject, skillCode, skillLabel], index) => ({
      subject,
      skillCode,
      skillLabel,
      topic: skillLabel,
      itemCount: 1,
      correctCount: index === 0 ? 1 : 0,
      accuracy: index === 0 ? 100 : 0,
      confidence: "ควรเช็กเพิ่ม",
      recommendedPriority: index + 1,
    })),
    items: skills.map(([subject, skillCode, skillLabel, prompt, choices], index) => ({
      position: index + 1,
      subject,
      topic: skillLabel,
      skillCode,
      type: "multiple_choice",
      prompt: { question: prompt },
      options: choices.map((text, i) => ({ id: String.fromCharCode(97 + i), text })),
      response: answers.get(`${after ? "after" : "before"}-${index}`) || null,
      correctAnswer: { option_id: "b" },
      explanation: "เฉลยสำหรับครูเท่านั้น",
      isCorrect: index === 0,
      flagged: Boolean(flags.get(`${after ? "after" : "before"}-${index}`)),
    })),
    priorities: priorities.get(attemptId) || [],
  };
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url || "/", "http://127.0.0.1:3571");
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString("utf8");
  let body = {};
  try {
    body = raw ? JSON.parse(raw) : {};
  } catch {}
  const bearer = req.headers.authorization?.replace(/^Bearer\s+/i, "") || "";
  const student = bearer === "student-access-token";
  const editor = bearer === "editor-access-token";
  const teacher = bearer === "teacher-access-token";
  const service = bearer === "test-service";
  const send = (status, value, headers = {}) => {
    res.writeHead(status, { "Content-Type": "application/json", ...headers });
    res.end(JSON.stringify(value));
  };

  if (url.pathname === "/health") return send(200, { ok: true });
  if (url.pathname === "/rest/v1/academy_prices") {
    return send(200, [
      { code: "online_large", label: "กลุ่ม 4–8 คน", amount: 120, kind: "hour", waives_plan: false },
      { code: "online_small", label: "กลุ่ม 2–3 คน", amount: 180, kind: "hour", waives_plan: false },
      { code: "online_private", label: "ตัวต่อตัว", amount: 300, kind: "hour", waives_plan: false },
      { code: "tutor_large", label: "กลุ่ม 4–8 คน", amount: 150, kind: "hour", waives_plan: false },
      { code: "tutor_small", label: "กลุ่ม 2–3 คน", amount: 220, kind: "hour", waives_plan: false },
      { code: "tutor_private", label: "ตัวต่อตัว", amount: 350, kind: "hour", waives_plan: false },
      { code: "home_large", label: "กลุ่ม 4–8 คน", amount: 200, kind: "hour", waives_plan: false },
      { code: "home_small", label: "กลุ่ม 2–3 คน", amount: 280, kind: "hour", waives_plan: false },
      { code: "home_private", label: "ตัวต่อตัว", amount: 450, kind: "hour", waives_plan: false },
      { code: "ai_basic", label: "Basic", amount: 199, kind: "month", waives_plan: false },
      {
        code: "ai_personal",
        label: "Personalized",
        amount: 399,
        kind: "month",
        waives_plan: false,
      },
      {
        code: "ai_teacher",
        label: "AI + Teacher Support",
        amount: 699,
        kind: "month",
        waives_plan: true,
      },
      {
        code: "ai_year",
        label: "Annual Personalized",
        amount: 3990,
        kind: "year",
        waives_plan: false,
      },
      { code: "hybrid_starter", label: "Starter", amount: 990, kind: "package", waives_plan: true },
      { code: "hybrid_smart", label: "Smart", amount: 1990, kind: "package", waives_plan: true },
      {
        code: "hybrid_intensive",
        label: "Intensive",
        amount: 3990,
        kind: "package",
        waives_plan: true,
      },
      {
        code: "hybrid_premium",
        label: "Private Premium",
        amount: 6990,
        kind: "package",
        waives_plan: true,
      },
      { code: "plan", label: "แผนรายบุคคลฉบับละเอียด", amount: 490, kind: "once", waives_plan: false },
      {
        code: "diagnostic",
        label: "ประเมินพื้นฐาน 5 วิชา",
        amount: 0,
        kind: "once",
        waives_plan: false,
      },
    ]);
  }
  if (url.pathname === "/auth/v1/token" && req.method === "POST") {
    if (body.password !== "local-e2e-only") return send(400, { msg: "Invalid login credentials" });
    if (body.email === "student@example.test")
      return send(200, { access_token: "student-access-token", expires_in: 3600 });
    if (body.email === "teacher@example.test")
      return send(200, { access_token: "teacher-access-token", expires_in: 3600 });
    return send(400, { msg: "Invalid login credentials" });
  }
  if (!url.pathname.startsWith("/rest/v1/rpc/")) return send(404, { message: "not found" });
  const rpc = url.pathname.slice("/rest/v1/rpc/".length);
  if (rpc === "academy_limit" && service) return send(200, true);
  if (rpc === "academy_tuition_catalog_v2" && service)
    return send(200, {
      prices: [
        {
          code: "online_large",
          label: "กลุ่ม 4–8 คน",
          amount: 120,
          kind: "hour",
          waives_plan: false,
          status: "published",
        },
        {
          code: "online_small",
          label: "กลุ่ม 2–3 คน",
          amount: 180,
          kind: "hour",
          waives_plan: false,
          status: "published",
        },
        {
          code: "online_private",
          label: "ตัวต่อตัว",
          amount: 300,
          kind: "hour",
          waives_plan: false,
          status: "published",
        },
        {
          code: "tutor_large",
          label: "กลุ่ม 4–8 คน",
          amount: 150,
          kind: "hour",
          waives_plan: false,
          status: "published",
        },
        {
          code: "tutor_small",
          label: "กลุ่ม 2–3 คน",
          amount: 220,
          kind: "hour",
          waives_plan: false,
          status: "published",
        },
        {
          code: "tutor_private",
          label: "ตัวต่อตัว",
          amount: 350,
          kind: "hour",
          waives_plan: false,
          status: "published",
        },
        {
          code: "home_large",
          label: "กลุ่ม 4–8 คน",
          amount: 200,
          kind: "hour",
          waives_plan: false,
          status: "published",
        },
        {
          code: "home_small",
          label: "กลุ่ม 2–3 คน",
          amount: 280,
          kind: "hour",
          waives_plan: false,
          status: "published",
        },
        {
          code: "home_private",
          label: "ตัวต่อตัว",
          amount: 450,
          kind: "hour",
          waives_plan: false,
          status: "published",
        },
        {
          code: "ai_personal",
          label: "Personalized",
          amount: 399,
          kind: "month",
          waives_plan: false,
          status: "published",
        },
        {
          code: "ai_year",
          label: "Annual Personalized",
          amount: 3990,
          kind: "year",
          waives_plan: false,
          status: "published",
        },
        {
          code: "plan",
          label: "แผนรายบุคคลฉบับละเอียด",
          amount: 490,
          kind: "once",
          waives_plan: false,
          status: "published",
        },
      ],
      policy: null,
      today: "2026-12-02",
    });
  if (rpc === "academy_is_exam_student") return send(200, student);
  if (rpc === "academy_is_exam_staff") return send(200, teacher);
  if (rpc === "academy_is_staff") return send(200, editor);
  if (rpc === "academy_factory_queue" && editor && body.p_item?.grade === 4) return send(200, ids.school);
  if (rpc === "academy_exam_targets")
    return send(200, {
      schools: [{ id: ids.school, label: "โรงเรียนสระบุรีวิทยาคม" }],
      roomChoices: [
        { id: ids.room, schoolId: ids.school, label: "ห้องเรียนทั่วไป", requiresConfirmation: true },
      ],
    });
  if (rpc === "academy_exam_redeem_access_code" && student)
    return send(200, {
      id: "e6000000-0000-7000-8000-000000000001",
      status: "redeemed",
      expiresAt: new Date(Date.now() + 7 * 86400000).toISOString(),
      attemptId: null,
    });
  if (rpc === "academy_exam_start" && student) {
    const phase = body.p_phase || "before";
    if (phase === "after" && !state.followUp)
      return send(403, { message: "follow_up_not_enabled" });
    return send(200, {
      attemptId: phase === "after" ? ids.after : ids.before,
      seriesId: ids.series,
      phase,
      deadlineAt: new Date(Date.now() + 45 * 60 * 1000).toISOString(),
      questionCount: 4,
    });
  }
  if (rpc === "academy_exam_question_items" && student)
    return send(200, questionItems(body.p_attempt_id === ids.after ? "after" : "before"));
  if (rpc === "academy_exam_save_answer" && student) {
    const phase = body.p_attempt_id === ids.after ? "after" : "before";
    const index = Number(body.p_item_id?.match(/([1-4])0000000/)?.[1]) - 1;
    if (index >= 0) answers.set(`${phase}-${index}`, body.p_response);
    return send(200, true);
  }
  if (rpc === "academy_exam_flag" && student) return send(200, true);
  if (rpc === "academy_exam_submit" && student)
    return send(200, studentResult(body.p_attempt_id === ids.after ? "after" : "before"));
  if (rpc === "academy_exam_student_result" && student)
    return send(200, studentResult(body.p_attempt_id === ids.after ? "after" : "before"));
  if (rpc === "academy_exam_teacher_attempts" && teacher)
    return send(200, [
      {
        attemptId: ids.after,
        seriesId: ids.series,
        learnerId: "e5000000-0000-7000-8000-000000000001",
        nickname: "น้องทดสอบ",
        grade: "ป.6",
        school: "โรงเรียนสระบุรีวิทยาคม",
        room: "ห้องเรียนทั่วไป",
        phase: "after",
        status: "submitted",
        submittedAt: new Date().toISOString(),
        totalQuestions: 4,
        correctQuestions: 3,
      },
      {
        attemptId: ids.before,
        seriesId: ids.series,
        learnerId: "e5000000-0000-7000-8000-000000000001",
        nickname: "น้องทดสอบ",
        grade: "ป.6",
        school: "โรงเรียนสระบุรีวิทยาคม",
        room: "ห้องเรียนทั่วไป",
        phase: "before",
        status: "submitted",
        submittedAt: new Date().toISOString(),
        totalQuestions: 4,
        correctQuestions: 3,
      },
    ]);
  if (rpc === "academy_exam_teacher_report" && teacher)
    return send(200, teacherReport(body.p_attempt_id === ids.after ? "after" : "before"));
  if (rpc === "academy_exam_save_priorities" && teacher) {
    priorities.set(
      body.p_attempt_id,
      body.p_skill_codes.map((skillCode, index) => ({ skillCode, rank: index + 1 })),
    );
    return send(200, true);
  }
  if (rpc === "academy_exam_enable_followup" && teacher) {
    state.followUp = true;
    return send(200, true);
  }
  if (rpc === "academy_exam_compare" && teacher)
    return send(200, {
      seriesId: ids.series,
      beforeAttemptId: ids.before,
      afterAttemptId: ids.after,
      notice: "เปรียบเทียบโจทย์คนละชุด ไม่ทำนายผลสอบเข้า",
      skills: skills.map(([subject, skillCode, skillLabel]) => ({
        subject,
        skillCode,
        skillLabel,
        beforeCount: 1,
        afterCount: 1,
        beforeAccuracy: 0,
        afterAccuracy: 100,
        changePoints: null,
        status: "ควรเช็กเพิ่ม",
      })),
    });
  if ((rpc === "academy_exam_review_queue" || rpc === "academy_exam_review_page") && teacher) return send(200, []);
  if (rpc === "academy_exam_review_sets" && teacher) return send(200, []);
  if (rpc === "academy_exam_review_question" && teacher) return send(200, true);
  if (rpc === "academy_exam_review_set" && teacher) return send(200, true);
  if (rpc.startsWith("academy_exam_") && !teacher && !student)
    return send(401, { message: "unauthorized" });
  return send(403, { message: "forbidden" });
});

server.listen(3571, "127.0.0.1");
