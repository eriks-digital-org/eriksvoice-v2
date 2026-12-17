-- Business hours (follow-ups) and meeting hours are two separate settings.
--  * Business hours stay in dialer_settings (days, start_minute, end_minute): every follow-up
--    (dialer retries and lists, call-backs, automations "in business hours") goes out only then.
--    A new lead from a live source is called at once, at any hour. Default: Sun–Thu 09:00–18:00.
--  * Meeting hours are per business on clients. Empty = the business hours.
alter table public.dialer_settings alter column end_minute set default 1080;

alter table public.clients add column if not exists meeting_days smallint[];
alter table public.clients add column if not exists meeting_start_minute integer check (meeting_start_minute between 0 and 1439);
alter table public.clients add column if not exists meeting_end_minute integer check (meeting_end_minute between 1 and 1440);

-- The admin can disconnect a connection that was made. While disconnected_at is set (status off),
-- the tools and automations that use it stop instead of running with the old details.
alter table public.connections add column if not exists disconnected_at timestamptz;
