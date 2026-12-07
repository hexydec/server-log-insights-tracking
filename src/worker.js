export default () => {

	// setup object
	const obj = {
		u: navigator.userAgent, // user agent
		l: navigator.language, // primary language
		h: navigator.hardwareConcurrency, // CPU cores
		p: navigator.platform, // platform
		c: navigator.userAgentData?.platform ?? null, // client hints platform
		m: navigator.deviceMemory ?? null, // device memory
		w: navigator.webdriver ?? null, // webdriver flag
		v: null, // webgl vendor
		r: null // webgl renderer
	};

	// read the graphics driver
	try {
		const canvas = typeof document === "undefined" ? new OffscreenCanvas(1, 1) : document.createElement("canvas"),
			webgl = canvas.getContext("webgl"),
			renderer = webgl.getParameter(webgl.RENDERER);

		// use the plain parameters if unmasked
		if (renderer !== "WebKit WebGL") {
			obj.v = webgl.getParameter(webgl.VENDOR);
			obj.r = renderer;

		// otherwise use the debug extension
		} else {
			const info = webgl.getExtension("WEBGL_debug_renderer_info");
			if (info !== null) {
				obj.v = webgl.getParameter(info.UNMASKED_VENDOR_WEBGL);
				obj.r = webgl.getParameter(info.UNMASKED_RENDERER_WEBGL);
			}
		}

		// release the context
		webgl.getExtension("WEBGL_lose_context")?.loseContext();
	} catch (e) {

	}
	return obj;
};
