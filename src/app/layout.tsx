import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "KAGE — Watch. Discover. Connect.",
  description: "A cinematic home for anime discovery, streaming, and community.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
