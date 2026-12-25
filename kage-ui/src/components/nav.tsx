"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function Nav() {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-20 flex justify-around border-t border-white/10 bg-ink/95 pb-[env(safe-area-inset-bottom)] md:static md:justify-start md:gap-6 md:border-0 md:bg-transparent">
      {[["/", "Home"], ["/discover", "Discover"]].map(([href, label]) => {
        const active = path === href;
        return <Link key={href} href={href} aria-current={active ? "page" : undefined} className={`border-b-2 py-4 md:py-1 ${active ? "border-crimson text-white" : "border-transparent text-mist hover:text-white"}`}>{label}</Link>;
      })}
    </nav>
  );
}
