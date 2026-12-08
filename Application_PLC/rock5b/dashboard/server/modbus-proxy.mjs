import http from "node:http";
import net from "node:net";
import { CONNECT_MS, REPLY_MS } from "./patience.mjs";

const upstreamHost = process.env.MELACS_UPSTREAM_HOST || "192.168.1.160";
const upstreamPort = Number(process.env.MELACS_UPSTREAM_PORT || 502);
const listenHost = process.env.MELACS_PROXY_HOST || "127.0.0.1";
const listenPort = Number(process.env.MELACS_PROXY_PORT || 1502);
// Dashboardens egen port. Skrivningar härifrån går alltid igenom.
const manualPort = Number(process.env.MELACS_MANUAL_PORT || 1503);
// Liten styr-API: GET /manual och POST /manual med {"on":true|false}.
const controlPort = Number(process.env.MELACS_CONTROL_PORT || 1504);

// Manuell körning: skrivningar från OpenPLC på listenPort ignoreras (de får ett vanligt
// OK-svar men skickas aldrig till kortet). Läsningar går igenom. Läget nollas vid omstart.
let manual = false;

function isWrite(frame) {
  return frame.length >= 8 && [5, 6, 15, 16].includes(frame[7]);
}

function writeReply(frame) {
  const fc = frame[7];
  if (fc === 5 || fc === 6) return Buffer.from(frame);
  const reply = Buffer.alloc(12);
  frame.copy(reply, 0, 0, 4);
  reply.writeUInt16BE(6, 4);
  frame.copy(reply, 6, 6, 12);
  return reply;
}

let upstream = null;
let upBuffer = Buffer.alloc(0);
let connecting = null;
let waiter = null;
const queue = [];
let busy = false;

function frameSize(buffer) {
  if (buffer.length < 6) return 0;
  const length = buffer.readUInt16BE(4);
  if (length < 2 || length > 260) return -1;
  return 6 + length;
}

function failWaiter(err) {
  if (!waiter) return;
  const current = waiter;
  waiter = null;
  current.reject(err);
}

function dropUpstream() {
  const current = upstream;
  upstream = null;
  upBuffer = Buffer.alloc(0);
  failWaiter(new Error("Melacs stängde anslutningen"));
  if (current && !current.destroyed) current.destroy();
}

function onUpstreamData(chunk) {
  upBuffer = Buffer.concat([upBuffer, chunk]);
  if (upBuffer.length > 6 + 260) {
    dropUpstream();
    return;
  }
  if (!waiter) return;
  const size = frameSize(upBuffer);
  if (size < 0) {
    dropUpstream();
    return;
  }
  if (size === 0 || upBuffer.length < size) return;
  const frame = Buffer.from(upBuffer.subarray(0, size));
  upBuffer = upBuffer.subarray(size);
  const current = waiter;
  waiter = null;
  current.resolve(frame);
}

function ensureUpstream() {
  if (upstream && !upstream.destroyed && upstream.writable) return Promise.resolve();
  if (connecting) return connecting;
  connecting = new Promise((resolve, reject) => {
    const socket = net.connect({ host: upstreamHost, port: upstreamPort });
    const timer = setTimeout(() => {
      socket.destroy();
      connecting = null;
      reject(new Error("Melacs gick inte att nå"));
    }, CONNECT_MS);
    socket.once("connect", () => {
      clearTimeout(timer);
      upstream = socket;
      upBuffer = Buffer.alloc(0);
      connecting = null;
      socket.on("data", onUpstreamData);
      socket.on("error", () => dropUpstream());
      socket.on("close", () => {
        if (upstream === socket) dropUpstream();
      });
      resolve();
    });
    socket.once("error", (err) => {
      clearTimeout(timer);
      connecting = null;
      reject(err);
    });
  });
  return connecting;
}

function exchange(frame) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      waiter = null;
      dropUpstream();
      reject(new Error("Melacs svarade inte"));
    }, REPLY_MS);
    waiter = {
      resolve: (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      reject: (err) => {
        clearTimeout(timer);
        reject(err);
      },
    };
    upstream.write(frame);
  });
}

async function drain() {
  if (busy) return;
  busy = true;
  try {
    while (queue.length > 0) {
      const job = queue.shift();
      if (job.socket.destroyed) continue;
      if (manual && job.source === "plc" && isWrite(job.frame)) {
        job.socket.write(writeReply(job.frame));
        continue;
      }
      try {
        await ensureUpstream();
        const response = await exchange(job.frame);
        if (!job.socket.destroyed) job.socket.write(response);
      } catch {
        if (!job.socket.destroyed) job.socket.destroy();
      }
    }
  } finally {
    busy = false;
    if (queue.length > 0) drain();
  }
}

function pullFrames(state) {
  for (;;) {
    const size = frameSize(state.buffer);
    if (size < 0) {
      state.socket.destroy();
      return;
    }
    if (size === 0 || state.buffer.length < size) return;
    const frame = Buffer.from(state.buffer.subarray(0, size));
    state.buffer = state.buffer.subarray(size);
    queue.push({ socket: state.socket, frame, source: state.source });
  }
}

function listen(port, source) {
  const server = net.createServer((socket) => {
    const state = { socket, buffer: Buffer.alloc(0), source };
    socket.on("data", (chunk) => {
      state.buffer = Buffer.concat([state.buffer, chunk]);
      pullFrames(state);
      drain();
    });
    socket.on("error", () => {});
  });
  server.listen(port, listenHost, () => {
    process.stdout.write(`modbus-proxy ${listenHost}:${port} (${source}) -> ${upstreamHost}:${upstreamPort}\n`);
  });
}

listen(listenPort, "plc");
listen(manualPort, "dash");

http.createServer((req, res) => {
  const reply = (status, payload) => {
    res.statusCode = status;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(JSON.stringify(payload));
  };
  if (req.url !== "/manual") {
    reply(404, { error: "okänd adress" });
    return;
  }
  if (req.method === "GET") {
    reply(200, { manual });
    return;
  }
  if (req.method === "POST") {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => {
      try {
        const body = JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
        manual = body.on === true;
        reply(200, { manual });
      } catch {
        reply(400, { error: "ogiltig kropp" });
      }
    });
    return;
  }
  reply(405, { error: "metoden stöds inte" });
}).listen(controlPort, listenHost);
