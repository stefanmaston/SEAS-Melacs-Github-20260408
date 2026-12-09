import https from "node:https";
import net from "node:net";

const cockpitHost = process.env.MELACS_COCKPIT_HOST || "127.0.0.1";
const cockpitPort = Number(process.env.MELACS_COCKPIT_PORT || 9090);

const agent = new https.Agent({ rejectUnauthorized: false, keepAlive: true });

export function cockpitPath(url) {
  const pathOnly = (url || "/").split("?")[0];
  return pathOnly === "/console" || pathOnly.startsWith("/console/") || pathOnly.startsWith("/cockpit/");
}

export function redirectCockpitRoot(req, res) {
  const pathOnly = (req.url || "/").split("?")[0];
  if (pathOnly !== "/console") return false;
  const query = (req.url || "").includes("?") ? req.url.slice(req.url.indexOf("?")) : "";
  res.writeHead(302, { location: `/console/${query}`, "cache-control": "no-store" });
  res.end();
  return true;
}

function serverName(req) {
  const host = String(req.headers.host || "localhost").replace(/:\d+$/, "");
  const name = host.startsWith("[") ? host.slice(1, host.indexOf("]")) : host;
  // Node tillåter inte att TLS-namnet är en IP. RustDesk öppnar sidan som 127.0.0.1.
  if (!name || net.isIP(name)) return "localhost";
  return name;
}

function clientIsHttps(req) {
  const forwarded = String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim();
  return Boolean(req.socket?.encrypted) || forwarded === "https";
}

function publicLocation(value) {
  return String(value)
    .replace(/^https:\/\/127\.0\.0\.1:\d+/i, "")
    .replace(/^https:\/\/localhost:\d+/i, "")
    .replace(/^https:\/\/[^/]+/i, "");
}

function cookiePairs(header) {
  const pairs = new Map();
  for (const part of String(header || "").split(";")) {
    const eq = part.indexOf("=");
    if (eq < 0) continue;
    pairs.set(part.slice(0, eq).trim(), part.slice(eq + 1).trim());
  }
  return pairs;
}

function encodeSession(value) {
  return Buffer.from(value, "utf8").toString("hex");
}

function decodeSession(value) {
  if (!/^[0-9a-f]+$/i.test(value) || value.length % 2) return "";
  return Buffer.from(value, "hex").toString("utf8");
}

function cookieHeaderForCockpit(header) {
  const pairs = cookiePairs(header);
  const stored = decodeSession(pairs.get("melacs_session") || "");
  if (stored) return `cockpit=${stored}`;
  const legacy = pairs.get("cockpit");
  if (legacy && legacy !== "deleted") return `cockpit=${legacy}`;
  return "";
}

function rewriteSetCookie(item) {
  const cleaned = String(item).replace(/;\s*Secure/gi, "").replace(/SameSite=Strict/gi, "SameSite=Lax");
  const first = cleaned.split(";")[0];
  const eq = first.indexOf("=");
  const name = eq < 0 ? "" : first.slice(0, eq).trim();
  const value = eq < 0 ? "" : first.slice(eq + 1).trim();
  if (name !== "cockpit") return cleaned;
  if (!value || value === "deleted") return "melacs_session=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax";
  return `melacs_session=${encodeSession(value)}; Path=/; HttpOnly; SameSite=Lax`;
}

function frameHeaders(pres, req) {
  const headers = { ...pres.headers };
  delete headers["transfer-encoding"];
  delete headers.connection;
  const httpsPage = clientIsHttps(req);
  if (headers["set-cookie"]) {
    const list = Array.isArray(headers["set-cookie"]) ? headers["set-cookie"] : [headers["set-cookie"]];
    headers["set-cookie"] = list.flatMap((item) => {
      if (httpsPage) return [String(item)];
      const rewritten = rewriteSetCookie(item);
      if (/^melacs_session=[0-9a-f]/i.test(rewritten)) {
        return [
          rewritten,
          "cockpit=deleted; Path=/; Max-Age=0; SameSite=Lax",
          "cockpit=deleted; Path=/console; Max-Age=0; SameSite=Lax",
        ];
      }
      return [rewritten];
    });
  }
  if (!httpsPage && headers["content-security-policy"]) {
    headers["content-security-policy"] = String(headers["content-security-policy"])
      .replaceAll("https://", "http://")
      .replaceAll("wss://", "ws://");
  }
  if (headers.location) headers.location = publicLocation(headers.location) || "/console/";
  return headers;
}

function unavailable(res) {
  if (res.headersSent || res.writableEnded) return;
  res.statusCode = 502;
  res.setHeader("Content-Type", "text/plain; charset=utf-8");
  res.end("Cockpit svarade inte.");
}

function upstreamHeaders(req) {
  const headers = { ...req.headers };
  headers.host = req.headers.host || `${cockpitHost}:${cockpitPort}`;
  headers["x-forwarded-proto"] = clientIsHttps(req) ? "https" : "http";
  headers["x-forwarded-for"] = req.socket.remoteAddress || "";
  const cookie = cookieHeaderForCockpit(headers.cookie);
  if (cookie) headers.cookie = cookie;
  else delete headers.cookie;
  delete headers["transfer-encoding"];
  return headers;
}

export function proxyCockpit(req, res) {
  const preq = https.request(
    {
      host: cockpitHost,
      port: cockpitPort,
      servername: serverName(req),
      method: req.method,
      path: req.url,
      headers: upstreamHeaders(req),
      agent,
      rejectUnauthorized: false,
    },
    (pres) => {
      pres.on("error", () => res.destroy());
      const headers = frameHeaders(pres, req);
      if (!res.headersSent) res.writeHead(pres.statusCode || 502, headers);
      pres.pipe(res);
    },
  );
  preq.on("error", () => unavailable(res));
  req.pipe(preq);
}

function writeHeaderLines(headers) {
  let out = "";
  for (const [key, value] of Object.entries(headers)) {
    if (value == null) continue;
    const items = Array.isArray(value) ? value : [value];
    for (const item of items) out += `${key}: ${item}\r\n`;
  }
  return out;
}

export function proxyCockpitUpgrade(req, socket, head) {
  const headers = upstreamHeaders(req);
  delete headers["content-length"];
  const preq = https.request({
    host: cockpitHost,
    port: cockpitPort,
    servername: serverName(req),
    method: req.method || "GET",
    path: req.url,
    headers,
    agent,
    rejectUnauthorized: false,
  });
  const closeBoth = (upstream) => {
    socket.destroy();
    if (upstream) upstream.destroy();
  };
  preq.on("upgrade", (pres, upstream, uphead) => {
    socket.write(`HTTP/1.1 ${pres.statusCode || 101} ${pres.statusMessage || "Switching Protocols"}\r\n`);
    socket.write(writeHeaderLines(pres.headers));
    socket.write("\r\n");
    if (uphead && uphead.length) socket.write(uphead);
    if (head && head.length) upstream.write(head);
    upstream.pipe(socket);
    socket.pipe(upstream);
    upstream.on("error", () => closeBoth(upstream));
    socket.on("error", () => closeBoth(upstream));
    upstream.on("close", () => socket.destroy());
    socket.on("close", () => upstream.destroy());
  });
  preq.on("response", (pres) => {
    socket.end(`HTTP/1.1 ${pres.statusCode || 502} ${pres.statusMessage || "Bad Gateway"}\r\nConnection: close\r\n\r\n`);
    pres.resume();
  });
  preq.on("error", () => socket.destroy());
  preq.end();
}
