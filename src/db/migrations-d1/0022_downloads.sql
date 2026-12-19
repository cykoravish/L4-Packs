-- Phase 5: asli downloads.
-- Ek download request = ek "pass" (gateway ke baad milta hai). Uska id yahan, taaki wahi pass dobara use ho
-- (download beech mein ruka, phir se click) toh dobara gina na jaaye. Purani rows (Phase 4 tak koi nahi) NULL.
ALTER TABLE download_events ADD COLUMN pass_id TEXT;
CREATE UNIQUE INDEX download_events_pass_idx ON download_events (pass_id) WHERE pass_id IS NOT NULL;

-- Kaunse clips ("1-3,7"), history ka "Again" wahi clips dobara khole. NULL = poora pack / kit file.
ALTER TABLE download_events ADD COLUMN clip_list TEXT;

-- Free limit mein gina gaya? Pack download (free member) = 1. Kit file (music / SFX…) aur Premium = 0.
ALTER TABLE download_events ADD COLUMN free INTEGER NOT NULL DEFAULT 0 CHECK (free IN (0, 1));

-- "Is period mein kitne free downloads" + member ki download history: dono user + waqt se
CREATE INDEX download_events_history_idx ON download_events (user_id, created_at);

-- Pack page ka dil (Save). Pack delete ho toh save bhi jaaye.
CREATE TABLE saved_packs (
  user_id    TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  pack_id    INTEGER NOT NULL REFERENCES packs (id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, pack_id)
) STRICT;
CREATE INDEX saved_packs_user_idx ON saved_packs (user_id, created_at);

-- Owner kisi member ki downloads rok sakta hai (client spec §11 "manage download restrictions").
-- Alag table: users ko dobara banana nahi padta (better-auth ki tables saath judi hain).
CREATE TABLE download_blocks (
  user_id    TEXT PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  reason     TEXT NOT NULL DEFAULT '',
  blocked_by TEXT REFERENCES users (id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
) STRICT;
