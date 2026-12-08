import { LOG_KEYS, WEEKDAYS } from "../shared/columns.js";

export function pad(n) {
  return String(n).padStart(2, "0");
}

/* MCP9700 på en yttre AD-kanal (12 bitar, 3,3 V referens): 500 mV vid 0 °C och 10 mV per grad. */
export function mcp9700Celsius(raw) {
  if (raw == null || raw === "") return null;
  const millivolt = (Number(raw) * 3300) / 4095;
  return (millivolt - 500) / 10;
}

export function formatRtc(rtc) {
  if (!rtc) return "—";
  const day = WEEKDAYS[rtc.weekday] || "";
  return `${rtc.year}-${pad(rtc.month)}-${pad(rtc.day)} ${pad(rtc.hour)}:${pad(rtc.minute)}:${pad(rtc.second)} ${day}`;
}

export function alarmText(message) {
  const text = String(message || "");
  if (/ECONNRESET/i.test(text)) return "Kortet bröt länken";
  if (/ECONNREFUSED/i.test(text)) return "Ingen kontakt med kortet";
  if (/ETIMEDOUT|svarade inte/i.test(text)) return "Kortet svarade inte";
  return text;
}

export function errorText(code) {
  const n = Number(code) || 0;
  if (n === 0) return "Inga fel";
  const parts = [];
  if (n & 1) parts.push("SD");
  if (n & 2) parts.push("RTC");
  if (n & 4) parts.push("nät");
  if (n & ~7) parts.push(`övrigt ${n}`);
  return parts.join(", ");
}

function csvEscape(value) {
  const text = String(value ?? "");
  if (/[",\n]/.test(text)) return `"${text.replaceAll('"', '""')}"`;
  return text;
}

export async function downloadDataloggerFile() {
  const res = await fetch("/api/datalogger", { cache: "no-store" });
  if (!res.ok) {
    throw new Error("Datafilen kunde inte hämtas");
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "MELACS.CSV";
  link.click();
  URL.revokeObjectURL(url);
}

export function downloadMelacsCsv(rows) {
  const lines = [
    LOG_KEYS.join(","),
    ...rows.map((row) => LOG_KEYS.map((key) => csvEscape(row[key])).join(",")),
  ];
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "MELACS.CSV";
  link.click();
  URL.revokeObjectURL(url);
}

export function fieldsFromRtc(rtc) {
  return {
    year: rtc.year,
    month: rtc.month,
    day: rtc.day,
    hour: rtc.hour,
    minute: rtc.minute,
    second: rtc.second,
    weekday: rtc.weekday,
  };
}

