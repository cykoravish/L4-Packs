-- Discord layout 3 (client, 22 Dec: docs/client-discord-revision-plan.txt).
--
-- 1. Website se Discord ke naye roles: staff ka title (Moderator / Creator Manager) aur creator ka plan (Paid / Volunteer).
--    Owner user page pe chunta hai. Owner, Server Manager, Administrator roles bot kabhi nahi deta (bot ke upar rehte hain).
ALTER TABLE users ADD COLUMN discord_title TEXT NOT NULL DEFAULT 'moderator' CHECK (discord_title IN ('moderator', 'creator-manager'));
ALTER TABLE users ADD COLUMN creator_plan TEXT NOT NULL DEFAULT 'volunteer' CHECK (creator_plan IN ('volunteer', 'paid'));

-- 2. Staff commands ka record (/ban, /warn, /purge, /lockdown…): /warnings, /modlogs aur #mod-log isi se.
--    status 'pending' = confirm button ka intezaar (5 min), 'done' = ho gaya, 'cancelled'. FK nahi: Discord ke log
--    website account ke bina bhi ho sakte hain (target ka account na ho), aur record hamesha bacha rehta hai.
CREATE TABLE mod_cases (
  id            INTEGER PRIMARY KEY,
  guild_id      TEXT NOT NULL,
  action        TEXT NOT NULL,
  target_id     TEXT NOT NULL DEFAULT '',
  target_name   TEXT NOT NULL DEFAULT '',
  moderator_id  TEXT NOT NULL,
  moderator     TEXT NOT NULL DEFAULT '',
  reason        TEXT NOT NULL DEFAULT '',
  -- Command ki baaki details (timeout ke minute, purge ki ginti, announce ka text…) JSON mein
  payload       TEXT NOT NULL DEFAULT '{}',
  status        TEXT NOT NULL DEFAULT 'done' CHECK (status IN ('pending', 'done', 'cancelled')),
  -- clearwarn ke baad warning gini nahi jaati, par record rehta hai
  cleared       INTEGER NOT NULL DEFAULT 0 CHECK (cleared IN (0, 1)),
  created_at    TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
) STRICT;

CREATE INDEX mod_cases_target ON mod_cases (guild_id, target_id, created_at);
CREATE INDEX mod_cases_recent ON mod_cases (created_at);
