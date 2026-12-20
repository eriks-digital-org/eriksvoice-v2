-- A call that was cut before it ended properly ("one sec, I'll be right back", the line dropped)
-- gets calls.outcome = 'unfinished' (text column, no constraint to change), and the agent calls
-- back to continue it. `reason` tells a requested call-back from such a continuation.
alter table public.callbacks
  add column if not exists reason text not null default 'requested'
  check (reason in ('requested', 'unfinished'));
