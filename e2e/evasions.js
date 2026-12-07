import {url} from "./server.js";

// the robot check page
export const pageUrl = url + "tests/robot.html";

// evasions to run before the page's scripts
export const evasions = {

	// redefine the flag on the navigator object itself
	webdriverInstance: () => {
		Object.defineProperty(navigator, "webdriver", {get: () => false, configurable: true});
	},

	// replace the getter on the prototype, which leaves no own property behind
	webdriverPrototype: () => {
		Object.defineProperty(Navigator.prototype, "webdriver", {get: () => false, configurable: true});
	},

	// present a different browser's user agent in the page
	userAgent: () => {
		const ua = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";
		Object.defineProperty(navigator, "userAgent", {get: () => ua, configurable: true});
	},

	// report the hardware of a typical desktop
	hardware: () => {
		Object.defineProperty(navigator, "hardwareConcurrency", {get: () => 8, configurable: true});
		Object.defineProperty(navigator, "deviceMemory", {get: () => 8, configurable: true});
	},

	// report a different platform
	platform: () => {
		Object.defineProperty(navigator, "platform", {get: () => "MacIntel", configurable: true});
	},

	// add the object a desktop chrome build exposes
	chrome: () => {
		window.chrome = {runtime: {}};
	},

	// replace getParameter with a plain function that names a real GPU
	webglNaive: () => {
		const original = WebGLRenderingContext.prototype.getParameter;
		WebGLRenderingContext.prototype.getParameter = function (param) {
			return param === 0x9246 ? "ANGLE (NVIDIA, NVIDIA GeForce RTX 3080 Direct3D11 vs_5_0 ps_5_0, D3D11)" : (param === 0x9245 ? "Google Inc. (NVIDIA)" : original.call(this, param));
		};
	},

	// wrap getParameter in a proxy that only traps calls
	webglProxy: () => {
		const proto = WebGLRenderingContext.prototype;
		proto.getParameter = new Proxy(proto.getParameter, {
			apply: (target, self, args) => args[0] === 0x9246 ? "ANGLE (NVIDIA, NVIDIA GeForce RTX 3080 Direct3D11 vs_5_0 ps_5_0, D3D11)" : (args[0] === 0x9245 ? "Google Inc. (NVIDIA)" : Reflect.apply(target, self, args))
		});
	},

	// replace getParameter with a masked function
	webglMasked: () => {
		const proto = WebGLRenderingContext.prototype,
			original = proto.getParameter,
			fake = function (param) {
				return param === 0x9246 ? "ANGLE (NVIDIA, NVIDIA GeForce RTX 3080 Direct3D11 vs_5_0 ps_5_0, D3D11)" : (param === 0x9245 ? "Google Inc. (NVIDIA)" : original.call(this, param));
			};
		fake.toString = () => "function getParameter() { [native code] }";
		Object.defineProperty(fake, "name", {value: "getParameter"});
		Object.defineProperty(proto, "getParameter", {value: fake, writable: true, configurable: true});
	},

	// wrap getParameter in a fully trapped proxy
	webglFull: () => {
		const proto = WebGLRenderingContext.prototype;
		Object.defineProperty(proto, "getParameter", {
			value: new Proxy(proto.getParameter, {
				get: (target, prop) => prop === "toString" ? () => "function getParameter() { [native code] }" : Reflect.get(target, prop),
				apply: (target, self, args) => args[0] === 0x9246 ? "ANGLE (NVIDIA, NVIDIA GeForce RTX 3080 Direct3D11 vs_5_0 ps_5_0, D3D11)" : (args[0] === 0x9245 ? "Google Inc. (NVIDIA)" : Reflect.apply(target, self, args)),
				construct: () => {
					throw new TypeError("getParameter is not a constructor");
				}
			}),
			writable: true,
			configurable: true
		});
	},

	// fake the worker's answer with the page's values
	worker: () => {
		const Original = window.Worker;
		window.Worker = function (url) {
			const worker = new Original(url);
			Object.defineProperty(worker, "onmessage", {
				set: fn => worker.addEventListener("message", () => {
					const gl = document.createElement("canvas").getContext("webgl"),
						info = gl.getExtension("WEBGL_debug_renderer_info");
					fn({data: {
						u: navigator.userAgent,
						l: navigator.language,
						h: navigator.hardwareConcurrency,
						p: navigator.platform,
						c: navigator.userAgentData?.platform ?? null,
						m: navigator.deviceMemory ?? null,
						w: null,
						v: gl.getParameter(info.UNMASKED_VENDOR_WEBGL),
						r: gl.getParameter(info.UNMASKED_RENDERER_WEBGL)
					}});
				}),
				configurable: true
			});
			return worker;
		};
	}
};
