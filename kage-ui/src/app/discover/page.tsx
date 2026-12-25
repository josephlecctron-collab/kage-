import Link from "next/link";
import { Posters } from "@/components/posters";
import { getTitles } from "@/lib/catalog";

const types = [["", "All"], ["series", "Series"], ["movie", "Movies"], ["donghua", "Donghua"], ["ova", "OVA"], ["ona", "ONA"], ["special", "Specials"], ["webtoon_adaptation", "Webtoon"]];
type Params = Record<string, string | string[] | undefined>;

export default async function Discover({ searchParams }: { searchParams: Promise<Params> }) {
  const p = await searchParams;
  const one = (k: string) => (typeof p[k] === "string" ? (p[k] as string) : "");
  const q = one("q"), genre = one("genre");
  const type = types.some(([v]) => v === one("type")) ? one("type") : "";
  const [titles, all] = await Promise.all([getTitles({ q, genre, type }), getTitles()]);
  const genres = [...new Set(all.flatMap((t) => t.genres))].sort();
  const href = (next: Record<string, string>) => `/discover?${new URLSearchParams({ q, genre, type, ...next })}`;
  const chip = (on: boolean) => `shrink-0 rounded-full px-4 py-1.5 text-sm ${on ? "bg-crimson text-white" : "bg-slate text-mist hover:text-white"}`;
  return (
    <section className="px-5 py-8 md:px-12">
      <h1 className="text-4xl font-extrabold">{q ? `Results for “${q}”` : "Discover"}</h1>
      <div className="mt-5 flex gap-2 overflow-x-auto pb-2">
        {types.map(([v, label]) => <Link key={v} href={href({ type: v })} className={chip(type === v)}>{label}</Link>)}
      </div>
      {genres.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-2">
          {genres.map((g) => <Link key={g} href={href({ genre: genre === g ? "" : g })} className={chip(genre === g)}>{g}</Link>)}
        </div>
      )}
      <div className="mt-6">
        {titles.length ? <Posters titles={titles} /> : q || genre || type
          ? <p className="text-mist">Nothing matches. <Link href="/discover" className="text-white underline">Clear search and filters</Link></p>
          : <p className="text-mist">No titles have been published yet.</p>}
      </div>
    </section>
  );
}
