import Link from "next/link";
import { Posters } from "@/components/posters";
import { getTitles } from "@/lib/catalog";

export const dynamic = "force-dynamic";

export default async function Home() {
  const titles = await getTitles();
  const hero = titles[0];
  const rows = [
    { name: "Recently updated", list: titles.slice(0, 12) },
    { name: "Movies", list: titles.filter((t) => t.content_type === "movie") },
    { name: "Donghua", list: titles.filter((t) => t.content_type === "donghua") },
  ].filter((r) => r.list.length);
  return (
    <>
      <section className="relative isolate flex min-h-[70svh] flex-col justify-end overflow-hidden px-5 py-14 md:px-12">
        {hero?.banner && <img src={hero.banner} alt="" className="absolute inset-0 -z-20 size-full object-cover" />}
        <div className="absolute inset-0 -z-10 bg-linear-to-t from-ink via-ink/60 to-crimson/15" />
        {!hero?.banner && <span aria-hidden className="absolute -top-8 right-0 -z-10 text-[18rem] leading-none text-crimson/20 md:text-[30rem]">影</span>}
        <h1 className="max-w-3xl text-5xl font-extrabold md:text-7xl">{hero?.title ?? "The first titles are on their way"}</h1>
        <p className="mt-4 line-clamp-3 max-w-xl text-mist">{hero?.synopsis ?? "Licensed anime will appear here as soon as it is published."}</p>
        {hero && <Link href={`/anime/${hero.slug}`} className="mt-6 w-fit rounded-md bg-crimson px-6 py-3 font-bold hover:brightness-110">View episodes</Link>}
      </section>
      {rows.map((r) => (
        <section key={r.name} className="px-5 py-6 md:px-12"><h2 className="mb-4 text-2xl font-bold">{r.name}</h2><Posters titles={r.list} rail /></section>
      ))}
    </>
  );
}
