import { describe, expect, it } from "vitest";
import { DEFAULT_WINDOW, meetingWindow, windowText } from "@/lib/calls/callback-time";
import { kindOfAction } from "@/lib/connection-state";
import { fitsWindow, freeSlots } from "@/lib/calltools/handlers";

describe("business and meeting hours", () => {
  it("default business hours are Sunday–Thursday 09:00–18:00", () => {
    expect(DEFAULT_WINDOW).toEqual({ days: [0, 1, 2, 3, 4], start_minute: 540, end_minute: 1080 });
    expect(windowText(DEFAULT_WINDOW)).toBe("א׳–ה׳ 09:00–18:00");
  });
  it("meeting hours fall back to the business hours until all three are set", () => {
    const business = { days: [0, 1, 2], start_minute: 480, end_minute: 1020 };
    expect(meetingWindow(null, business)).toBe(business);
    expect(meetingWindow({ meeting_days: [1], meeting_start_minute: 600, meeting_end_minute: null }, business)).toBe(business);
    expect(meetingWindow({ meeting_days: [], meeting_start_minute: 600, meeting_end_minute: 720 }, business)).toBe(business);
    expect(meetingWindow({ meeting_days: [1, 3], meeting_start_minute: 600, meeting_end_minute: 720 }, business)).toEqual({ days: [1, 3], start_minute: 600, end_minute: 720 });
  });
  it("only offers slots inside the meeting hours", () => {
    // Monday and Wednesday 10:00–12:00, 30-minute meetings
    const w = { days: [1, 3], start_minute: 600, end_minute: 720 };
    const now = new Date("2026-12-13T06:00:00Z"); // Sunday 08:00 Israel
    const slots = freeSlots({ from: now, days: 7, minutes: 30, window: w, busy: [], limit: 20, now });
    expect(slots.length).toBe(8); // 4 a day × 2 days
    for (const s of slots) expect(fitsWindow(s, 30, w)).toBe(true);
    // Monday 11:30 fits, 11:45 runs past 12:00
    expect(fitsWindow(new Date("2026-12-14T09:30:00Z"), 30, w)).toBe(true);
    expect(fitsWindow(new Date("2026-12-14T09:45:00Z"), 30, w)).toBe(false);
  });
});

describe("disconnected connections", () => {
  it("maps Activepieces actions to their connection", () => {
    expect(kindOfAction("gmail_send")).toBe("gmail");
    expect(kindOfAction("calendar_create")).toBe("google_calendar");
    expect(kindOfAction("drive_save")).toBe("google_drive");
    expect(kindOfAction("sheets_append")).toBeNull();
  });
});
