import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { allowCockpitUpgrade, allowFuxaUpgrade, ensureAuth, routeProtected } from "./auth.mjs";
import { cockpitPath, proxyCockpit, proxyCockpitUpgrade, redirectCockpitRoot } from "./cockpit-proxy.mjs";
import { attachPlant } from "./plant.mjs";
import { fuxaDelegated, proxyFuxa, proxyFuxaUpgrade, redirectFuxaRoot } from "./fuxa-proxy.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../dist");
// :: tar emot IPv6 och IPv4. Avahi publicerar melacs.local som IPv6, och en
// webbläsare som bara provar den adressen får annars connection refused.
const listenHost = process.env.MELACS_WEB_HOST || "::";
const listenPort = Number(process.env.MELACS_WEB_PORT || 80);

const types = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
};

const handlers = [];
attachPlant({
  use(fn) {
    handlers.push(fn);
  },
});

function insideRoot(file) {
  return file === root || file.startsWith(root + path.sep);
}

function sendFile(res, file) {
  fs.readFile(file, (err, data) => {
    if (err) {
      res.statusCode = 404;
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.end("Not found");
      return;
    }
    const ext = path.extname(file);
    res.statusCode = 200;
    res.setHeader("Content-Type", types[ext] || "application/octet-stream");
    res.setHeader("Cache-Control", ext === ".html" ? "no-store" : "public, max-age=3600");
    res.end(data);
  });
}

function serveStatic(req, res) {
  let rel = "/";
  try {
    rel = decodeURIComponent(new URL(req.url || "/", "http://127.0.0.1").pathname);
  } catch {
    res.statusCode = 400;
    res.end("Bad request");
    return;
  }
  if (rel.endsWith("/")) rel += "index.html";
  const file = path.resolve(root, `.${rel}`);
  if (!insideRoot(file)) {
    res.statusCode = 403;
    res.end("Forbidden");
    return;
  }
  fs.stat(file, (err, stat) => {
    if (!err && stat.isFile()) {
      sendFile(res, file);
      return;
    }
    sendFile(res, path.join(root, "index.html"));
  });
}

function dispatch(index, req, res) {
  const handler = handlers[index];
  if (!handler) {
    serveStatic(req, res);
    return;
  }
  handler(req, res, () => dispatch(index + 1, req, res));
}

const server = http.createServer((req, res) => {
  routeProtected(req, res)
    .then((done) => {
      if (done || res.headersSent || res.writableEnded) return;
      if (cockpitPath(req.url)) {
        if (redirectCockpitRoot(req, res)) return;
        proxyCockpit(req, res);
        return;
      }
      if (fuxaDelegated(req)) {
        if (redirectFuxaRoot(req, res)) return;
        proxyFuxa(req, res);
        return;
      }
      dispatch(0, req, res);
    })
    .catch((err) => {
      if (res.headersSent || res.writableEnded) return;
      res.statusCode = 500;
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.end(err && err.message ? err.message : "Fel");
    });
});
server.on("upgrade", (req, socket, head) => {
  if (cockpitPath(req.url) && allowCockpitUpgrade(req)) {
    proxyCockpitUpgrade(req, socket, head);
    return;
  }
  if (fuxaDelegated(req) && allowFuxaUpgrade(req)) {
    proxyFuxaUpgrade(req, socket, head);
    return;
  }
  socket.destroy();
});
ensureAuth()
  .then(() => {
    server.listen(listenPort, listenHost, () => {
      const card = `${process.env.MELACS_HOST || "127.0.0.1"}:${process.env.MELACS_PORT || 1502}`;
      console.log(`Melacs dashboard http://${listenHost}:${listenPort} modbus ${card}`);
    });
  })
  .catch((err) => {
    console.error(err && err.message ? err.message : err);
    process.exit(1);
  });
