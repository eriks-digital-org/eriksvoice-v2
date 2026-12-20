/**
 * Settings that the voice service offers only in its own dashboard (for example "Filter
 * background speech" under Advanced → Automatic Speech Recognition) are not in its public API
 * documentation, so we can't name them. Instead the admin turns them on for one agent in the
 * dashboard, and we copy that agent's speech-recognition and turn blocks as they are and send
 * them with every agent we create or update.
 */

/** Turn settings the agent type controls (Admin → AI agents), never copied from another agent. */
const TYPE_TURN_KEYS = new Set(["turn_timeout", "turn_eagerness", "silence_end_call_timeout", "initial_wait_time", "mode"]);
/** Speech-recognition settings that belong to one agent (its own keywords). */
const OWN_ASR_KEYS = new Set(["keywords"]);

export type ProviderDefaults = {
  asr?: Record<string, unknown>;
  vad?: Record<string, unknown>;
  turn?: Record<string, unknown>;
  source_agent?: string;
  copied_at?: string;
};

const obj = (v: unknown): Record<string, unknown> | undefined =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : undefined;

const without = (o: Record<string, unknown> | undefined, keys: Set<string>) =>
  o ? Object.fromEntries(Object.entries(o).filter(([k, v]) => !keys.has(k) && v !== null && v !== undefined)) : undefined;

/** The parts of an agent's provider config that every agent should share. */
export function pickDefaults(conversationConfig: Record<string, unknown> | undefined): Pick<ProviderDefaults, "asr" | "vad" | "turn"> {
  const c = conversationConfig ?? {};
  const out: Pick<ProviderDefaults, "asr" | "vad" | "turn"> = {};
  const asr = without(obj(c.asr), OWN_ASR_KEYS);
  const vad = obj(c.vad);
  const turn = without(obj(c.turn), TYPE_TURN_KEYS);
  if (asr && Object.keys(asr).length) out.asr = asr;
  if (vad && Object.keys(vad).length) out.vad = vad;
  if (turn && Object.keys(turn).length) out.turn = turn;
  return out;
}
