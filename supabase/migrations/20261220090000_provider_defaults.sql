-- Voice-service settings that exist only in the provider's dashboard (for example the
-- "Filter background speech" switch), copied from one agent and sent with every agent.
-- Shape: { "asr": {...}, "vad": {...}, "turn": {...}, "source_agent": "...", "copied_at": "..." }
alter table public.system_settings
  add column if not exists provider_defaults jsonb not null default '{}'::jsonb;
