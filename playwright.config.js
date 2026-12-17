const { defineConfig } = require('@playwright/test');
module.exports = defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  workers: 2,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: { baseURL: 'http://127.0.0.1:4173/designToolKit/' },
  webServer: { command: 'node scripts/serve.js', url: 'http://127.0.0.1:4173/designToolKit/index.html', reuseExistingServer: false },
  projects: [
    { name: 'links', testMatch: 'links.spec.js' },
    { name: 'desktop', testMatch: 'accessibility.spec.js', use: { viewport: { width: 1280, height: 900 } } },
    { name: 'phone', testMatch: 'accessibility.spec.js', use: { viewport: { width: 320, height: 640 } } },
  ],
});
