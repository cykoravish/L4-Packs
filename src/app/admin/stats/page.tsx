import { redirect } from "next/navigation";

/** Purana link: My analytics ab /admin hi hai (client, 18 Dec: Overview + My analytics ek page) */
export default async function MyStatsPage({ searchParams }: PageProps<"/admin/stats">) {
  const page = (await searchParams).page;
  redirect(typeof page === "string" && /^\d+$/.test(page) && page !== "1" ? `/admin?page=${page}` : "/admin");
}
