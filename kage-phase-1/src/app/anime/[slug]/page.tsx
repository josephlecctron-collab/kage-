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
      <h1 className="text-5xl font-extrabold">{title.title}</h1>
      <p className="mt-3 text-mist">{[title.release_year, title.age_rating, ...title.genres].filter(Boolean).join(", ")}</p>
      <p className="mt-5 max-w-2xl">{title.synopsis}</p>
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
