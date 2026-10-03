import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL(".", import.meta.url));
const types = {
  "index.html": "text/html; charset=utf-8",
  "styles.css": "text/css; charset=utf-8",
  "app.js": "text/javascript; charset=utf-8",
  "data.js": "text/javascript; charset=utf-8",
  "research.md": "text/plain; charset=utf-8",
  "README.md": "text/plain; charset=utf-8"
};
export function createArchiveServer() {
  return createServer(async (request, response) => {
    if (!["GET", "HEAD"].includes(request.method)) {
      response.writeHead(405, { Allow: "GET, HEAD" });
      response.end("Method not allowed");
      return;
    }
    let path;
    try { path = decodeURIComponent(new URL(request.url, "http://localhost").pathname); }
    catch { response.writeHead(400); response.end("Invalid request"); return; }
    const name = path === "/" ? "index.html" : path.slice(1);
    if (!Object.hasOwn(types, name)) {
      response.writeHead(404);
      response.end("No room at this address.");
      return;
    }
    try {
      const body = await readFile(root + name);
      response.writeHead(200, {
        "Content-Type": types[name],
        "Content-Length": body.byteLength,
        "Cache-Control": "no-cache",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "strict-origin-when-cross-origin"
      });
      response.end(request.method === "HEAD" ? undefined : body);
    } catch {
      response.writeHead(500);
      response.end("Could not open this file.");
    }
  });
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 4173);
  const server = createArchiveServer();
  server.listen(port, "127.0.0.1", () => {
    console.log("The house of references is open: http://localhost:" + port);
  });
  const stop = () => server.close(() => process.exit(0));
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
}

