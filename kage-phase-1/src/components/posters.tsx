import Link from "next/link";
import type { Title } from "@/lib/catalog";

export function Posters({ titles }: { titles: Title[] }) {
  return (
    <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
      {titles.map((t) => (
        <li key={t.id}>
          <Link href={`/anime/${t.slug}`} className="group block">
            <div className="aspect-[2/3] overflow-hidden rounded-md bg-slate">
              {t.poster && <img src={t.poster} alt="" loading="lazy" className="size-full object-cover group-hover:brightness-110" />}
            </div>
            <p className="mt-2 font-medium">{t.title}</p>
          </Link>
        </li>
      ))}
    </ul>
  );
}
