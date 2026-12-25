import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = { title: "KAGE", description: "Anime streaming and discovery." };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <head><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,700;12..96,800&family=Figtree:wght@400;500;700&display=swap" /></head>
      <body>
        <header className="flex items-center gap-8 px-5 py-4 md:px-12">
          <Link href="/" className="font-display text-2xl font-extrabold">KAGE <span className="text-crimson" aria-hidden>影</span></Link>
          <nav className="flex gap-6 text-mist">
            <Link href="/" className="hover:text-white">Home</Link>
            <Link href="/discover" className="hover:text-white">Discover</Link>
          </nav>
        </header>
        <main className="min-h-[75vh]">{children}</main>
        <footer className="px-5 py-8 text-sm text-mist md:px-12">KAGE streams only licensed content.</footer>
      </body>
    </html>
  );
}
