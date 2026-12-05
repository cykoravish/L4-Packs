// Database rows ke TypeScript types (haath se likhe, kyunki ORM nahi hai).
// D1 (SQLite) mein: ids `number` aate hain, time `TEXT` UTC string ("2026-12-03 02:59:14"),
// aur boolean columns 0 / 1.

export type RequestStatus = "open" | "in-progress" | "done" | "rejected";

/** Request board ki ek row: requests + category ka label (JOIN se) */
export type RequestRow = {
  id: number;
  title: string;
  source_name: string;
  category_label: string | null;
  votes: number;
  status: RequestStatus;
  created_at: string;
};

/**
 * SQLite ka UTC text time → JS Date. Do format aate hain:
 * - CURRENT_TIMESTAMP: "2026-12-03 02:59:14" (timezone nahi hota, toh Z lagao)
 * - Better Auth tables (users, sessions …): ISO "2026-12-04T10:15:00.000Z" (Z pehle se hai)
 */
export const parseDbTime = (t: string) => new Date(t.endsWith("Z") ? t : `${t.replace(" ", "T")}Z`);
