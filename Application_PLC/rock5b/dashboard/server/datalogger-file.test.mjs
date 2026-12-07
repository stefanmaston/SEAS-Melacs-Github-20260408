import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { LOG_KEYS } from "../shared/columns.js";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "melacs-log-"));
process.env.MELACS_DATALOGGER = path.join(dir, "MELACS.CSV");
const { appendDataloggerRow, dataloggerPath } = await import("./datalogger-file.mjs");

function row(stamp) {
  const values = { TimeStamp: stamp };
  for (const key of LOG_KEYS) {
    if (values[key] === undefined) values[key] = 0;
  }
  return values;
}

test("varje ny rad läggs sist och tidigare rader ligger kvar", () => {
  appendDataloggerRow(row("2026-12-06 21:00:00"));
  appendDataloggerRow(row("2026-12-06 21:00:00"));
  appendDataloggerRow(row("2026-12-06 21:00:06"));
  const first = fs.readFileSync(dataloggerPath(), "utf8");
  const lines = first.split("\n").filter(Boolean);
  assert.equal(lines[0], LOG_KEYS.join(","));
  assert.equal(lines.length, 3);
  assert.match(lines[1], /^2026-12-06 21:00:00,/);
  assert.match(lines[2], /^2026-12-06 21:00:06,/);

  appendDataloggerRow(row("2000-02-08 22:25:49"));
  const again = fs.readFileSync(dataloggerPath(), "utf8");
  assert.ok(again.startsWith(first));
  assert.match(again, /2000-02-08 22:25:49,/);
  assert.match(again, /2026-12-06 21:00:00,/);
});
