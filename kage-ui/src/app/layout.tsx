import type { Metadata } from "next";
import Link from "next/link";
import { Nav } from "@/components/nav";
import "./globals.css";

export const metadata: Metadata = { title: "KAGE", description: "Anime streaming and discovery." };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <head><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,700;12..96,800&family=Figtree:wght@400;500;700&display=swap" /></head>
      <body>
        <header className="sticky top-0 z-10 flex items-center gap-8 bg-ink px-5 py-3 md:px-12">
          <Link href="/" className="font-display text-2xl font-extrabold">KAGE <span className="text-crimson" aria-hidden>影</span></Link>
          <Nav />
          <form action="/discover" role="search" className="ml-auto">
            <input name="q" type="search" aria-label="Search anime" placeholder="Search anime" className="w-40 rounded-full bg-slate px-4 py-2 text-sm md:w-64" />
          </form>
        </header>
        <main className="min-h-[75vh]">{children}</main>
        <footer className="px-5 pt-8 pb-24 text-sm text-mist md:px-12 md:pb-8">KAGE streams only licensed content.</footer>
      </body>
    </html>
  );
}
