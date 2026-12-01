export const inr = (n) =>
  (n < 0 ? "-" : "") + "₹" + Math.abs(Number(n || 0)).toLocaleString("en-IN", { maximumFractionDigits: 2 });
const IST = { timeZone: "Asia/Kolkata" };
export const fmtDate = (d) =>
  d ? d.toLocaleDateString("en-IN", { ...IST, day: "2-digit", month: "short", year: "numeric" }) : "-";
export const isoDay = (d) => d.toLocaleDateString("en-CA", IST);
export const scopeName = (s) => String(s || "").replace(/^\d+-/, "");
export const sum = (arr, f) => arr.reduce((t, x) => t + (Number(f(x)) || 0), 0);
export function downloadCsv(name, head, rows) {
  const q = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const text = [head.map(q).join(","), ...rows.map((r) => r.map(q).join(","))].join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
  a.download = name;
  a.click();
}
export const fmtDateTime = (d) =>
  d ? d.toLocaleString("en-IN", { ...IST, day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "-";