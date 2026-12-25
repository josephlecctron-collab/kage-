import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

export function db() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  return url && key ? createClient<Database>(url, key, { auth: { persistSession: false } }) : null;
}

export type Title = Database["public"]["Tables"]["anime_titles"]["Row"] & { poster: string | null };

/** Published titles only (also enforced by RLS). Throws on query failure. */
export async function getTitles({ q = "", slug = "" } = {}): Promise<Title[]> {
  const client = db();
  if (!client) return [];
  let query = client.from("anime_titles").select("*").eq("status", "published").order("updated_at", { ascending: false }).limit(48);
  if (slug) query = query.eq("slug", slug);
  const term = q.replace(/[,()"\\%_*]/g, " ").trim().slice(0, 80);
  if (term) query = query.or(["title", "title_english", "title_native"].map((c) => `${c}.ilike.%${term}%`).join(","));
  const { data, error } = await query;
  if (error) throw new Error(error.message);

  const ids = data.flatMap((t) => (t.poster_asset_id ? [t.poster_asset_id] : []));
  const assets = ids.length ? (await client.from("media_assets").select("*").in("id", ids)).data ?? [] : [];
  return data.map((t) => {
    const a = assets.find((x) => x.id === t.poster_asset_id);
    const poster = a?.external_url ?? (a?.bucket_name && a.object_path ? client.storage.from(a.bucket_name).getPublicUrl(a.object_path).data.publicUrl : null);
    return { ...t, poster };
  });
}
