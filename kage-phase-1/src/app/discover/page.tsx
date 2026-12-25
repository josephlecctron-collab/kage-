import { Posters } from "@/components/posters";
import { getTitles } from "@/lib/catalog";

export default async function Discover({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const { q: raw } = await searchParams;
  const q = typeof raw === "string" ? raw : "";
  const titles = await getTitles({ q });
  return (
    <section className="px-5 py-8 md:px-12">
      <h1 className="text-4xl font-extrabold">Discover</h1>
      <form className="my-6 flex max-w-xl gap-2">
        <input name="q" defaultValue={q} aria-label="Search titles" placeholder="Search titles" className="min-w-0 flex-1 rounded-md bg-slate px-4 py-3" />
        <button className="rounded-md bg-crimson px-5 font-bold">Search</button>
      </form>
      {titles.length ? <Posters titles={titles} /> : <p className="text-mist">{q ? `No titles match “${q}”.` : "No titles have been published yet."}</p>}
    </section>
  );
}
