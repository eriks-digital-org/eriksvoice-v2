const CUT_CALL_MEMORY_HOURS = 48;
const CUT_CALL_MAX_CHARS = 3000;

/** The last call, as lines the agent can read ("נציג: … / לקוח: …"), when it was cut recently. */
export function previousConversation(
  call: { outcome?: unknown; started_at?: unknown; transcript?: unknown } | undefined,
  now = Date.now(),
): string {
  if (!call || call.outcome !== "unfinished") return "";
  const at = Date.parse(String(call.started_at ?? ""));
  if (!Number.isFinite(at) || now - at > CUT_CALL_MEMORY_HOURS * 3600_000) return "";
  const lines = ((call.transcript as { role?: string; text?: string }[] | null) ?? [])
    .filter((t) => t?.text?.trim())
    .map((t) => `${t.role === "agent" ? "נציג" : "לקוח"}: ${t.text!.trim()}`);
  const text = lines.join("\n");
  // Keep the end, where the call stopped.
  return text.length > CUT_CALL_MAX_CHARS ? `…${text.slice(-CUT_CALL_MAX_CHARS)}` : text;
}
