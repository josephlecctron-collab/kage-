import Link from "next/link";
import { Posters } from "@/components/posters";
import { getTitles } from "@/lib/catalog";

export const dynamic = "force-dynamic";

export default async function Home() {
  const titles = await getTitles();
  const hero = titles[0];
  return (
    <>
      <section className="flex min-h-[60vh] flex-col justify-end bg-linear-to-br from-slate via-ink to-crimson/25 px-5 py-14 md:px-12">
        <h1 className="max-w-3xl text-5xl font-extrabold md:text-7xl">{hero?.title ?? "The first titles are on their way"}</h1>
        <p className="mt-4 line-clamp-3 max-w-xl text-mist">{hero?.synopsis ?? "Licensed anime will appear here as soon as it is published."}</p>
        {hero && <Link href={`/anime/${hero.slug}`} className="mt-6 w-fit rounded-md bg-crimson px-6 py-3 font-bold">View episodes</Link>}
      </section>
      {titles.length > 0 && (
        <section className="px-5 py-12 md:px-12"><h2 className="mb-5 text-2xl font-bold">Recently updated</h2><Posters titles={titles.slice(0, 12)} /></section>
      )}
    </>
  );
}
