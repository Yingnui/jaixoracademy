import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 30000,
  workers: 1,
  fullyParallel: false,
  retries: 0,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:3570/academy/",
    headless: true,
    viewport: { width: 1440, height: 1000 },
    launchOptions: {
      executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
      args: ["--no-sandbox"],
    },
  },
  webServer: [
    {
      command: "node tests/mock-academy-supabase.mjs",
      url: "http://127.0.0.1:3571/health",
      reuseExistingServer: !process.env.CI,
      timeout: 30000,
    },
    {
      command: "npm run dev -- --hostname 127.0.0.1 --port 3570",
      url: "http://127.0.0.1:3570/academy",
      reuseExistingServer: !process.env.CI,
      timeout: 120000,
      env: {
        SITE_URL: "http://127.0.0.1:3570/academy/",
        SUPABASE_URL: "http://127.0.0.1:3571",
        SUPABASE_ANON_KEY: "test-anon",
        SUPABASE_SERVICE_ROLE_KEY: "test-service",
        RATE_LIMIT_SECRET: "0123456789abcdef0123456789abcdef",
        NEXT_PUBLIC_ASSESSMENT_ENABLED: "true",
        TUITION_V2_ENABLED: "true",
        NEXT_TELEMETRY_DISABLED: "1",
      },
    },
  ],
});
