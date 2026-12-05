import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/browser",
  fullyParallel: false,
  workers: 1,
  timeout: 45_000,
  expect: {
    timeout: 10_000
  },
  reporter: process.env.CI ? [["github"], ["line"]] : "list",
  use: {
    baseURL: "http://127.0.0.1:4173/wells-digital-garden/",
    trace: "retain-on-failure",
    viewport: { width: 1440, height: 960 }
  },
  webServer: {
    command: "npx hexo server --port 4173",
    url: "http://127.0.0.1:4173/wells-digital-garden/",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000
  }
});
