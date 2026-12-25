"use client";
export default function Error({ reset }: { reset: () => void }) {
  return <div className="p-12"><p>The catalog could not be loaded.</p><button onClick={reset} className="mt-4 rounded-md bg-crimson px-5 py-2">Try again</button></div>;
}
