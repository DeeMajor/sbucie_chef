import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let cached: SupabaseClient | null = null;

export function supabaseAdmin(): SupabaseClient {
  if (cached) return cached;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Supabase env vars missing");
  cached = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return cached;
}

export type EventRow = {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  starts_at: string;
  ends_at: string | null;
  venue: string | null;
  price_cents: number;
  currency: string;
  capacity: number;
  active: boolean;
  dev_fee_bps: number;
};

export type InventoryRow = {
  id: string;
  slug: string;
  capacity: number;
  sold: number;
  remaining: number;
};

export async function getEventBySlug(slug: string): Promise<EventRow | null> {
  const { data, error } = await supabaseAdmin()
    .from("events")
    .select("*")
    .eq("slug", slug)
    .eq("active", true)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function getInventory(slug: string): Promise<InventoryRow | null> {
  const { data, error } = await supabaseAdmin()
    .from("event_inventory")
    .select("*")
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw error;
  return data;
}
