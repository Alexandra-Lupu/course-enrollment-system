// prima data: npx playwright install chromium
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 30000,
  use: {
    baseURL: 'http://localhost:3100',
    channel: process.env.PW_CHANNEL || undefined
  },
  webServer: {
    command: 'npm run build && cd ../backend && node scripts/e2e-server.js',
    url: 'http://localhost:3100/api/health',
    timeout: 120000,
    reuseExistingServer: false
  }
});
