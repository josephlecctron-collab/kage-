import Link from "next/link";
export default function NotFound() {
  return <div className="p-12"><h1 className="text-3xl font-bold">This title isn’t available</h1><Link href="/discover" className="mt-4 inline-block underline">Browse Discover</Link></div>;
}
