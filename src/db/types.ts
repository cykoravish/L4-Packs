// Database rows ke TypeScript types (haath se likhe, kyunki ORM nahi hai).
// Dhyaan do: pg `bigint` ids ko string bana ke deta hai (JS number itna bada safely hold nahi kar sakta).

export type RequestStatus = "open" | "in-progress" | "done" | "rejected";

/** Request board ki ek row: requests + category ka label (JOIN se) */
export type RequestRow = {
  id: string;
  title: string;
  source_name: string;
  category_label: string | null;
  votes: number;
  status: RequestStatus;
  created_at: Date;
};
