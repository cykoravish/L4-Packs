-- 0018: creator analytics ki neev (client, 17 Dec). Views + downloads har pack / kit item ke liye, din ke hisaab se,
-- aur har download ki apni row, taaki baad mein "har 1000 valid downloads" pe creator ko paisa diya ja sake.
-- Views Phase 4 se gine jaate hain (public pages), downloads Phase 5 se (download page). Tab tak sab 0.
-- Din IST mein ('YYYY-MM-DD'), queries/stats.ts `statsDay()` deta hai.

-- Din ka total: kitne downloads, unme se kitne valid (rules: lib/stats-rules.ts)
ALTER TABLE pack_downloads ADD COLUMN valid INTEGER NOT NULL DEFAULT 0 CHECK (valid >= 0);
ALTER TABLE resource_downloads ADD COLUMN valid INTEGER NOT NULL DEFAULT 0 CHECK (valid >= 0);

CREATE TABLE pack_views (
  pack_id INTEGER NOT NULL REFERENCES packs (id) ON DELETE CASCADE,
  day     TEXT NOT NULL,
  views   INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (pack_id, day),
  CONSTRAINT pack_views_positive CHECK (views >= 0)
) STRICT;

CREATE TABLE resource_views (
  resource_id INTEGER NOT NULL REFERENCES resources (id) ON DELETE CASCADE,
  day         TEXT NOT NULL,
  views       INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (resource_id, day),
  CONSTRAINT resource_views_positive CHECK (views >= 0)
) STRICT;

-- Har download ki ek row. Item delete ho jaaye tab bhi rehti hai (item_id pe FK nahi): creator ki kamai ka hisaab
-- isi se banega. creator_id = download ke waqt uploader. reason = valid kyun nahi (valid = 1 ho toh NULL).
-- Rules badle toh yahin se dobara gin sakte hain, isliye IP ka sirf hash (asli IP kabhi save nahi hota).
CREATE TABLE download_events (
  id         INTEGER PRIMARY KEY,
  item_kind  TEXT NOT NULL CHECK (item_kind IN ('pack', 'resource')),
  item_id    INTEGER NOT NULL,
  creator_id TEXT REFERENCES users (id) ON DELETE SET NULL,
  user_id    TEXT REFERENCES users (id) ON DELETE SET NULL,
  -- Chune hue clips ka ZIP / ek clip: kitne clips. NULL = poora pack
  clips      INTEGER CHECK (clips > 0),
  ip_hash    TEXT NOT NULL,
  valid      INTEGER NOT NULL CHECK (valid IN (0, 1)),
  reason     TEXT CHECK (reason IN ('own', 'repeat', 'ip-limit', 'not-active')),
  day        TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT download_events_reason CHECK ((valid = 1) = (reason IS NULL))
) STRICT;

CREATE INDEX pack_views_day_idx          ON pack_views (day);
CREATE INDEX resource_views_day_idx      ON resource_views (day);
CREATE INDEX download_events_creator_idx ON download_events (creator_id, day);
CREATE INDEX download_events_user_idx    ON download_events (item_kind, item_id, user_id) WHERE valid = 1;
CREATE INDEX download_events_ip_idx      ON download_events (item_kind, item_id, ip_hash, created_at) WHERE valid = 1;
