import { defineConfig } from '@playwright/test'
const baseURL = process.env.TEST_URL || 'http://127.0.0.1:3420'
export default defineConfig({
  testDir: 'e2e',
  workers: 1,
  timeout: 18000,
  use: { baseURL, launchOptions: { executablePath: process.env.CHROMIUM_PATH } },
  webServer: process.env.TEST_URL
    ? undefined
    : { command: 'npm start -- -H 127.0.0.1 -p 3420', url: baseURL },
})
