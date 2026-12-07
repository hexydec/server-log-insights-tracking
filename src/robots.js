import props from "./worker.js";

const ua = navigator.userAgent.toLowerCase(),
	mobile = ua.includes("android") || ua.includes("iphone");

// get the main thread's meta data once
let collected = null;
const local = () => {
	if (collected === null) {
		collected = props();
	}
	return collected;
};

const funcs = {

	// check is not PhantomJS
	phantom: () => !window.callPhantom && !window._phantom && !window.phantom && !window.__nightmare,

	// check not reporting a web driver
	webdriver: () => !navigator.webdriver,

	// check the webdriver getter is native
	writable: () => {
		const desc = Object.getOwnPropertyDescriptor(Navigator.prototype, "webdriver");
		let value = null;
		if (desc !== undefined) {
			value = !Object.prototype.hasOwnProperty.call(navigator, "webdriver")
				&& desc.set === undefined
				&& typeof desc.get === "function"
				&& /\{\s*\[native code\]\s*\}$/.test(desc.get.toString());
		}
		return value;
	},

	// check for selenium globals
	selenium: () => {
		const names = ["__driver_evaluate", "__webdriver_evaluate", "__selenium_evaluate", "__fxdriver_evaluate", "__driver_unwrapped", "__webdriver_unwrapped", "__selenium_unwrapped", "__fxdriver_unwrapped", "_Selenium_IDE_Recorder", "_selenium", "calledSelenium", "$cdc_asdjflasutopfhvcZLmcfl_", "$chrome_asyncScriptInfo", "__$webdriverAsyncExecutor", "webdriver", "__webdriverFunc", "domAutomation", "__lastWatirPrompt", "__webdriver_script_fn", "_WEBDRIVER_ELEM_CACHE"];
		return !names.some(item => item in window) && !document.__webdriver_script_fn;
	},

	// check for playwright globals
	playwright: () => !("__pwInitScripts" in window) && !("__playwright__binding__" in window),

	// check no debugger is attached
	cdp: () => {
		let value = null;
		try {
			const original = Error.prepareStackTrace;
			let accessed = false;
			Error.prepareStackTrace = () => {
				accessed = true;
				return original;
			};
			console.debug(new Error(""));
			Error.prepareStackTrace = original;
			value = !accessed;
		} catch (e) {

		}
		return value;
	},

	// check desktop chromium has window.chrome
	chrome: () => (ua.includes("chrome/") || ua.includes("chromium/") || ua.includes("edg/")) && !mobile ? "chrome" in window : null,

	// check navigator matches a fresh frame
	iframe: () => {
		let value = null;
		if (document.body !== null) {
			const frame = document.createElement("iframe");
			frame.style.display = "none";
			frame.src = "about:blank";
			try {
				document.body.appendChild(frame);
				const win = frame.contentWindow;
				if (win && win.navigator) {
					value = ["webdriver", "userAgent", "platform", "hardwareConcurrency", "language", "languages", "deviceMemory", "vendor", "product", "productSub", "appVersion", "maxTouchPoints"].every(item => String(win.navigator[item]) === String(navigator[item]));
				}
			} catch (e) {

			}
			frame.remove();
		}
		return value;
	},

	// check for tampering
	tampering: () => {
		let value = null;
		if (window.WebGLRenderingContext) {
			const proto = WebGLRenderingContext.prototype,
				target = proto.getParameter;

			// check getParameter looks native
			value = !Object.prototype.hasOwnProperty.call(target, "prototype") && target.toString().replace(/[\n\r\t ]+/g, " ") === "function getParameter() { [native code] }" && Object.getOwnPropertyDescriptor(proto, "getParameter") !== undefined;

			// check getParameter throws like a native method
			if (value) {
				value = [() => target.call({}), () => new target()].every(item => {
					let threw = false;
					try {
						item();
					} catch (e) {
						threw = e instanceof TypeError;
					}
					return threw;
				});
			}
		}
		return value;
	},

	// check that worker meta data matches the main machine
	worker: () => {

		// resolve the result, never reject
		return new Promise(resolve => {
			try {
				// run the collector in a worker
				const code = "self.postMessage((" + props + ")())",
					blob = new Blob([code], {type: "application/javascript"}),
					url = URL.createObjectURL(blob),
					worker = new Worker(url),

					// clean up and resolve
					done = pass => {
						clearTimeout(timer);
						worker.terminate();
						URL.revokeObjectURL(url);
						resolve(pass);
					},

					// give up after 3 seconds
					timer = setTimeout(() => done(null), 3000);

				// compare the worker's meta data against the main thread
				worker.onmessage = e => {
					let obj = local(),
						pass = true;
					for (let key in obj) {
						if (obj[key] !== null && e.data[key] !== null && obj[key] !== e.data[key]) {
							pass = false;
							break;
						}
					}
					done(pass);
				};

				// a blocked worker proves nothing
				worker.onerror = () => done(null);
			} catch (e) {
				resolve(null);
			}
		});
	},

	// check the graphics renderer is not a software renderer
	accelerated: () => {
		const renderer = local().r;
		let value = null;
		if (renderer) {
			const name = renderer.toLowerCase();
			value = !["software", "mesa offscreen", "swiftshader", "llvmpipe", "softpipe", "vmware"].some(item => name.includes(item));
		}
		return value;
	}
};

// checks that need another failure to count
const soft = ["tampering", "accelerated"];

export const tests = funcs;
export const corroborate = soft;

// run every check and work out the verdict
export const run = () => {
	const keys = Object.keys(funcs),
		proms = [];

	// collect the checks, a throw counts as a fail
	keys.forEach(key => {
		try {
			proms.push(funcs[key]());
		} catch (e) {
			proms.push(false);
		}
	});

	// gather the failed checks, null is ignored
	return Promise.all(proms).then(values => {
		const results = {},
			failed = keys.filter((key, i) => values[i] !== null && values[i] !== undefined && !values[i]);
		keys.forEach((key, i) => results[key] = values[i] ?? null);

		// robot if a hard check fails, or more than one soft check
		return {
			results: results,
			failed: failed,
			robot: failed.some(key => !soft.includes(key)) || failed.length > 1
		};
	});
};

export default () => run().then(item => item.robot);
