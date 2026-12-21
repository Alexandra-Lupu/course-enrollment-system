// Configurare test end-to-end (browser real care folosește aplicația ca un utilizator)
// Necesită o instalare inițială: npx playwright install chromium
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 30000,
  use: {
    baseURL: 'http://localhost:3100',
    // PW_CHANNEL=chrome folosește Google Chrome instalat, în locul Chromium
    channel: process.env.PW_CHANNEL || undefined
  },
  webServer: {
    // compilează interfața și pornește serverul în mod producție cu date de test noi
    command: 'npm run build && cd ../backend && node scripts/e2e-server.js',
    url: 'http://localhost:3100/api/health',
    timeout: 120000,
    reuseExistingServer: false
  }
});
