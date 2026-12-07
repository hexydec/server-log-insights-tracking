import {test, expect} from "@playwright/test";
import {pageUrl} from "./evasions.js";

// an automated browser with nothing hidden is a robot
test("Detects Robot", async ({page}) => {
	await page.goto(pageUrl);
	await page.waitForSelector(".bot__result[class*='--']");
	expect(await page.locator(".bot__result").textContent()).toBe("a Robot");
});
