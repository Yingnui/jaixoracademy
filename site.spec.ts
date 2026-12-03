import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
test("the public homepage renders its Saraburi offer and all five subjects", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/Jaixora Academy/);
  await expect(page.getByRole("heading", { name: /เด็กทุกคนมีเส้นทาง/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /สอบวัดระดับฟรี/ }).first()).toHaveAttribute(
    "href",
    "/assessment",
  );
  for (const subject of ["คณิตศาสตร์", "วิทยาศาสตร์", "ภาษาอังกฤษ", "ภาษาไทย", "สังคมศึกษา"])
    await expect(page.getByText(subject, { exact: true }).first()).toBeVisible();
  await expect(page.getByText(/ข้อมูลสาธิต/)).toBeVisible();
});
test("a student completes before and after assessments and a tutor sees only the assigned skill report", async ({
  page,
}) => {
  await page.goto("/assessment/login");
  await page.getByLabel("อีเมล").fill("student@example.test");
  await page.getByLabel("รหัสผ่าน").fill("local-e2e-only");
  await page.getByRole("button", { name: "เข้าสู่ระบบ" }).click();
  await expect(page).toHaveURL(/\/assessment$/);
  await page.getByLabel("ระดับชั้นปัจจุบัน").selectOption("ป.6");
  await page.getByLabel("ประเภทห้องที่สนใจ").selectOption({ label: "ห้องเรียนทั่วไป" });
  await page.getByRole("button", { name: "เริ่มแบบวัดก่อนเรียน" }).click();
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
  await page.getByRole("button", { name: /ส่งแบบวัด/ }).click();
  await expect(page.getByRole("heading", { name: "ผลการประเมินพื้นฐาน" })).toBeVisible();
  await expect(page.getByText("ผลนี้ใช้วางแผนการเรียน", { exact: true })).toBeVisible();
  await expect(page.locator("body")).not.toContainText("correctAnswer");

  await page.goto("/teacher/login");
  await page.getByLabel("อีเมล").fill("teacher@example.test");
  await page.getByLabel("รหัสผ่าน").fill("local-e2e-only");
  await page.getByRole("button", { name: "เข้าสู่ระบบ" }).click();
  await expect(page).toHaveURL(/\/teacher\/assessments$/);
  await page.getByRole("link", { name: "เปิดรายงาน" }).last().click();
  await expect(page).toHaveURL(/\/teacher\/assessments\/e4000000-0000-7000-8000-000000000001$/);
  await expect(page.getByRole("heading", { name: "น้องทดสอบ · ป.6", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "ผลแยกตามทักษะ" })).toBeVisible();
  await page.locator("details.teacher-question").first().locator("summary").click();
  await expect(page.getByText("เฉลยสำหรับครูเท่านั้น").first()).toBeVisible();
  await page.getByRole("button", { name: /บันทึกหัวข้อที่จะสอนก่อน/ }).click();
  await expect(page.getByRole("status")).toContainText("บันทึก 3 เรื่องเร่งด่วนแล้ว");
  await page.getByRole("button", { name: "เปิดแบบวัดหลังเรียน" }).click();
  await expect(page.getByRole("status")).toContainText("เปิดแบบวัดหลังเรียนแล้ว");

  await page.goto(
    "/assessment?phase=after&seriesId=e3000000-0000-7000-8000-000000000001&grade=%E0%B8%9B.6&schoolId=d1000000-0000-7000-8000-000000000001&roomChoiceId=d2000000-0000-7000-8000-000000000001",
  );
  await expect(page.getByRole("button", { name: "เริ่มแบบวัดหลังเรียน" })).toBeVisible();
  await page.getByRole("button", { name: "เริ่มแบบวัดหลังเรียน" }).click();
  await expect(page.getByText(/โจทย์ชุดหลังเรียน/)).toBeVisible();
  await page.getByRole("button", { name: "ข้อ 1 ยังไม่ตอบ" }).click();
  await page.getByLabel("4 แท่ง").check();
  await page.getByRole("button", { name: "ข้อ 2 ยังไม่ตอบ" }).click();
  await page.getByRole("radio", { name: "จริง", exact: true }).check();
  await page.getByRole("button", { name: "ข้อ 3 ยังไม่ตอบ" }).click();
  await page.getByLabel("การดูแลสวน").check();
  await page.getByRole("button", { name: "ข้อ 4 ยังไม่ตอบ" }).click();
  await page.getByLabel("ต้องการน้ำ").check();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: /ส่งแบบวัด/ }).click();
  await expect(page.getByRole("heading", { name: "ผลการประเมินพื้นฐาน" })).toBeVisible();

  await page.goto("/teacher/assessments/e4000000-0000-7000-8000-000000000002");
  await page.getByRole("link", { name: /ดูการเปรียบเทียบ/ }).click();
  await expect(page.getByRole("heading", { name: "เปรียบเทียบก่อนและหลังเรียน" })).toBeVisible();
  await expect(page.getByText("ควรเช็กเพิ่ม").first()).toBeVisible();
  await expect(page.locator("body")).toContainText("ไม่ใช้คะแนนทำนายการสอบติด");
});
test("the calculator responds to learning hours and discloses travel needs", async ({ page }) => {
  await page.goto("/pricing");
  await expect(page.getByRole("heading", { name: /ค่าเรียนและแพ็กเกจ/ })).toBeVisible();
  const monthly = page.locator(".quote .sum");
  await expect(monthly).toHaveText(/960/);
  await page.getByLabel("ชั่วโมงกลุ่มต่อเดือน").fill("4");
  await expect(monthly).toHaveText(/480/);
  await page.getByLabel("สถานที่เรียน").selectOption("home");
  await page.getByLabel("ชั่วโมงกลุ่มต่อเดือน").fill("8");
  await expect(page.locator(".quote").getByText(/ยังไม่รวมค่าเดินทาง/)).toBeVisible();
  await expect(page.getByRole("link", { name: /ขอใบเสนอราคา/ })).toBeVisible();
});
test("a parent can complete intake review and sees the closed-database status", async ({
  page,
}) => {
  await page.goto("/register");
  await page.getByLabel(/ชื่อผู้ปกครอง/).fill("ผู้ปกครองตัวอย่าง");
  await page.getByLabel(/เบอร์โทรผู้ปกครอง/).fill("064-000-0000");
  await page.getByLabel(/ชื่อเล่นนักเรียน/).fill("น้องตัวอย่าง");
  await page.getByLabel("ชั้นเรียนปัจจุบัน").selectOption("ป.6");
  await page.getByRole("button", { name: /ถัดไป/ }).click();
  await page.getByRole("button", { name: /ถัดไป/ }).click();
  await expect(page.getByRole("heading", { name: "ตรวจทานและยินยอม" })).toBeVisible();
  await expect(page.getByText("ผู้ปกครองตัวอย่าง")).toBeVisible();
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: /ยืนยันส่งข้อมูล/ }).click();
  await expect(page.locator(".register-card").getByRole("alert")).toContainText(/ยังไม่เปิด/);
});
test("accessibility: mobile intake and desktop pricing meet WCAG AA checks", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/register");
  await expect(page.getByRole("heading", { name: "แจ้งความสนใจเรียน" })).toBeVisible();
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
  await page.goto("/pricing");
  const desktop = new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect((await desktop).violations.map((v) => v.id + ": " + v.help)).toEqual([]);
});
test("private pages are not indexable and the sitemap lists public content", async ({
  page,
  request,
}) => {
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page).toHaveTitle(/เข้าสู่ระบบ/);
  const robots = await request.get("/robots.txt");
  expect(await robots.text()).toContain("Disallow: /admin");
  const sitemap = await request.get("/sitemap.xml");
  expect(await sitemap.text()).toContain("/pricing");
  expect(await sitemap.text()).not.toContain("/register");
});
