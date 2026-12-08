import type { Report, SavedReport } from "./types";
const KEY = "opora.reports.v1";
export function readHistory(): SavedReport[] {
  try {
    const data = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(data)
      ? data
          .filter(
            (r) =>
              r &&
              typeof r.id === "string" &&
              typeof r.created === "string" &&
              Array.isArray(r.reps) &&
              r.source !== "demo",
          )
          .slice(0, 10)
      : [];
  } catch {
    return [];
  }
}
export function saveReport(report: Report) {
  if (report.source === "demo") return;
  const { samples, ...summary } = report;
  void samples;
  localStorage.setItem(
    KEY,
    JSON.stringify(
      [summary, ...readHistory().filter((r) => r.id !== report.id)].slice(
        0,
        10,
      ),
    ),
  );
}
export function clearHistory() {
  localStorage.removeItem(KEY);
}
export function exportReport(report: Report | SavedReport) {
  const { samples, ...summary } = report as Report;
  void samples;
  const blob = new Blob(
    [
      JSON.stringify(
        {
          ...summary,
          notice:
            "Prototype observations only; no safety or injury assessment. Video and landmarks excluded.",
        },
        null,
        2,
      ),
    ],
    { type: "application/json" },
  );
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "opora-report-" + report.created.slice(0, 10) + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
