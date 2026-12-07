import {test, expect, chromium} from "@playwright/test";
import {pageUrl, evasions} from "./evasions.js";

// load the robot page and wait for the verdict, returning it with the result of each check
const detect = async page => {
	await page.goto(pageUrl);
	await page.waitForSelector(".bot__result[class*='--']");
	const rows = await page.locator("#table tr").evaluateAll(rows => rows.slice(1).map(row => [row.cells[0].textContent, row.cells[1].textContent]));
	return {
		verdict: await page.locator(".bot__result").textContent(),
		checks: Object.fromEntries(rows)
	};
};

// apply the named evasions to a page
const evade = async (page, names) => {
	for (const name of names) {
		await page.addInitScript(evasions[name]);
	}
};

test.describe("automation markers", () => {

	test("detects PhantomJS globals", async ({page}) => {
		await page.addInitScript(() => window.callPhantom = () => {});
		const result = await detect(page);
		expect(result.checks.phantom).toBe("Fail");
		expect(result.verdict).toBe("a Robot");
	});

	test("detects Selenium globals", async ({page}) => {
		await page.addInitScript(() => window.$cdc_asdjflasutopfhvcZLmcfl_ = {});
		const result = await detect(page);
		expect(result.checks.selenium).toBe("Fail");
		expect(result.verdict).toBe("a Robot");
	});

	test("detects the Playwright binding", async ({page}) => {
		await page.addInitScript(() => window.__playwright__binding__ = () => {});
		const result = await detect(page);
		expect(result.checks.playwright).toBe("Fail");
		expect(result.verdict).toBe("a Robot");
	});
});

// spoofed navigator values
test.describe("spoofed navigator", () => {

	test("hiding webdriver on the navigator is caught by writable", async ({page}) => {
		await evade(page, ["webdriverInstance"]);
		const result = await detect(page);
		expect(result.checks.webdriver).toBe("Pass");
		expect(result.checks.writable).toBe("Fail");
		expect(result.verdict).toBe("a Robot");
	});

	test("hiding webdriver on the prototype is caught by writable", async ({page}) => {
		await evade(page, ["webdriverPrototype"]);
		const result = await detect(page);
		expect(result.checks.webdriver).toBe("Pass");
		expect(result.checks.writable).toBe("Fail");
		expect(result.verdict).toBe("a Robot");
	});

	test("a user agent changed in the page is caught by worker", async ({page}) => {
		await evade(page, ["userAgent"]);
		const result = await detect(page);
		expect(result.checks.worker).toBe("Fail");
		expect(result.verdict).toBe("a Robot");
	});

	test("inflated hardware is caught by worker", async ({page}) => {
		await evade(page, ["hardware"]);
		const result = await detect(page);
		expect(result.checks.worker).toBe("Fail");
		expect(result.verdict).toBe("a Robot");
	});

	test("a changed platform is caught by worker", async ({page}) => {
		await evade(page, ["platform"]);
		const result = await detect(page);
		expect(result.checks.worker).toBe("Fail");
		expect(result.verdict).toBe("a Robot");
	});

	test("a window.chrome shim passes chrome, but not cdp", async ({page}) => {
		await evade(page, ["chrome"]);
		const result = await detect(page);
		expect(result.checks.chrome).toBe("Pass");
		expect(result.checks.cdp).toBe("Fail");
		expect(result.verdict).toBe("a Robot");
	});
});

test.describe("spoofed graphics", () => {

	test("a plain function replacing getParameter is caught by tampering and worker", async ({page}) => {
		await evade(page, ["webglNaive"]);
		const result = await detect(page);
		expect(result.checks.accelerated).toBe("Pass");
		expect(result.checks.tampering).toBe("Fail");
		expect(result.checks.worker).toBe("Fail");
		expect(result.verdict).toBe("a Robot");
	});

	test("a proxy trapping only calls is caught by tampering and worker", async ({page}) => {
		await evade(page, ["webglProxy"]);
		const result = await detect(page);
		expect(result.checks.tampering).toBe("Fail");
		expect(result.checks.worker).toBe("Fail");
		expect(result.verdict).toBe("a Robot");
	});

	test("a function with a masked toString is caught by tampering and worker", async ({page}) => {
		await evade(page, ["webglMasked"]);
		const result = await detect(page);
		expect(result.checks.tampering).toBe("Fail");
		expect(result.checks.worker).toBe("Fail");
		expect(result.verdict).toBe("a Robot");
	});

	test("a fully trapped proxy passes tampering, but not worker", async ({page}) => {
		await evade(page, ["webglFull"]);
		const result = await detect(page);
		expect(result.checks.tampering).toBe("Pass");
		expect(result.checks.accelerated).toBe("Pass");
		expect(result.checks.worker).toBe("Fail");
		expect(result.verdict).toBe("a Robot");
	});

	test("a fully trapped proxy with a faked worker passes both, but not cdp", async ({page}) => {
		await evade(page, ["webglFull", "worker"]);
		const result = await detect(page);
		expect(result.checks.tampering).toBe("Pass");
		expect(result.checks.worker).toBe("Pass");
		expect(result.checks.cdp).toBe("Fail");
		expect(result.verdict).toBe("a Robot");
	});
});

// every evasion combined
test("every evasion combined is still caught by cdp", async () => {
	const browser = await chromium.launch({
		args: ["--disable-blink-features=AutomationControlled", "--ignore-gpu-blocklist", "--use-gl=angle", "--use-angle=d3d11"]
	});
	try {
		const page = await browser.newPage();
		await evade(page, ["chrome", "webglFull", "worker"]);
		const result = await detect(page);
		expect(result.checks.webdriver).toBe("Pass");
		expect(result.checks.writable).toBe("Pass");
		expect(result.checks.chrome).toBe("Pass");
		expect(result.checks.tampering).toBe("Pass");
		expect(result.checks.worker).toBe("Pass");
		expect(result.checks.cdp).toBe("Fail");
		expect(result.verdict).toBe("a Robot");
	} finally {
		await browser.close();
	}
});
