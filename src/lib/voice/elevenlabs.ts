import "server-only";
import { getSecret } from "@/lib/providers/secrets";

/**
 * ElevenLabs Conversational AI, behind a small provider surface (see provider.ts).
 * Endpoints: /v1/convai/agents, /v1/convai/knowledge-base, /v2/voices, /v1/convai/llm/list.
 */
const ROOT = "https://api.elevenlabs.io";

export class VoiceProviderError extends Error {
  constructor(
    message: string,
    readonly status = 0,
  ) {
    super(message);
  }
}

export const isVoiceConfigured = async () => Boolean(await getSecret("elevenlabs_api_key"));

async function key() {
  const k = await getSecret("elevenlabs_api_key");
  if (!k) throw new VoiceProviderError("שירות הקול עוד לא מחובר. מגדירים מפתח בהגדרות ← ספקים.");
  return k;
}

/** One Hebrew sentence for a provider failure. */
function explain(status: number, body: string): string {
  const lower = body.toLowerCase();
  if (lower.includes("expressive_tts_not_allowed")) return "מודל הדיבור שנבחר לא כלול בחבילה. v4 Turbo תומך בעברית.";
  if (lower.includes("missing_permissions")) {
    const perm = /permission[^"]*?\b([a-z_]+_(?:read|write))\b/.exec(lower)?.[1];
    return `למפתח ElevenLabs חסרה הרשאה${perm ? ` (${perm})` : ""}. ב־ElevenLabs ← API Keys עורכים את המפתח ומאפשרים Agents, Voices ו־Models.`;
  }
  if (lower.includes("live moderation"))
    return "הקול שנבחר מוגן אצל ElevenLabs (live moderation) ואי אפשר לשים אותו על סוכן. בוחרים קול אחר בניהול ← סוכני AI.";
  if (lower.includes("api key id")) return "הוזן מזהה המפתח ולא המפתח עצמו (שמתחיל ב־sk_).";
  if (status === 401) return `מפתח ElevenLabs נדחה: ${body.slice(0, 160)}`;
  if (status === 524 || status === 504) return "שירות הקול לא הספיק להשיב. נסו שוב.";
  if (status === 422) return `שירות הקול דחה את הבקשה: ${body.slice(0, 200)}`;
  return `שירות הקול החזיר שגיאה (${status}): ${body.slice(0, 200)}`;
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(ROOT + path, {
    ...init,
    headers: { "xi-api-key": await key(), "Content-Type": "application/json", ...(init.headers ?? {}) },
    signal: AbortSignal.timeout(60_000),
    cache: "no-store",
  }).catch(() => null);
  if (!res) throw new VoiceProviderError("שירות הקול לא הגיב. נסו שוב.");
  const text = await res.text();
  if (!res.ok) throw new VoiceProviderError(explain(res.status, text), res.status);
  return (text ? JSON.parse(text) : {}) as T;
}

export interface Voice {
  id: string;
  name: string;
  /** e.g. "young · israeli" */
  description: string;
  previewUrl: string | null;
  gender: "female" | "male" | "";
  hebrew: boolean;
  /** "library" = a shared voice not yet in the account; it is added on first use. */
  source: "account" | "library";
  publicOwnerId?: string;
}

const isHe = (v?: string | null) => ["he", "hebrew", "iw"].includes((v ?? "").toLowerCase());
const genderOf = (v?: string | null): Voice["gender"] => {
  const g = (v ?? "").toLowerCase();
  return g === "female" || g === "male" ? g : "";
};

/** Voices with live moderation can't be used on agents. */
const moderated = (v: { live_moderation_enabled?: boolean; safety_control?: string | null; sharing?: { live_moderation_enabled?: boolean } | null }) =>
  Boolean(v.live_moderation_enabled || v.sharing?.live_moderation_enabled || (v.safety_control && v.safety_control !== "NONE"));

/** Every voice in the account's library (premade and added). */
export async function listVoices(): Promise<Voice[]> {
  const out: Voice[] = [];
  let token: string | null = null;
  for (let page = 0; page < 20; page++) {
    const q = new URLSearchParams({ page_size: "100", include_total_count: "false", sort: "name", sort_direction: "asc" });
    if (token) q.set("next_page_token", token);
    const r = await call<{
      voices: {
        voice_id: string;
        name: string;
        labels?: Record<string, string>;
        preview_url?: string | null;
        verified_languages?: { language?: string; preview_url?: string | null }[] | null;
        live_moderation_enabled?: boolean;
        safety_control?: string | null;
        sharing?: { live_moderation_enabled?: boolean } | null;
      }[];
      has_more: boolean;
      next_page_token: string | null;
    }>(`/v2/voices?${q}`);
    for (const v of r.voices) {
      if (moderated(v)) continue; // the voice service refuses these on agents
      const l = v.labels ?? {};
      const he = (v.verified_languages ?? []).find((x) => isHe(x.language));
      out.push({
        id: v.voice_id,
        name: v.name,
        description: [l.age, l.accent, l.descriptive].filter(Boolean).join(" · "),
        previewUrl: he?.preview_url || v.preview_url || null,
        gender: genderOf(l.gender),
        hebrew: Boolean(he) || isHe(l.language),
        source: "account",
      });
    }
    if (!r.has_more || !r.next_page_token) break;
    token = r.next_page_token;
  }
  return out;
}

/** Hebrew voices from the public voice library (up to ~300). */
export async function listHebrewLibraryVoices(): Promise<Voice[]> {
  const out: Voice[] = [];
  for (let page = 0; page < 3; page++) {
    const q = new URLSearchParams({ language: "he", page_size: "100", page: String(page) });
    const r = await call<{
      voices: {
        voice_id: string;
        public_owner_id: string;
        name: string;
        gender?: string;
        age?: string;
        accent?: string;
        descriptive?: string;
        preview_url?: string | null;
        live_moderation_enabled?: boolean;
      }[];
      has_more: boolean;
    }>(`/v1/shared-voices?${q}`);
    for (const v of r.voices) {
      if (v.live_moderation_enabled) continue;
      out.push({
        id: v.voice_id,
        name: v.name,
        description: [v.age, v.accent, v.descriptive].filter(Boolean).join(" · "),
        previewUrl: v.preview_url ?? null,
        gender: genderOf(v.gender),
        hebrew: true,
        source: "library",
        publicOwnerId: v.public_owner_id,
      });
    }
    if (!r.has_more) break;
  }
  return out;
}

/** Adds a shared library voice to the account; returns the account's voice id. */
export async function addLibraryVoice(publicOwnerId: string, voiceId: string, name: string): Promise<string> {
  const r = await call<{ voice_id: string }>(
    `/v1/voices/add/${encodeURIComponent(publicOwnerId)}/${encodeURIComponent(voiceId)}`,
    { method: "POST", body: JSON.stringify({ new_name: name }) },
  );
  return r.voice_id;
}

/** Conversation models the account can use with agents. */
export async function listLlms(): Promise<string[]> {
  const r = await call<{ llms: { llm: string; is_checkpoint?: boolean }[] }>("/v1/convai/llm/list");
  return r.llms.filter((m) => !m.is_checkpoint).map((m) => m.llm);
}

export interface KnowledgeRef {
  id: string;
  name: string;
}

export interface AgentConfig {
  name: string;
  prompt: string;
  firstMessage: string;
  language: string;
  llm: string;
  voiceId: string;
  ttsModel: string;
  /** Eleven Realtime model, or null for the custom pipeline (LLM + speech model). */
  realtimeModel: string | null;
  voiceSettings: { stability?: number; speed?: number; similarity_boost?: number };
  turn: { turn_timeout?: number; turn_eagerness?: string; silence_end_call_timeout?: number };
  /**
   * Speech-recognition and turn settings copied from an agent set up in the provider's dashboard
   * (see provider-defaults). Sent as they are; the type's own turn settings win over them.
   */
  providerDefaults?: { asr?: Record<string, unknown>; vad?: Record<string, unknown>; turn?: Record<string, unknown> };
  knowledge: KnowledgeRef[];
  tags: string[];
  /** Other agents of the same business this agent may hand the call over to. */
  transfers: { agentId: string; condition: string; message: string }[];
  /** Leave the transfer tool out of the request entirely (fallback if the provider rejects it). */
  omitTransferTool?: boolean;
  /** Fields the provider extracts from every call's transcript after it ends (analysis). */
  dataCollection?: Record<string, { type: "string" | "boolean" | "integer" | "number"; description: string }>;
  /** Pronunciation dictionaries in order (the business's own words, then the shared list). */
  pronunciation?: PronunciationLocator[];
  /** In-call tools (webhook tools at the provider), and the provider's own tools. Undefined = leave as is. */
  callTools?: {
    toolIds: string[];
    endCall: boolean;
    voicemail: boolean;
    /** E.164 of a person to transfer to, or null */
    transferPhone: string | null;
  };
}

export interface PronunciationLocator {
  pronunciation_dictionary_id: string;
  version_id: string;
}

function body(c: AgentConfig) {
  const prompt: Record<string, unknown> = {
    prompt: c.prompt,
    knowledge_base: c.knowledge.map((k) => ({ type: "text", id: k.id, name: k.name, usage_mode: "auto" })),
    rag: { enabled: c.knowledge.length > 0, embedding_model: "multilingual_e5_large_instruct" },
  };
  // In Realtime mode the provider manages the LLM and the speech model, so we don't send them.
  // NOTE: the documented param is `realtime_model`; its place under agent.prompt follows the
  // docs' managed-settings table and is verified against the live API.
  // In custom mode the field is left out, so a field name we got wrong can never break normal agents.
  // Hand-over to the business's other agents (the provider's transfer_to_agent system tool).
  // null removes it when no other agent is available.
  if (!c.omitTransferTool) prompt.built_in_tools = {
    transfer_to_agent: c.transfers.length
      ? {
          type: "system",
          name: "transfer_to_agent",
          description: "העברת השיחה לסוכן אחר של העסק כשהפונה צריך משהו שהוא מטפל בו",
          params: {
            system_tool_type: "transfer_to_agent",
            transfers: c.transfers.map((t) => ({
              agent_id: t.agentId,
              condition: t.condition,
              delay_ms: 600,
              transfer_message: t.message,
              // The receiving agent opens with its own (Hebrew) opening line. Without it, a Realtime
              // agent that joins mid-call has nothing to anchor on and can drift into another language.
              enable_transferred_agent_first_message: true,
            })),
          },
        }
      : null,
  };
  if (c.callTools) {
    prompt.tool_ids = c.callTools.toolIds;
    const builtIn = (prompt.built_in_tools ?? {}) as Record<string, unknown>;
    builtIn.end_call = c.callTools.endCall
      ? { type: "system", name: "end_call", description: "", params: { system_tool_type: "end_call" } }
      : null;
    builtIn.voicemail_detection = c.callTools.voicemail
      ? { type: "system", name: "voicemail_detection", description: "", params: { system_tool_type: "voicemail_detection", voicemail_message: null } }
      : null;
    builtIn.transfer_to_number = c.callTools.transferPhone
      ? {
          type: "system",
          name: "transfer_to_number",
          description: "העברת השיחה לנציג אנושי של העסק כשהלקוח מבקש לדבר עם אדם",
          params: {
            system_tool_type: "transfer_to_number",
            transfers: [
              {
                transfer_destination: { type: "phone", phone_number: c.callTools.transferPhone },
                condition: "הלקוח מבקש לדבר עם נציג אנושי, או שהבקשה שלו דורשת אדם",
                transfer_type: "conference",
              },
            ],
            enable_client_message: true,
          },
        }
      : null;
    prompt.built_in_tools = builtIn;
  }
  if (c.realtimeModel) prompt.realtime_model = c.realtimeModel;
  else if (c.llm) prompt.llm = c.llm;
  const tts: Record<string, unknown> = { ...(c.realtimeModel ? {} : { model_id: c.ttsModel }), ...c.voiceSettings };
  if (c.voiceId) tts.voice_id = c.voiceId;
  if (c.pronunciation?.length) tts.pronunciation_dictionary_locators = c.pronunciation;
  return {
    name: c.name,
    tags: c.tags,
    conversation_config: {
      agent: { first_message: c.firstMessage, language: c.language, prompt },
      tts,
      ...(c.providerDefaults?.asr ? { asr: c.providerDefaults.asr } : {}),
      ...(c.providerDefaults?.vad ? { vad: c.providerDefaults.vad } : {}),
      ...(() => {
        const turn = { ...(c.providerDefaults?.turn ?? {}), ...c.turn };
        return Object.keys(turn).length ? { turn } : {};
      })(),
    },
    ...(c.dataCollection ? { platform_settings: { data_collection: c.dataCollection } } : {}),
  };
}

/** One in-call webhook tool at the provider (shared by every agent; see lib/calltools). */
export interface WebhookToolConfig {
  type: "webhook";
  name: string;
  description: string;
  response_timeout_secs: number;
  api_schema: {
    url: string;
    method: "POST";
    request_headers: Record<string, string>;
    request_body_schema: {
      type: "object";
      description: string;
      required: string[];
      properties: Record<string, { type: string; description?: string; dynamic_variable?: string }>;
    };
  };
}

export async function createTool(config: WebhookToolConfig): Promise<string> {
  const r = await call<{ id: string }>("/v1/convai/tools", { method: "POST", body: JSON.stringify({ tool_config: config }) });
  return r.id;
}

export async function updateTool(id: string, config: WebhookToolConfig): Promise<void> {
  await call(`/v1/convai/tools/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify({ tool_config: config }) });
}

export async function createAgent(c: AgentConfig): Promise<string> {
  const r = await call<{ agent_id: string }>("/v1/convai/agents/create", { method: "POST", body: JSON.stringify(body(c)) });
  return r.agent_id;
}

/** The agent as the provider stores it (every field, including dashboard-only ones). */
export async function getAgent(id: string): Promise<{ conversation_config?: Record<string, unknown> }> {
  return call(`/v1/convai/agents/${encodeURIComponent(id)}`);
}

export async function updateAgent(id: string, c: AgentConfig): Promise<void> {
  await call(`/v1/convai/agents/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(body(c)) });
}

export async function deleteAgent(id: string): Promise<void> {
  try {
    await call(`/v1/convai/agents/${encodeURIComponent(id)}?force=true`, { method: "DELETE" });
  } catch (e) {
    if (!(e instanceof VoiceProviderError && e.status === 404)) throw e;
  }
}

/** Creates a pronunciation dictionary of alias rules ("say `alias` where the text has `string_to_replace`"). */
export async function createPronunciationDictionary(
  name: string,
  rules: { string_to_replace: string; alias: string }[],
): Promise<PronunciationLocator> {
  const r = await call<{ id: string; version_id: string }>("/v1/pronunciation-dictionaries/add-from-rules", {
    method: "POST",
    body: JSON.stringify({ name, rules: rules.map((x) => ({ type: "alias", ...x })) }),
  });
  return { pronunciation_dictionary_id: r.id, version_id: r.version_id };
}

/** Best effort: hides an old dictionary at the provider. */
export async function archivePronunciationDictionary(id: string): Promise<void> {
  await call(`/v1/pronunciation-dictionaries/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify({ archived: true }),
  }).catch(() => undefined);
}

export async function createKnowledgeText(name: string, text: string): Promise<string> {
  const r = await call<{ id: string }>("/v1/convai/knowledge-base/text", {
    method: "POST",
    body: JSON.stringify({ name, text }),
  });
  return r.id;
}

export async function deleteKnowledge(id: string): Promise<void> {
  try {
    await call(`/v1/convai/knowledge-base/${encodeURIComponent(id)}?force=true`, { method: "DELETE" });
  } catch (e) {
    if (!(e instanceof VoiceProviderError && e.status === 404)) throw e;
  }
}

/** Imports a Twilio number into the voice provider; returns the provider's phone id. */
export async function importTwilioNumber(n: { number: string; label: string; sid: string; token: string }): Promise<string> {
  const r = await call<{ phone_number_id: string }>("/v1/convai/phone-numbers", {
    method: "POST",
    body: JSON.stringify({ provider: "twilio", phone_number: n.number, label: n.label.slice(0, 60), sid: n.sid, token: n.token }),
  });
  return r.phone_number_id;
}

/** Which agent answers this number (null: nobody). */
export async function routeNumber(phoneId: string, agentId: string | null): Promise<void> {
  await call(`/v1/convai/phone-numbers/${encodeURIComponent(phoneId)}`, {
    method: "PATCH",
    body: JSON.stringify({ agent_id: agentId }),
  });
}

export async function deleteNumber(phoneId: string): Promise<void> {
  try {
    await call(`/v1/convai/phone-numbers/${encodeURIComponent(phoneId)}`, { method: "DELETE" });
  } catch (e) {
    if (!(e instanceof VoiceProviderError && e.status === 404)) throw e;
  }
}

/** An outbound call by an agent from one of its numbers. */
export async function outboundCall(o: {
  agentId: string;
  phoneId: string;
  to: string;
  variables?: Record<string, string>;
}): Promise<{ conversationId: string | null; callSid: string | null }> {
  const r = await call<{ success?: boolean; message?: string; conversation_id?: string | null; callSid?: string | null }>(
    "/v1/convai/twilio/outbound-call",
    {
      method: "POST",
      body: JSON.stringify({
        agent_id: o.agentId,
        agent_phone_number_id: o.phoneId,
        to_number: o.to,
        ...(o.variables ? { conversation_initiation_client_data: { dynamic_variables: o.variables } } : {}),
      }),
    },
  );
  if (r.success === false) throw new VoiceProviderError(`השיחה לא יצאה: ${r.message ?? ""}`.trim());
  return { conversationId: r.conversation_id ?? null, callSid: r.callSid ?? null };
}

// ---------------------------------------------------------------- conversations (calls)

export interface ProviderConversation {
  conversation_id: string;
  agent_id: string;
  status?: string;
  has_audio?: boolean;
  transcript?: { role: string; message: string | null; time_in_call_secs?: number }[];
  metadata?: {
    start_time_unix_secs?: number;
    call_duration_secs?: number;
    phone_call?: { direction?: string; agent_number?: string; external_number?: string } | null;
  };
  analysis?: {
    call_successful?: string;
    transcript_summary?: string;
    data_collection_results?: Record<string, { value?: unknown }>;
  } | null;
}

export async function getConversation(id: string): Promise<ProviderConversation> {
  return call<ProviderConversation>(`/v1/convai/conversations/${encodeURIComponent(id)}`);
}

/** Conversation ids of one agent, newest first, up to `limit`. */
export async function listConversationIds(agentId: string, limit = 100): Promise<string[]> {
  const ids: string[] = [];
  let cursor: string | null = null;
  do {
    const q = new URLSearchParams({ agent_id: agentId, page_size: "100" });
    if (cursor) q.set("cursor", cursor);
    const r: { conversations: { conversation_id: string }[]; has_more?: boolean; next_cursor?: string | null } = await call(
      `/v1/convai/conversations?${q}`,
    );
    ids.push(...r.conversations.map((c) => c.conversation_id));
    cursor = r.has_more ? (r.next_cursor ?? null) : null;
  } while (cursor && ids.length < limit);
  return ids.slice(0, limit);
}

/** The call recording (audio/mpeg), streamed straight from the provider. */
export async function conversationAudio(id: string): Promise<Response> {
  const res = await fetch(`${ROOT}/v1/convai/conversations/${encodeURIComponent(id)}/audio`, {
    headers: { "xi-api-key": await key() },
    signal: AbortSignal.timeout(60_000),
    cache: "no-store",
  });
  if (!res.ok) throw new VoiceProviderError(explain(res.status, await res.text()), res.status);
  return res;
}
