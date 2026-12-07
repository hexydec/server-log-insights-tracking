import {defineConfig} from "vite";
import {fileURLToPath} from "url";

export default defineConfig({
	build: {
		lib: {
			entry: fileURLToPath(new URL("src/build.js", import.meta.url)),
			formats: ["es"],
			fileName: () => "server-log-insights-tracking.js"
		},
		outDir: "dist",
		sourcemap: true,
		minify: "terser",
		terserOptions: {
			toplevel: true,
			ecma: 2015,
			mangle: {
				module: true
			}
		}
	}
});
