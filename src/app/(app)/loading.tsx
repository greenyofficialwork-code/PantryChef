export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="animate-pulse space-y-6">
      <div className="h-10 w-56 rounded-xl bg-sand" />
      <div className="h-40 rounded-(--radius-card) bg-sand/70" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="h-56 rounded-(--radius-card) bg-sand/50" />)}</div>
    </div>
  );
}
