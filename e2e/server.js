import http from "http";
import fs from "fs";
import path from "path";
import {fileURLToPath} from "url";

// where the tests load the project from
const port = 8080,
	base = "/server-log-insights-tracking/";

export const url = "http://127.0.0.1:" + port + base;

// serve the project as static files
if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const root = fileURLToPath(new URL("..", import.meta.url)),
		types = {
			".html": "text/html",
			".js": "text/javascript",
			".json": "application/json",
			".css": "text/css"
		};
	http.createServer((req, res) => {
		const pathname = decodeURIComponent(new URL(req.url, url).pathname),
			file = path.join(root, pathname.slice(base.length));

		// serve files under the base path
		if (pathname.startsWith(base) && file.startsWith(root) && fs.existsSync(file) && fs.statSync(file).isFile()) {
			res.writeHead(200, {"content-type": types[path.extname(file)] ?? "application/octet-stream"});
			res.end(req.method === "HEAD" ? undefined : fs.readFileSync(file));
		} else {
			res.writeHead(404).end();
		}
	}).listen(port, "127.0.0.1");
}
