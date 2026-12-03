import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
test("the public homepage renders its Saraburi offer and all five subjects", async ({ page }) => {
  await page.goto(".");
  await expect(page).toHaveTitle(/Jaixora Academy/);
  await expect(page.getByRole("heading", { name: /เด็กทุกคนมีเส้นทาง/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /สมัครสอบฟรีทาง LINE/ }).first()).toHaveAttribute(
    "href",
    "https://line.me/R/ti/p/@936wdzqy",
  );
  for (const subject of ["คณิตศาสตร์", "วิทยาศาสตร์", "ภาษาอังกฤษ", "ภาษาไทย", "สังคมศึกษา"])
    await expect(page.getByText(subject, { exact: true }).first()).toBeVisible();
  await expect(page.getByText(/ข้อมูลสาธิต/)).toBeVisible();
});
test("a student completes before and after assessments and a tutor sees only the assigned skill report", async ({
  page,
}) => {
  test.setTimeout(240000);
  await page.goto("assessment/login", { waitUntil: "domcontentloaded" });
  await page.getByLabel("อีเมล").fill("student@example.test");
  await page.getByLabel("รหัสผ่าน").fill("local-e2e-only");
  const studentLogin = page.waitForResponse(
    (response) => new URL(response.url()).pathname.endsWith("/api/assessment/login"),
    { timeout: 60000 },
  );
  await page.getByRole("button", { name: "เข้าสู่ระบบ" }).click();
  expect((await studentLogin).status()).toBe(200);
  await expect(page).toHaveURL(/\/academy\/assessment$/, { timeout: 60000 });
  await page.getByLabel("รหัสเข้าสอบ").fill("JX-FREE-AAAAAAAAAA");
  const codeCheck = page.waitForResponse(
    (response) => new URL(response.url()).pathname.endsWith("/api/assessment/redeem"),
    { timeout: 30000 },
  );
  await page.getByRole("button", { name: "ตรวจรหัสและเลือกโรงเรียน" }).click();
  const codeResponse = await codeCheck;
  expect(codeResponse.status()).toBe(200);
  await page.getByLabel("ระดับชั้นปัจจุบัน").selectOption("ป.6");
  await page.getByLabel("ประเภทห้องที่สนใจ").selectOption({ label: "ห้องเรียนทั่วไป" });
  const startResponse = page.waitForResponse(
    (response) => new URL(response.url()).pathname.endsWith("/api/assessment/start"),
    { timeout: 30000 },
  );
  await page.getByRole("button", { name: "เริ่มแบบวัดก่อนเรียน" }).click();
  expect((await startResponse).status()).toBe(201);
  await expect(page).toHaveURL(/\/academy\/assessment\/take\//, { timeout: 30000 });
  await expect(page.getByRole("heading", { name: "แบบวัดความพร้อม ป.6" })).toBeVisible();
  await expect(page.locator("body")).not.toContainText("correctAnswer");
  await expect(page.locator("body")).not.toContainText("เฉลยสำหรับครู");

  await page.getByLabel("4 แท่ง").check();
  await page.getByRole("button", { name: "ข้อ 2 ยังไม่ตอบ" }).click();
  await page.getByRole("radio", { name: "จริง", exact: true }).check();
  await page.getByRole("button", { name: "ข้อ 3 ยังไม่ตอบ" }).click();
  await page.getByLabel("การดูแลสวน").check();
  await page.getByRole("button", { name: "ข้อ 4 ยังไม่ตอบ" }).click();
  await page.getByLabel("ต้องการน้ำ").check();
  page.once("dialog", (dialog) => dialog.accept());
  const submitResponse = page.waitForResponse(
    (response) => new URL(response.url()).pathname.endsWith("/api/assessment/submit"),
    { timeout: 30000 },
  );
  await page.getByRole("button", { name: /ส่งแบบวัด/ }).click();
  expect((await submitResponse).status()).toBe(200);
  await expect(page).toHaveURL(/\/academy\/assessment\/result\//, { timeout: 30000 });
  await expect(page.getByRole("heading", { name: "ผลการประเมินพื้นฐาน" })).toBeVisible();
  await expect(page.getByText("ผลนี้ใช้วางแผนการเรียน", { exact: true })).toBeVisible();
  await expect(page.locator("body")).not.toContainText("correctAnswer");

  await page.goto("teacher/login");
  await page.getByLabel("อีเมล").fill("teacher@example.test");
  await page.getByLabel("รหัสผ่าน").fill("local-e2e-only");
  const teacherLogin = page.waitForResponse(
    (response) => new URL(response.url()).pathname.endsWith("/api/teacher/login"),
    { timeout: 30000 },
  );
  await page.getByRole("button", { name: "เข้าสู่ระบบ" }).click();
  expect((await teacherLogin).status()).toBe(200);
  await expect(page).toHaveURL(/\/academy\/teacher\/assessments$/, { timeout: 30000 });
  await page.getByRole("link", { name: "เปิดรายงาน" }).last().click();
  await expect(page).toHaveURL(
    /\/academy\/teacher\/assessments\/e4000000-0000-7000-8000-000000000001$/,
    { timeout: 30000 },
  );
  await expect(page.getByRole("heading", { name: "น้องทดสอบ · ป.6", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "ผลแยกตามทักษะ" })).toBeVisible();
  await expect(page.getByRole("button", { name: /บันทึกหัวข้อที่จะสอนก่อน/ })).toBeEnabled();
  await page.locator("details.teacher-question").first().locator("summary").click();
  await expect(page.getByText("เฉลยสำหรับครูเท่านั้น").first()).toBeVisible();
  const prioritiesResponse = page.waitForResponse(
    (response) => new URL(response.url()).pathname.endsWith("/api/teacher/priorities"),
    { timeout: 30000 },
  );
  await page.getByRole("button", { name: /บันทึกหัวข้อที่จะสอนก่อน/ }).click();
  expect((await prioritiesResponse).status()).toBe(200);
  await expect(page.locator(".teacher-actions [role=status]")).toContainText(
    "บันทึก 3 เรื่องเร่งด่วนแล้ว",
    { timeout: 30000 },
  );
  const followUpResponse = page.waitForResponse(
    (response) => new URL(response.url()).pathname.endsWith("/api/teacher/follow-up"),
    { timeout: 30000 },
  );
  await page.getByRole("button", { name: "เปิดแบบวัดหลังเรียน" }).click();
  expect((await followUpResponse).status()).toBe(200);
  await expect(page.locator(".teacher-actions [role=status]")).toContainText("เปิดแบบวัดหลังเรียนแล้ว", {
    timeout: 30000,
  });
  const afterPage = await page.context().newPage();
  await afterPage.goto(
    "assessment?phase=after&seriesId=e3000000-0000-7000-8000-000000000001&grade=%E0%B8%9B.6&schoolId=d1000000-0000-7000-8000-000000000001&roomChoiceId=d2000000-0000-7000-8000-000000000001",
  );
  await afterPage.getByLabel("รหัสเข้าสอบ").fill("JX-FREE-BBBBBBBBBB");
  const afterCodeCheck = afterPage.waitForResponse(
    (response) => new URL(response.url()).pathname.endsWith("/api/assessment/redeem"),
    { timeout: 30000 },
  );
  await afterPage.getByRole("button", { name: "ตรวจรหัสและเลือกโรงเรียน" }).click();
  expect((await afterCodeCheck).status()).toBe(200);
  await expect(afterPage.getByRole("button", { name: "เริ่มแบบวัดหลังเรียน" })).toBeVisible();
  const afterStart = afterPage.waitForResponse(
    (response) => new URL(response.url()).pathname.endsWith("/api/assessment/start"),
    { timeout: 30000 },
  );
  await afterPage.getByRole("button", { name: "เริ่มแบบวัดหลังเรียน" }).click();
  expect((await afterStart).status()).toBe(201);
  await expect(afterPage).toHaveURL(/\/academy\/assessment\/take\//, { timeout: 30000 });
  await expect(afterPage.getByText(/โจทย์ชุดหลังเรียน/)).toBeVisible();
  await afterPage.getByRole("button", { name: "ข้อ 1 ยังไม่ตอบ" }).click();
  await afterPage.getByLabel("4 แท่ง").check();
  await afterPage.getByRole("button", { name: "ข้อ 2 ยังไม่ตอบ" }).click();
  await afterPage.getByRole("radio", { name: "จริง", exact: true }).check();
  await afterPage.getByRole("button", { name: "ข้อ 3 ยังไม่ตอบ" }).click();
  await afterPage.getByLabel("การดูแลสวน").check();
  await afterPage.getByRole("button", { name: "ข้อ 4 ยังไม่ตอบ" }).click();
  await afterPage.getByLabel("ต้องการน้ำ").check();
  afterPage.once("dialog", (dialog) => dialog.accept());
  const afterSubmit = afterPage.waitForResponse(
    (response) => new URL(response.url()).pathname.endsWith("/api/assessment/submit"),
    { timeout: 30000 },
  );
  await afterPage.getByRole("button", { name: /ส่งแบบวัด/ }).click();
  expect((await afterSubmit).status()).toBe(200);
  await expect(afterPage).toHaveURL(/\/academy\/assessment\/result\//, { timeout: 30000 });
  await expect(afterPage.getByRole("heading", { name: "ผลการประเมินพื้นฐาน" })).toBeVisible();

  await page.goto("teacher/assessments/e4000000-0000-7000-8000-000000000002");
  await page.getByRole("link", { name: /ดูการเปรียบเทียบ/ }).click();
  await expect(page).toHaveURL(/\/teacher\/assessments\/compare\//, { timeout: 30000 });
  await expect(page.getByRole("heading", { name: "เปรียบเทียบก่อนและหลังเรียน" })).toBeVisible();
  await expect(page.getByText("ควรเช็กเพิ่ม").first()).toBeVisible();
  await expect(page.locator("body")).toContainText("ไม่ใช้คะแนนทำนายการสอบติด");
});
test("the calculator responds to learning hours and discloses travel needs", async ({ page }) => {
  await page.goto("pricing");
  await expect(page.getByRole("heading", { name: /ค่าเรียนและแพ็กเกจ/ })).toBeVisible();
  const monthly = page.locator(".quote .sum");
  await expect(monthly).toHaveText(/960/);
  await page.getByLabel("ชั่วโมงกลุ่มต่อเดือน").fill("4");
  await expect(monthly).toHaveText(/480/);
  await page.getByLabel("สถานที่เรียน").selectOption("home");
  await page.getByLabel("ชั่วโมงกลุ่มต่อเดือน").fill("8");
  await expect(page.locator(".quote").getByText(/ยังไม่รวมค่าเดินทาง/)).toBeVisible();
  await expect(page.getByRole("link", { name: /ปรึกษาค่าเรียนทาง LINE/ })).toHaveAttribute(
    "href",
    "https://line.me/R/ti/p/@936wdzqy",
  );
});
test("the multi-subject planner completes a privacy-minimized estimate on tablet and links to the correct LINE OA", async ({
  page,
}) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 768, height: 1024 });
  const estimateBodies: Record<string, unknown>[] = [];
  page.on("request", (request) => {
    if (request.url().endsWith("/api/tuition/estimate") && request.postData())
      estimateBodies.push(JSON.parse(request.postData() || "{}"));
  });
  await page.goto("pricing/planner");
  await expect(page.getByRole("heading", { name: "วางแผนการเรียนและประเมินค่าเรียน" })).toBeVisible();
  await page.getByLabel("โรงเรียนเป้าหมาย (ไม่บังคับ)").fill("โรงเรียนตัวอย่าง");
  await page.getByRole("checkbox", { name: "เป้าหมายอื่น" }).check();
  await page.getByRole("textbox", { name: "เป้าหมายอื่น" }).fill("ข้อความตัวอย่างส่วนตัว");
  await page.getByLabel("ภาษาอังกฤษ", { exact: true }).check();
  await page.getByLabel("คณิตศาสตร์", { exact: true }).check();
  await page.getByRole("button", { name: "ถัดไป" }).click();
  await expect(page.getByRole("heading", { name: "คะแนนและระดับ" })).toBeVisible();
  await page.getByRole("button", { name: "ถัดไป" }).click();
  await page.getByRole("button", { name: "ใช้กับทุกวิชาที่เลือก" }).click();
  await page.getByRole("button", { name: "ถัดไป" }).click();
  await expect(page.getByRole("heading", { name: "เวลาและตาราง" })).toBeVisible();
  await page.getByRole("button", { name: "ถัดไป" }).click();
  await expect(page.getByRole("heading", { name: "งบและแพ็กเกจ" })).toBeVisible();
  await page.locator(".tuition-summary > summary").click();
  await expect(page.getByText("ยอดต่อรอบเดือนโดยประมาณ")).toBeVisible({ timeout: 45000 });
  await expect(page.locator(".tuition-highlight")).toContainText("2,400");
  await expect(page.locator(".tuition-summary")).toContainText("ควรเช็กเพิ่ม");
  expect(estimateBodies.length).toBeGreaterThan(0);
  expect(estimateBodies[0]).not.toHaveProperty("currentSchool");
  expect(estimateBodies[0]).not.toHaveProperty("targetSchool");
  expect(estimateBodies[0]).not.toHaveProperty("goals");
  expect(estimateBodies[0]).not.toHaveProperty("customGoal");
  expect(
    (estimateBodies[0].subjects as Record<string, unknown>[]).every(
      (subject) => !("goal" in subject),
    ),
  ).toBe(true);
  const overflow = await page
    .locator(".tuition-wizard")
    .evaluate((element) => element.scrollWidth > element.clientWidth);
  expect(overflow).toBe(false);
  await page.getByRole("button", { name: "ถัดไป" }).click();
  await expect(page.getByRole("heading", { name: "แผนการเรียนเบื้องต้น" })).toBeVisible();
  const lineCta = page.getByRole("link", { name: "ขอให้เจ้าหน้าที่ตรวจใบเสนอราคาทาง LINE" });
  await expect(lineCta).toHaveAttribute("href", "https://line.me/R/ti/p/@936wdzqy");
});
test("registration redirects to the official LINE OA instead of showing a web form", async ({
  request,
}) => {
  const response = await request.get("register", { maxRedirects: 0 });
  expect(response.status()).toBe(307);
  expect(response.headers().location).toBe("https://line.me/R/ti/p/@936wdzqy");
});
test("accessibility: mobile public page and desktop pricing meet WCAG AA checks", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(".");
  await expect(page.getByRole("link", { name: /สมัครสอบฟรีทาง LINE/ }).last()).toHaveAttribute(
    "href",
    "https://line.me/R/ti/p/@936wdzqy",
  );
  const mobile = new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(
    (await mobile).violations.map((v) => ({
      id: v.id,
      help: v.help,
      targets: v.nodes.map((n) => n.target),
      details: v.nodes.map((n) => n.any.map((a) => a.message)),
    })),
  ).toEqual([]);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("pricing");
  const desktop = new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect((await desktop).violations.map((v) => v.id + ": " + v.help)).toEqual([]);
});
test("accessibility: planner controls remain usable at tablet and desktop widths", async ({
  page,
}) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto("pricing/planner");
  await expect(page.getByRole("heading", { name: "วางแผนการเรียนและประเมินค่าเรียน" })).toBeVisible();
  const tablet = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(tablet.violations.map((violation) => violation.id + ": " + violation.help)).toEqual([]);
  expect(
    await page
      .locator(".tuition-wizard")
      .evaluate((element) => element.scrollWidth > element.clientWidth),
  ).toBe(false);
  await page.setViewportSize({ width: 1024, height: 768 });
  const desktop = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(desktop.violations.map((violation) => violation.id + ": " + violation.help)).toEqual([]);
  await expect(page.locator(".tuition-summary")).toHaveJSProperty("open", true);
});
test("accessibility: student exam and teacher skill report meet WCAG AA checks", async ({
  page,
}) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("assessment/login");
  await page.getByLabel("อีเมล").fill("student@example.test");
  await page.getByLabel("รหัสผ่าน").fill("local-e2e-only");
  const studentLogin = page.waitForResponse(
    (response) => new URL(response.url()).pathname.endsWith("/api/assessment/login"),
    { timeout: 30000 },
  );
  await page.getByRole("button", { name: "เข้าสู่ระบบ" }).click();
  expect((await studentLogin).status()).toBe(200);
  await expect(page).toHaveURL(/\/academy\/assessment$/, { timeout: 30000 });
  await page.getByLabel("รหัสเข้าสอบ").fill("JX-FREE-CCCCCCCCCC");
  const codeCheck = page.waitForResponse(
    (response) => new URL(response.url()).pathname.endsWith("/api/assessment/redeem"),
    { timeout: 30000 },
  );
  await page.getByRole("button", { name: "ตรวจรหัสและเลือกโรงเรียน" }).click();
  expect((await codeCheck).status()).toBe(200);
  await page.getByLabel("ประเภทห้องที่สนใจ").selectOption({ label: "ห้องเรียนทั่วไป" });
  const startResponse = page.waitForResponse(
    (response) => new URL(response.url()).pathname.endsWith("/api/assessment/start"),
    { timeout: 30000 },
  );
  await page.getByRole("button", { name: "เริ่มแบบวัดก่อนเรียน" }).click();
  expect((await startResponse).status()).toBe(201);
  await expect(page).toHaveURL(/\/academy\/assessment\/take\//, { timeout: 30000 });
  await expect(page.getByRole("heading", { name: /แบบวัดความพร้อม/ })).toBeVisible();
  await expect(page).toHaveTitle(/กำลังทำแบบวัด/);
  const studentView = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(studentView.violations.map((v) => v.id + ": " + v.help)).toEqual([]);

  await page.goto("teacher/login");
  await page.getByLabel("อีเมล").fill("teacher@example.test");
  await page.getByLabel("รหัสผ่าน").fill("local-e2e-only");
  const teacherLogin = page.waitForResponse(
    (response) => new URL(response.url()).pathname.endsWith("/api/teacher/login"),
    { timeout: 30000 },
  );
  await page.getByRole("button", { name: "เข้าสู่ระบบ" }).click();
  expect((await teacherLogin).status()).toBe(200);
  await expect(page).toHaveURL(/\/academy\/teacher\/assessments$/, { timeout: 30000 });
  await page.goto("teacher/assessments/e4000000-0000-7000-8000-000000000001");
  await expect(page.getByRole("heading", { name: /ผลแยกตามทักษะ/ })).toBeVisible();
  const teacherView = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(teacherView.violations.map((v) => v.id + ": " + v.help)).toEqual([]);
});
test("private pages are not indexable and the sitemap lists public content", async ({
  page,
  request,
}) => {
  await page.goto("admin");
  await expect(page).toHaveURL(/\/academy\/login$/);
  await expect(page).toHaveTitle(/เข้าสู่ระบบ/);
  const robots = await request.get("robots.txt");
  expect(await robots.text()).toContain("Disallow: /academy/admin");
  const sitemap = await request.get("sitemap.xml");
  expect(await sitemap.text()).toContain("/academy/pricing");
  expect(await sitemap.text()).not.toContain("/register");
});

test("question factory withholds drafts from visitors", async ({ page }) => {
  await page.goto("admin/question-factory?grade=4&subject=logic");
  await expect(page).toHaveURL(/\/academy\/login$/);
  await expect(page.getByText("เฉลยและเหตุผล")).toHaveCount(0);
});

test("a staff editor filters grade four and sends a draft to review", async ({page,context}) => {
  test.setTimeout(120000);
  await context.addCookies([{name:"academy_session",value:"editor-access-token",url:"http://127.0.0.1:3570"}]);
  await page.goto("admin/question-factory?grade=4&subject=logic");
  await expect(page.getByText("ฉบับร่าง 10 ข้อ")).toBeVisible();
  const item = page.locator("article").first();
  await item.getByText("แก้ไขและส่งฉบับร่างให้ครูตรวจ").click();
  await item.getByLabel("วิธีคิด").fill("คำอธิบายเพื่อทดสอบการส่งฉบับร่าง");
  await item.getByRole("button",{name:"บันทึกฉบับร่าง"}).click();
  await expect(page.getByRole("status")).toHaveText("บันทึกฉบับร่างเข้าคลังครูแล้ว",{timeout:45000});
});
