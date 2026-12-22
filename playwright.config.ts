import { defineConfig, devices } from '@playwright/test'

// 기본은 아이폰과 같은 WebKit. WebKit이 없는 컴퓨터에서는 E2E_BROWSER=chromium.
const browserName = process.env.E2E_BROWSER === 'chromium' ? 'chromium' : 'webkit'

export default defineConfig({
  testDir: 'e2e',
  use: { ...devices['iPhone 13'], browserName, baseURL: 'http://localhost:4173/my-budget/' },
  webServer: {
    command: 'npm run preview -- --port 4173 --strictPort',
    url: 'http://localhost:4173/my-budget/',
    reuseExistingServer: false,
  },
})
