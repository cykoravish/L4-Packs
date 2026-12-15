/** Admin page aane tak: header + cards ka skeleton */
export default function AdminLoading() {
  return (
    <div aria-busy aria-label="Loading">
      <div className="h-8 w-52 animate-pulse rounded-lg bg-white/[0.06]" />
      <div className="mt-3 h-4 w-72 max-w-full animate-pulse rounded bg-white/[0.04]" />
      <div className="mt-8 h-32 animate-pulse rounded-2xl bg-white/[0.035]" />
      <div className="mt-4 h-72 animate-pulse rounded-2xl bg-white/[0.03]" />
    </div>
  );
}
