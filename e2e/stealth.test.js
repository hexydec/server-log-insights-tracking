import {test, expect} from "@playwright/test";
import puppeteer from "puppeteer-extra";
import StealthPlugin from "puppeteer-extra-plugin-stealth";
import {pageUrl, evasions} from "./evasions.js";

// add the stealth plugin
puppeteer.use(StealthPlugin());

// flags requesting a real GPU
const gpu = ["--enable-webgl", "--ignore-gpu-blocklist", "--enable-gpu", "--use-gl=angle", "--use-angle=d3d11"];

// profiles and the checks expected to catch them
const profiles = [
	{
		name: "Default stealth",
		description: "Every evasion the plugin ships with, no customisation",
		caught: ["cdp", "worker"]
	},
	{
		name: "Stealth with GPU flags",
		description: "The plugin's evasions plus flags requesting hardware WebGL",
		args: gpu,
		caught: ["cdp", "worker"]
	},
	{
		name: "Stealth with GPU, WebGL proxy and faked worker",
		description: "Everything above plus a fully trapped WebGL proxy, and a worker answering with the page's own values",
		args: gpu,
		evasions: ["webglFull", "worker"],
		caught: ["cdp"]
	},
	{
		name: "Stealth headed",
		description: "The plugin's evasions in a visible browser window, which reports real hardware",
		headless: false,
		caught: ["cdp", "worker"]
	}
];

for (const profile of profiles) {
	test(`Stealth plugin: ${profile.name}`, async ({page: preview}) => {
		const browser = await puppeteer.launch({
			headless: profile.headless ?? true,
			args: ["--no-sandbox", "--no-first-run", ...(profile.args ?? [])]
		});
		try {
			const page = await browser.newPage();
			await page.setViewport({width: 1366, height: 768});
			for (const name of profile.evasions ?? []) {
				await page.evaluateOnNewDocument(evasions[name]);
			}

			// load the robot page and wait for the verdict
			await page.goto(pageUrl);
			await page.waitForSelector(".bot__result[class*='--']");
			const checks = Object.fromEntries(await page.$$eval("#table tr", rows => rows.slice(1).map(row => [row.cells[0].textContent, row.cells[1].textContent]))),
				verdict = await page.$eval(".bot__result", item => item.textContent);

			// show the results in the Playwright UI
			await preview.setContent(`<h1>${profile.name}</h1><p>${profile.description}</p><p>Verdict: <strong>${verdict}</strong></p><table>${Object.entries(checks).map(([key, value]) => `<tr><td>${key}</td><td>${value}</td></tr>`).join("")}</table>`);

			// check the expected checks failed
			for (const key of profile.caught) {
				expect(checks[key], key).toBe("Fail");
			}
			expect(verdict).toBe("a Robot");
		} finally {
			await browser.close();
		}
	});
}
