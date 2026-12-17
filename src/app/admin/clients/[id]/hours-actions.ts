"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

export type HoursState = { error?: string; ok?: string };

const hm = (v: FormDataEntryValue | null) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(v ?? ""));
  return m && Number(m[1]) <= 24 && Number(m[2]) < 60 ? Math.min(1440, Number(m[1]) * 60 + Number(m[2])) : null;
};
const daysOf = (form: FormData, name: string) => [...new Set(form.getAll(name).map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort();

/**
 * A business's two kinds of hours:
 *  - business hours: when follow-ups go out (dialer retries and lists, call-backs, automations
 *    "in business hours"). Stored with the dialer settings, which the client also edits.
 *  - meeting hours: when the agent may book meetings. Empty = the business hours.
 */
export async function saveHoursAction(_: HoursState, form: FormData): Promise<HoursState> {
  await requireAdmin();
  const clientId = String(form.get("client_id"));
  if (!/^[0-9a-f-]{36}$/i.test(clientId)) return { error: "לקוח לא תקין" };

  const days = daysOf(form, "work_days");
  const start = hm(form.get("work_start"));
  const end = hm(form.get("work_end"));
  if (!days.length) return { error: "בוחרים לפחות יום פעילות אחד" };
  if (start === null || end === null || end <= start || start > 1439) return { error: "שעות הפעילות לא תקינות" };

  const own = form.get("meeting_own") === "on";
  let meeting: { meeting_days: number[] | null; meeting_start_minute: number | null; meeting_end_minute: number | null } = {
    meeting_days: null,
    meeting_start_minute: null,
    meeting_end_minute: null,
  };
  if (own) {
    const mDays = daysOf(form, "meeting_days");
    const mStart = hm(form.get("meeting_start"));
    const mEnd = hm(form.get("meeting_end"));
    if (!mDays.length) return { error: "בוחרים לפחות יום אחד לפגישות" };
    if (mStart === null || mEnd === null || mEnd <= mStart || mStart > 1439) return { error: "שעות הפגישות לא תקינות" };
    meeting = { meeting_days: mDays, meeting_start_minute: mStart, meeting_end_minute: mEnd };
  }

  const db = createAdminClient();
  const [{ error: e1 }, { error: e2 }] = await Promise.all([
    db.from("dialer_settings").upsert({ client_id: clientId, days, start_minute: start, end_minute: end }, { onConflict: "client_id" }),
    db.from("clients").update(meeting).eq("id", clientId),
  ]);
  if (e1 || e2) return { error: "השמירה נכשלה" };
  revalidatePath(`/admin/clients/${clientId}`);
  return { ok: "נשמר. השעות חלות מיד על החייגן, החזרות והפגישות." };
}
