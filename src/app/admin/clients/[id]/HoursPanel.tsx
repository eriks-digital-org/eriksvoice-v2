"use client";

import { useActionState, useState } from "react";
import { Input } from "@/components/ui/input";
import { saveHoursAction, type HoursState } from "./hours-actions";

const DAYS = ["א׳", "ב׳", "ג׳", "ד׳", "ה׳", "ו׳", "ש׳"];
const time = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const inputCls = "h-12 rounded-2xl text-end text-[16px]";

export interface Hours {
  days: number[];
  start_minute: number;
  end_minute: number;
}

function HoursFields({ prefix, value, legend }: { prefix: string; value: Hours; legend: string }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <fieldset className="flex flex-wrap gap-2 sm:col-span-2">
        <legend className="mb-2 text-[15px] font-medium text-ink">{legend}</legend>
        {DAYS.map((d, i) => (
          <label key={d} className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-full bg-muted/60 px-3 text-[15px] has-[:checked]:bg-ink has-[:checked]:text-white">
            <input type="checkbox" name={`${prefix}_days`} value={i} defaultChecked={value.days.includes(i)} className="sr-only" />
            {d}
          </label>
        ))}
      </fieldset>
      <label className="flex flex-col gap-1 text-[14px] text-ink-muted">
        משעה
        <Input name={`${prefix}_start`} type="time" defaultValue={time(value.start_minute)} dir="ltr" className={inputCls} />
      </label>
      <label className="flex flex-col gap-1 text-[14px] text-ink-muted">
        עד שעה
        <Input name={`${prefix}_end`} type="time" defaultValue={time(value.end_minute)} dir="ltr" className={inputCls} />
      </label>
    </div>
  );
}

/** Admin: the business's hours (follow-ups) and its meeting hours. */
export function HoursPanel({ clientId, work, meeting }: { clientId: string; work: Hours; meeting: Hours | null }) {
  const [state, action, pending] = useActionState<HoursState, FormData>(saveHoursAction, {});
  const [own, setOwn] = useState(Boolean(meeting));
  return (
    <form action={action} className="flex flex-col gap-6">
      <input type="hidden" name="client_id" value={clientId} />
      <div className="flex flex-col gap-2">
        <p className="text-[16px] font-medium text-ink">שעות הפעילות של העסק</p>
        <p className="text-[14px] text-ink-muted">
          רק בשעות האלה יוצאים פולואפים: ניסיונות חוזרים, חזרות שהלקוח ביקש, שיחות מרשימות, ואוטומציות שמוגדרות ל״שעות הפעילות״. ליד חדש מטופס, מקמפיין או מה־CRM מקבל שיחה מיד, בכל שעה. הלקוח יכול לשנות אותן גם ברשימת החיוג.
        </p>
        <HoursFields prefix="work" value={work} legend="ימי פעילות" />
      </div>
      <div className="flex flex-col gap-2">
        <p className="text-[16px] font-medium text-ink">שעות לקביעת פגישות</p>
        <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-muted/60 p-3">
          <input type="checkbox" name="meeting_own" checked={own} onChange={(e) => setOwn(e.target.checked)} className="mt-1 size-4 accent-[var(--violet)]" />
          <span className="min-w-0">
            <span className="block text-[16px] font-medium text-ink">שעות נפרדות לפגישות</span>
            <span className="block text-[13px] text-ink-muted">
              הסוכן מציע וקובע רק מועד שנמצא בשעות האלה וגם פנוי ביומן. כבוי = שעות הפעילות של העסק.
            </span>
          </span>
        </label>
        {own && <HoursFields prefix="meeting" value={meeting ?? work} legend="ימים לפגישות" />}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button disabled={pending} className="min-h-12 rounded-full bg-ink px-5 text-[15px] font-medium text-white disabled:opacity-60">
          {pending ? "שומר…" : "שמירת השעות"}
        </button>
        {state.error && <p className="text-[14px] text-destructive">{state.error}</p>}
        {state.ok && <p className="text-[14px] text-success">{state.ok}</p>}
      </div>
    </form>
  );
}
