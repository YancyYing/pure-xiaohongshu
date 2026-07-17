import { createReadStream } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const host = "127.0.0.1";
const port = Number.parseInt(process.env.PORT || "4791", 10);

const contentTypes = new Map([
  [".html", "text/html; charset=utf-8"],
  [".css", "text/css; charset=utf-8"],
  [".js", "text/javascript; charset=utf-8"],
  [".json", "application/json; charset=utf-8"],
  [".png", "image/png"]
]);

const routeFiles = new Map([
  ["/explore", "/tests/content-preview.html"],
  ["/search_result", "/tests/content-preview.html"]
]);

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url || "/", `http://${host}:${port}`);
  if (url.pathname === "/") {
    response.writeHead(302, { Location: "/explore" });
    response.end();
    return;
  }
  if (url.pathname === "/popup") {
    const popupPath = path.join(root, "src/popup/popup.html");
    const popupHtml = await readFile(popupPath, "utf8");
    const previewHtml = popupHtml
      .replace("<head>", '<head>\n    <base href="/src/popup/">')
      .replace(
        '<script src="../shared/settings.js"></script>',
        '<script src="/tests/popup-preview-bootstrap.js"></script>\n    <script src="../shared/settings.js"></script>'
      );
    response.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store"
    });
    response.end(previewHtml);
    return;
  }

  const routedPath = routeFiles.get(url.pathname) || url.pathname;
  const decodedPath = decodeURIComponent(routedPath).replace(/^[/\\]+/, "");
  const filePath = path.resolve(root, decodedPath);
  if (filePath !== root && !filePath.startsWith(`${root}${path.sep}`)) {
    response.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Forbidden");
    return;
  }

  try {
    const fileStat = await stat(filePath);
    if (!fileStat.isFile()) {
      throw new Error("Not a file");
    }
    response.writeHead(200, {
      "Content-Type": contentTypes.get(path.extname(filePath).toLowerCase()) || "application/octet-stream",
      "Cache-Control": "no-store"
    });
    createReadStream(filePath).pipe(response);
  } catch {
    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Not found");
  }
});

server.listen(port, host, () => {
  console.log(`Content preview: http://${host}:${port}/explore`);
  console.log(`Popup preview:   http://${host}:${port}/popup`);
});
