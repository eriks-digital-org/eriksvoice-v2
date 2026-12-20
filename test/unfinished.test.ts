import { describe, expect, it } from "vitest";
import { continuationTime, isUnfinished, UNFINISHED_CALLBACK_MINUTES } from "@/lib/calls/callback-time";

// Always-open window, so the time is not moved into business hours.
const always = { days: [0, 1, 2, 3, 4, 5, 6], start_minute: 0, end_minute: 1440 };
const ended = new Date("2026-12-20T08:00:00Z");

describe("cut calls", () => {
  it("is not a continuation when the call ended properly", () => {
    expect(isUnfinished({ call_unfinished: false })).toBe(false);
    expect(continuationTime({ call_unfinished: false }, ended, always)).toBeNull();
  });

  it("calls back a few minutes later by default", () => {
    const due = continuationTime({ call_unfinished: true }, ended, always);
    expect(due?.getTime()).toBe(ended.getTime() + UNFINISHED_CALLBACK_MINUTES * 60_000);
  });

  it("uses the minutes the caller gave", () => {
    const due = continuationTime({ call_unfinished: "true", callback_in_minutes: 20 }, ended, always);
    expect(due?.getTime()).toBe(ended.getTime() + 20 * 60_000);
  });

  it("leaves an explicit call-back request to the call-back flow", () => {
    expect(continuationTime({ call_unfinished: true, callback_requested: true }, ended, always)).toBeNull();
  });
});

import { previousConversation } from "@/lib/calls/previous";

describe("previousConversation", () => {
  const now = Date.parse("2026-12-20T10:00:00Z");
  const call = {
    outcome: "unfinished",
    started_at: "2026-12-20T09:50:00Z",
    transcript: [
      { role: "agent", text: "איך נראה התהליך היום?" },
      { role: "user", text: "שנייה אני חוזר" },
    ],
  };
  it("gives the transcript of a recent cut call", () => {
    expect(previousConversation(call, now)).toBe("נציג: איך נראה התהליך היום?\nלקוח: שנייה אני חוזר");
  });
  it("is empty for a finished or old call", () => {
    expect(previousConversation({ ...call, outcome: "success" }, now)).toBe("");
    expect(previousConversation({ ...call, started_at: "2026-12-17T09:00:00Z" }, now)).toBe("");
  });
});
