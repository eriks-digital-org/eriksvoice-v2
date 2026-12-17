import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

type Db = ReturnType<typeof createAdminClient>;

/** Whether the admin disconnected this connection of the client (and nobody connected it again). */
export async function isDisconnected(db: Db, clientId: string, kind: string): Promise<boolean> {
  const { data } = await db.from("connections").select("status, disconnected_at").eq("client_id", clientId).eq("kind", kind).maybeSingle();
  const row = data as { status?: string; disconnected_at?: string | null } | null;
  return Boolean(row?.disconnected_at) && row?.status === "off";
}

/** The connection an Activepieces action name belongs to (gmail_send → gmail), if any. */
export function kindOfAction(action: string): string | null {
  const a = action.trim().toLowerCase();
  if (a.startsWith("gmail")) return "gmail";
  if (a.startsWith("calendar")) return "google_calendar";
  if (a.startsWith("drive")) return "google_drive";
  return null;
}
