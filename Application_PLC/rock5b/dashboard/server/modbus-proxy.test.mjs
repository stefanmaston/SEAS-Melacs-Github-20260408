import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import http from "node:http";
import net from "node:net";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

function freePort() {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

// Låtsaskort: loggar varje ram och svarar som ett riktigt kort.
function fakeCard(port, seen) {
  const server = net.createServer((socket) => {
    let buffer = Buffer.alloc(0);
    socket.on("data", (chunk) => {
      buffer = Buffer.concat([buffer, chunk]);
      while (buffer.length >= 7 && buffer.length >= 6 + buffer.readUInt16BE(4)) {
        const size = 6 + buffer.readUInt16BE(4);
        const frame = Buffer.from(buffer.subarray(0, size));
        buffer = buffer.subarray(size);
        seen.push(frame);
        const fc = frame[7];
        if (fc === 3) {
          const qty = frame.readUInt16BE(10);
          const reply = Buffer.alloc(9 + qty * 2);
          frame.copy(reply, 0, 0, 4);
          reply.writeUInt16BE(3 + qty * 2, 4);
          reply[6] = frame[6];
          reply[7] = 3;
          reply[8] = qty * 2;
          socket.write(reply);
        } else {
          socket.write(Buffer.from(frame.subarray(0, fc === 15 || fc === 16 ? 12 : size)).fill(0, 4, 5).fill(6, 5, 6));
        }
      }
    });
    socket.on("error", () => {});
  });
  return new Promise((resolve) => server.listen(port, "127.0.0.1", () => resolve(server)));
}

function exchange(port, frame) {
  return new Promise((resolve, reject) => {
    const socket = net.connect({ host: "127.0.0.1", port });
    const timer = setTimeout(() => {
      socket.destroy();
      reject(new Error("inget svar"));
    }, 2000);
    socket.once("data", (data) => {
      clearTimeout(timer);
      socket.destroy();
      resolve(data);
    });
    socket.once("error", reject);
    socket.write(frame);
  });
}

function control(port, method, body) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: "127.0.0.1", port, path: "/manual", method }, (res) => {
      const chunks = [];
      res.on("data", (chunk) => chunks.push(chunk));
      res.on("end", () => resolve(JSON.parse(Buffer.concat(chunks).toString("utf8"))));
    });
    req.on("error", reject);
    req.end(body ? JSON.stringify(body) : undefined);
  });
}

function writeCoils(tid, addr, bits) {
  // FC15, slav 1, en byte data.
  const frame = Buffer.alloc(14);
  frame.writeUInt16BE(tid, 0);
  frame.writeUInt16BE(7, 4);
  frame[6] = 1;
  frame[7] = 15;
  frame.writeUInt16BE(addr, 8);
  frame.writeUInt16BE(bits, 10);
  frame[12] = 1;
  frame[13] = 1;
  return frame;
}

function readHolding(tid, addr, qty) {
  const frame = Buffer.alloc(12);
  frame.writeUInt16BE(tid, 0);
  frame.writeUInt16BE(6, 4);
  frame[6] = 1;
  frame[7] = 3;
  frame.writeUInt16BE(addr, 8);
  frame.writeUInt16BE(qty, 10);
  return frame;
}

test("manuell körning släpper bara dashboardens skrivningar till kortet", async () => {
  const [cardPort, plcPort, dashPort, ctrlPort] = await Promise.all([freePort(), freePort(), freePort(), freePort()]);
  const seen = [];
  const card = await fakeCard(cardPort, seen);
  const proxy = spawn(process.execPath, [path.join(here, "modbus-proxy.mjs")], {
    env: {
      ...process.env,
      MELACS_UPSTREAM_HOST: "127.0.0.1",
      MELACS_UPSTREAM_PORT: String(cardPort),
      MELACS_PROXY_HOST: "127.0.0.1",
      MELACS_PROXY_PORT: String(plcPort),
      MELACS_MANUAL_PORT: String(dashPort),
      MELACS_CONTROL_PORT: String(ctrlPort),
    },
    stdio: ["ignore", "pipe", "inherit"],
  });
  try {
    await new Promise((resolve) => {
      let n = 0;
      proxy.stdout.on("data", () => {
        n += 1;
        if (n >= 2) resolve();
      });
    });
    await new Promise((resolve) => setTimeout(resolve, 150));

    assert.deepEqual(await control(ctrlPort, "GET"), { manual: false });

    // Utan manuellt läge går OpenPLC:s skrivning till kortet.
    await exchange(plcPort, writeCoils(1, 32, 8));
    assert.equal(seen.length, 1);

    // Manuellt läge: OpenPLC:s skrivning ignoreras men får ett OK-svar.
    assert.deepEqual(await control(ctrlPort, "POST", { on: true }), { manual: true });
    const swallowed = await exchange(plcPort, writeCoils(2, 32, 8));
    assert.equal(seen.length, 1, "skrivningen nådde inte kortet");
    assert.equal(swallowed.readUInt16BE(0), 2);
    assert.equal(swallowed[7], 15);
    assert.equal(swallowed.readUInt16BE(8), 32);
    assert.equal(swallowed.readUInt16BE(10), 8);

    // Läsningar från OpenPLC går fortfarande igenom.
    await exchange(plcPort, readHolding(3, 200, 2));
    assert.equal(seen.length, 2);

    // Dashboardens skrivning går alltid igenom.
    await exchange(dashPort, writeCoils(4, 32, 8));
    assert.equal(seen.length, 3);

    // Tillbaka till OpenPLC.
    assert.deepEqual(await control(ctrlPort, "POST", { on: false }), { manual: false });
    await exchange(plcPort, writeCoils(5, 32, 8));
    assert.equal(seen.length, 4);
  } finally {
    proxy.kill();
    card.close();
  }
});
