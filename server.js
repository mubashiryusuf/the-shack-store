const fs = require("fs");
const path = require("path");
const { createServer } = require("http");

const logFile = path.join(__dirname, "app-error.log");
function logError(label, err) {
  const msg = `[${new Date().toISOString()}] ${label}: ${err && err.stack ? err.stack : err}\n`;
  try { fs.appendFileSync(logFile, msg); } catch {}
  console.error(msg);
}
process.on("uncaughtException", (e) => logError("uncaughtException", e));
process.on("unhandledRejection", (e) => logError("unhandledRejection", e));

try {
  const next = require("next");
  const app = next({ dev: false, dir: __dirname });
  const handle = app.getRequestHandler();
  const port = process.env.PORT || 3000;

  app.prepare().then(() => {
    createServer((req, res) => handle(req, res)).listen(port, () => {
      console.log(`Server running on port ${port}`);
    });
  }).catch((e) => logError("app.prepare failed", e));
} catch (e) {
  logError("startup failed", e);
}
