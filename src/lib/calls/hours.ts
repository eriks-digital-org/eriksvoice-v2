import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { DEFAULT_WINDOW, meetingWindow, type CallWindow } from "./callback-time";

type Db = ReturnType<typeof createAdminClient>;

/**
 * The business's hours: when follow-ups may go out (dialer retries and lists, call-backs,
 * automations "in business hours"). Set in the dialer settings, otherwise Sunday–Thursday 09:00–18:00.
 */
export async function windowOf(db: Db, clientId: string): Promise<CallWindow> {
  const { data } = await db.from("dialer_settings").select("days, start_minute, end_minute").eq("client_id", clientId).maybeSingle();
  return data ? { days: data.days as number[], start_minute: data.start_minute as number, end_minute: data.end_minute as number } : DEFAULT_WINDOW;
}

/** The hours in which the agent may book meetings: the business's meeting hours, else its business hours. */
export async function meetingWindowOf(db: Db, clientId: string): Promise<CallWindow> {
  const [{ data }, business] = await Promise.all([
    db.from("clients").select("meeting_days, meeting_start_minute, meeting_end_minute").eq("id", clientId).maybeSingle(),
    windowOf(db, clientId),
  ]);
  return meetingWindow(data as Parameters<typeof meetingWindow>[0], business);
}
