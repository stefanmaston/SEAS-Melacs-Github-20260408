import fs from "fs";
import path from "path";
import { LOG_KEYS } from "../shared/columns.js";

const DEFAULT_PATH = "/var/lib/melacs/datalogger/MELACS.CSV";

let ready = false;
let lastStamp = "";

function filePath() {
  return process.env.MELACS_DATALOGGER || DEFAULT_PATH;
}

function csvEscape(value) {
  const text = String(value ?? "");
  if (/[",\n\r]/.test(text)) return `"${text.replaceAll('"', '""')}"`;
  return text;
}

function lineOf(row) {
  return LOG_KEYS.map((key) => csvEscape(row[key])).join(",");
}

function tailStamp(file) {
  const stat = fs.statSync(file);
  if (stat.size === 0) return "";
  const len = Math.min(stat.size, 8192);
  const fd = fs.openSync(file, "r");
  try {
    const buf = Buffer.alloc(len);
    fs.readSync(fd, buf, 0, len, stat.size - len);
    const lines = buf.toString("utf8").split("\n").filter((line) => line && !line.startsWith("TimeStamp"));
    const last = lines[lines.length - 1] || "";
    const comma = last.indexOf(",");
    return comma === -1 ? last : last.slice(0, comma);
  } finally {
    fs.closeSync(fd);
  }
}

function ensure() {
  if (ready) return filePath();
  const file = filePath();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (!fs.existsSync(file)) {
    fs.writeFileSync(file, `${LOG_KEYS.join(",")}\n`, { mode: 0o644 });
    lastStamp = "";
  } else {
    lastStamp = tailStamp(file);
  }
  ready = true;
  return file;
}

export function appendDataloggerRow(row) {
  if (!row || !row.TimeStamp) return;
  const file = ensure();
  if (row.TimeStamp === lastStamp) return;
  fs.appendFileSync(file, `${lineOf(row)}\n`);
  lastStamp = row.TimeStamp;
}

export function dataloggerPath() {
  return ensure();
}
