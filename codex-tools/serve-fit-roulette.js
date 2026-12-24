const fs = require("fs");
const http = require("http");
const path = require("path");

const port = Number(process.argv[2] || 4173);
const root = fs.realpathSync.native(path.resolve(__dirname, ".."));
const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png"
};

http.createServer((request, response) => {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(request.url, "http://127.0.0.1").pathname);
    if (pathname.includes("\0")) throw new Error("Null byte");
  } catch {
    response.writeHead(400);
    response.end("Bad request");
    return;
  }
  if (pathname === "/") pathname = "/index.html";

  // Use the real path. Windows also answers to short names such as GIT~1.
  let filePath;
  try {
    filePath = fs.realpathSync.native(path.join(root, pathname));
  } catch {
    response.writeHead(404);
    response.end("Not found");
    return;
  }
  const relative = path.relative(root, filePath);
  // Stay inside the project, and keep .git and other dotfiles out of reach.
  if (path.isAbsolute(relative) || relative.split(path.sep).some((part) => part.startsWith("."))) {
    response.writeHead(403);
    response.end("Forbidden");
    return;
  }

  fs.readFile(filePath, (error, buffer) => {
    if (error) {
      response.writeHead(404);
      response.end("Not found");
      return;
    }

    response.writeHead(200, {
      "content-type": contentTypes[path.extname(filePath)] || "application/octet-stream",
      "cache-control": "no-store"
    });
    response.end(buffer);
  });
}).listen(port, "127.0.0.1", function () {
  console.log(`Fit Roulette server listening on http://127.0.0.1:${this.address().port}`);
});
