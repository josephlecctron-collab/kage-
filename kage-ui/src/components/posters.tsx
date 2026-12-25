import Link from "next/link";
import type { Title } from "@/lib/catalog";

export function Posters({ titles, rail = false }: { titles: Title[]; rail?: boolean }) {
  return (
    <ul className={rail ? "flex snap-x gap-4 overflow-x-auto pb-3 *:w-36 *:shrink-0 *:snap-start md:*:w-48" : "grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6"}>
      {titles.map((t) => (
        <li key={t.id}>
          <Link href={`/anime/${t.slug}`} className="group block">
            <div className="aspect-[2/3] overflow-hidden rounded-md bg-slate">
              {!t.poster && <span className="grid size-full place-items-center p-3 text-center font-display text-mist">{t.title}</span>}
              {t.poster && <img src={t.poster} alt="" loading="lazy" className="size-full object-cover transition duration-300 group-hover:scale-105 motion-reduce:transition-none" />}
            </div>
            <p className="mt-2 line-clamp-2 font-medium">{t.title}</p>
            <p className="text-sm text-mist">{t.release_year}</p>
          </Link>
        </li>
      ))}
    </ul>
  );
}
