export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="grid grid-cols-2 gap-4 px-5 py-10 md:grid-cols-6 md:px-12">
      {Array.from({ length: 6 }, (_, i) => <div key={i} className="aspect-[2/3] animate-pulse rounded-md bg-slate motion-reduce:animate-none" />)}
    </div>
  );
}
