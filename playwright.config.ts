import { defineConfig } from '@playwright/test';
export default defineConfig({ testDir: './tests/e2e', outputDir: './test-results/playwright', timeout: 60000, workers: 1, retries: 0, reporter: [['list'], ['html', { open: 'never' }]], use: { trace: 'retain-on-failure', ...(process.env.VIEWGRID_E2E_CHROME ? { launchOptions: { executablePath: process.env.VIEWGRID_E2E_CHROME } } : {}) } });
