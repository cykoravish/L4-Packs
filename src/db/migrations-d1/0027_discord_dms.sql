-- Discord D4: request / application ka status badle toh member ko bot ka DM.
-- discord_dms = bhejne ki line (queue). Website ka action isi batch mein row daalta hai, cron (10 min) + admin
-- action ke baad bot bhejta hai. Discord band / DM band ho toh website ka kaam phir bhi poora rehta hai.

CREATE TABLE discord_dms (
  id         INTEGER PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  -- Kis cheez ke baare mein (ek hi cheez ke naye DM pe purana pending wala 'skipped')
  kind       TEXT NOT NULL,
  ref_id     INTEGER NOT NULL,
  -- Discord message JSON (content / embeds / buttons), banate waqt hi taiyaar
  body       TEXT NOT NULL,
  status     TEXT NOT NULL DEFAULT 'pending',
  attempts   INTEGER NOT NULL DEFAULT 0,
  error      TEXT,
  next_try   TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  -- Do run ek hi DM na bhejein: claim (uuid) + waqt
  claim      TEXT,
  claimed_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  sent_at    TEXT,
  CONSTRAINT dms_kind_valid   CHECK (kind IN ('request', 'application')),
  CONSTRAINT dms_status_valid CHECK (status IN ('pending', 'sent', 'failed', 'skipped'))
) STRICT;

CREATE INDEX dms_queue_idx ON discord_dms (status, next_try);
CREATE INDEX dms_ref_idx   ON discord_dms (kind, ref_id, user_id);

-- Member ki pasand: DM chahiye ya nahi (Account → Settings, ya DM ka "Stop these DMs" button).
-- Row na ho = DM on. dm_channel = Discord ka DM channel (har baar banane ki ek call bachti hai).
CREATE TABLE discord_prefs (
  user_id    TEXT PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  dms        INTEGER NOT NULL DEFAULT 1,
  dm_channel TEXT,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT prefs_dms_bool CHECK (dms IN (0, 1))
) STRICT;
