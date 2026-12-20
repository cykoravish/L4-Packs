// Reports ke shared rules (browser + server dono). Phase 6 step 2.

export type ReportKind = "problem" | "copyright";
export type ReportStatus = "open" | "resolved" | "dismissed";
export type ReportReason = "broken" | "wrong" | "quality" | "link" | "copyright" | "other";

/** Pack page dialog ke options. "link" sirf Mega / Drive packs pe, "copyright" DMCA form pe bhejta hai */
export const reportReasons: [ReportReason, string][] = [
  ["broken", "The file is broken or will not download"],
  ["wrong", "Wrong character, title or season"],
  ["quality", "Quality or fps is not what it says"],
  ["link", "The Mega or Drive link is dead"],
  ["copyright", "Copyright: this is my content"],
  ["other", "Something else"],
];

/** Admin list ke chhote naam */
export const reasonLabel: Record<ReportReason, string> = {
  broken: "Broken file",
  wrong: "Wrong info",
  quality: "Quality / fps",
  link: "Dead link",
  copyright: "Copyright notice",
  other: "Other",
};

export const reportStatusLabel: Record<ReportStatus, string> = { open: "Open", resolved: "Fixed", dismissed: "Dismissed" };

export const isReportReason = (v: unknown): v is ReportReason => typeof v === "string" && Object.hasOwn(reasonLabel, v);
export const isReportStatus = (v: unknown): v is ReportStatus => typeof v === "string" && Object.hasOwn(reportStatusLabel, v);

export const REPORT_DETAILS_MAX = 400;
export const NOTICE_DETAILS_MAX = 2000;
export const NOTICE_LINKS_MAX = 2000;
export const REPORT_NOTE_MAX = 300;
