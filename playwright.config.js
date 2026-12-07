// @ts-check
import { defineConfig, devices } from '@playwright/test';
import { url } from './e2e/server.js';

// suites that only apply to chromium
const chromiumOnly = ['**/spoof.test.js', '**/stealth.test.js'];

/**
 * @see https://playwright.dev/docs/test-configuration
 */
export default defineConfig({
	testDir: './e2e',
	/* Run tests in files in parallel */
	fullyParallel: true,
	/* Fail the build on CI if you accidentally left test.only in the source code. */
	forbidOnly: !!process.env.CI,
	/* Retry on CI only */
	retries: process.env.CI ? 2 : 0,
	/* Opt out of parallel tests on CI. */
	workers: process.env.CI ? 1 : undefined,
	/* Reporter to use. See https://playwright.dev/docs/test-reporters */
	reporter: 'html',
	/* Shared settings for all the projects below. See https://playwright.dev/docs/api/class-testoptions. */
	use: {
		/* Base URL to use in actions like `await page.goto('/')`. */
		baseURL: url,

		/* Collect trace when retrying the failed test. See https://playwright.dev/docs/trace-viewer */
		trace: 'on-first-retry',
		launchOptions: {
    		args: ['--disable-gpu'] //, '--use-gl=swiftshader', '--disable-blink-features=AutomationControlled'
  		}
	},

  /* Configure projects for major browsers */
	projects: [
		{
			name: 'chromium',
			use: { ...devices['Desktop Chrome'] },
		},

		/* Other browsers skip the chromium only suites */
		{
			name: 'firefox',
			use: { ...devices['Desktop Firefox'] },
			testIgnore: chromiumOnly
		},

		{
			name: 'webkit',
			use: { ...devices['Desktop Safari'] },
			testIgnore: chromiumOnly
		},

		/* Test against mobile viewports. */
		{
			name: 'Mobile Chrome',
			use: { ...devices['Pixel 5'] },
			testIgnore: chromiumOnly
		},
		{
			name: 'Mobile Safari',
			use: { ...devices['iPhone 12'] },
			testIgnore: chromiumOnly
		},

		/* Test against branded browsers. */
		{
			name: 'Microsoft Edge',
			use: { ...devices['Desktop Edge'], channel: 'msedge' },
			testIgnore: chromiumOnly
		},
		{
			name: 'Google Chrome',
			use: { ...devices['Desktop Chrome'], channel: 'chrome' },
			testIgnore: chromiumOnly
		},
	],

	/* Serve the project for the tests, or use the server already running there */
	webServer: {
		command: 'node e2e/server.js',
		url: url + 'tests/robot.html',
		reuseExistingServer: true
	}
});

