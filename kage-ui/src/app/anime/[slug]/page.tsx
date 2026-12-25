import { notFound } from "next/navigation";
import { db, getTitles } from "@/lib/catalog";

export default async function Anime({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [title] = await getTitles({ slug });
  if (!title) notFound();
  const { data: episodes, error } = await db()!.from("episodes").select("*").eq("anime_id", title.id).eq("status", "published").order("episode_number");
  if (error) throw new Error(error.message);
  const { data: seasons } = await db()!.from("anime_seasons").select("*").eq("anime_id", title.id).order("season_number");
  const groups = [...(seasons ?? []).map((s) => ({ id: s.id as string | null, name: s.title ?? `Season ${s.season_number}` })), { id: null, name: "Episodes" }];
  return (
    <article className="px-5 py-8 md:px-12">
      {title.banner && <img src={title.banner} alt="" className="-mx-5 -mt-8 mb-6 h-56 w-[calc(100%+2.5rem)] max-w-none object-cover md:-mx-12 md:h-96 md:w-[calc(100%+6rem)]" />}
      <div className="flex flex-col gap-6 sm:flex-row">
        {title.poster && <img src={title.poster} alt="" className="w-40 self-start rounded-md" />}
        <div>
          <h1 className="text-4xl font-extrabold md:text-6xl">{title.title}</h1>
          <p className="mt-3 text-mist">{[title.release_year, title.age_rating].filter(Boolean).join(", ")}</p>
          <ul className="mt-3 flex flex-wrap gap-2">{title.genres.map((g) => <li key={g} className="rounded-full bg-slate px-3 py-1 text-sm">{g}</li>)}</ul>
          <p className="mt-5 max-w-2xl">{title.synopsis}</p>
        </div>
      </div>
      {episodes.length === 0 && <p className="mt-10 text-mist">No episodes are available yet.</p>}
      {groups.map((g) => {
        const list = episodes.filter((e) => e.season_id === g.id);
        return list.length > 0 && (
          <section key={g.id ?? "none"} className="mt-10">
            <h2 className="mb-3 text-2xl font-bold">{g.name}</h2>
            <ol className="max-w-3xl divide-y divide-white/10">
              {list.map((e) => <li key={e.id} className="flex gap-4 py-4"><span className="w-10 text-mist">{Number(e.episode_number)}</span>{e.title}</li>)}
            </ol>
          </section>
        );
      })}
    </article>
  );
}
