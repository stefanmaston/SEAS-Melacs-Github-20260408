import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

function tempFile() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "melacs-boards-"));
  return path.join(dir, "boards.json");
}

test("en ny anläggning är den här lådan och Melacs7", async () => {
  const file = tempFile();
  process.env.MELACS_BOARDS = file;
  delete process.env.MELACS_HOSTNAME;
  const { listBoards } = await import(`./boards.mjs?fresh=${Date.now()}`);
  const boards = await listBoards();
  assert.deepEqual(boards.map((board) => board.id), ["seas-edge", "melacs7"]);
  assert.equal(boards[0].host, "melacs.local");
  assert.equal(boards[1].host, "192.168.1.160");
  assert.equal(boards.every((board) => !String(board.host).startsWith("192.168.50.")), true);
});

test("sparad boards.json behåller sina adresser", async () => {
  const file = tempFile();
  fs.writeFileSync(file, `${JSON.stringify({
    boards: [
      {
        id: "seas-edge",
        name: "SEAS",
        kind: "Rock 5B",
        detail: "DietPi",
        host: "10.1.2.3",
        port: 80,
        builtin: true,
      },
      {
        id: "melacs7",
        name: "Melacs7",
        kind: "PIC32",
        detail: "I/O-slav",
        host: "192.168.1.160",
        port: 502,
        builtin: true,
      },
      {
        id: "challenger",
        name: "Challenger node",
        kind: "Challenger",
        detail: "WiFi I/O",
        host: "127.0.0.1",
        port: 9,
        builtin: true,
      },
    ],
  }, null, 2)}\n`);
  process.env.MELACS_BOARDS = file;
  const { listBoards } = await import(`./boards.mjs?saved=${Date.now()}`);
  const boards = await listBoards();
  assert.equal(boards.find((board) => board.id === "seas-edge").host, "10.1.2.3");
  assert.equal(boards.find((board) => board.id === "melacs7").host, "192.168.1.160");
  const challenger = boards.find((board) => board.id === "challenger");
  assert.equal(challenger.host, "127.0.0.1");
  assert.equal(challenger.builtin, false);
});
