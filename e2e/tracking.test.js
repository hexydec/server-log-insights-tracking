import {test, expect} from "@playwright/test";
import path from "path";

const ORIGIN = "https://site.example.com";

// load a page that runs tracking() with the given arguments, and record the requests it sends
const load = async (page, args) => {
	const sent = [];
	await page.route(ORIGIN + "/**", route => route.fulfill({
		contentType: "text/html",
		body: `<!DOCTYPE html><body><script type="module">
			import tracking from "/src/tracking.js";
			tracking(${args});
		<\/script>`
	}));
	await page.route(ORIGIN + "/src/*", route => route.fulfill({
		path: path.join("src", path.basename(new URL(route.request().url()).pathname))
	}));
	await page.route(ORIGIN + "/**/slid.*", route => {
		const request = route.request(),
			url = new URL(request.url());
		sent.push({
			method: request.method(),
			path: url.pathname,
			params: Object.fromEntries(new URLSearchParams(request.postData() ?? url.search))
		});
		route.fulfill({status: 204});
	});
	await page.goto(ORIGIN + "/");
	return sent;
};

test.describe("tracking", () => {

	test("sends init to slid.json without any arguments", async ({page}) => {
		const sent = await load(page, "");
		await expect.poll(() => sent.length, {timeout: 10000}).toBe(1);
		expect(sent[0].method).toBe("HEAD");
		expect(sent[0].path).toBe("/slid.json");
		expect(sent[0].params).toMatchObject({e: "init", s: "/", f: "1", v: "r"});
		expect(sent[0].params.u).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
	});

	test("posts init to slid.php with post set", async ({page}) => {
		const sent = await load(page, `{post: true}`);
		await expect.poll(() => sent.length, {timeout: 10000}).toBe(1);
		expect(sent[0].method).toBe("POST");
		expect(sent[0].path).toBe("/slid.php");
		expect(sent[0].params.e).toBe("init");
	});

	test("sends to the configured url", async ({page}) => {
		const sent = await load(page, `{url: "/sub/slid.json"}`);
		await expect.poll(() => sent.length, {timeout: 10000}).toBe(1);
		expect(sent[0].path).toBe("/sub/slid.json");
	});

	test("sends navigate when the page is hidden", async ({page}) => {
		const sent = await load(page, "");
		await expect.poll(() => sent.length, {timeout: 10000}).toBe(1);

		// hide the page
		await page.evaluate(() => {
			Object.defineProperty(document, "visibilityState", {value: "hidden", configurable: true});
			document.dispatchEvent(new Event("visibilitychange"));
		});
		await expect.poll(() => sent.find(item => item.params.e === "navigate"), {timeout: 10000}).toMatchObject({
			path: "/slid.json",
			params: {s: "/", u: sent[0].params.u, f: "1"}
		});
	});
});
