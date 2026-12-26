"use server";

import { deleteReport, setReportStatus } from "@/db/queries/reports";
import { runAction, type ActionResult } from "@/lib/admin-action";
import { reportStatusLabel, type ReportStatus } from "@/lib/report-rules";

// Kaun kar sakta hai: `report.manage`, copyright notice sirf owner (check db/queries/reports.ts mein)
const soft = { fresh: false, touches: "admin" } as const;

export async function changeReport(id: number, status: ReportStatus, note?: string): Promise<ActionResult> {
  return runAction("reports", soft, async (actor) => {
    await setReportStatus(actor, id, status, note);
    return status === "open" ? "Reopened" : `Marked as ${reportStatusLabel[status]?.toLowerCase() ?? status}`;
  });
}

export async function removeReport(id: number): Promise<ActionResult> {
  return runAction("reports", soft, async (actor) => {
    await deleteReport(actor, id);
    return "Report deleted";
  });
}
