-- Phase 6 step 3: sponsors. Client (19 Dec): site ke sponsor cards aur download gateway ke sponsors DO ALAG system,
-- dono admin panel se. Gateway pe video sponsor: countdown = video ki lambai, video khatam hone pe download khulta hai.

-- 1. uploads ki kind CHECK mein 'sponsor-video' (owner ka sponsor video, FILES bucket mein). CHECK badalne ke liye
--    table nayi banti hai; upload_parts uske saath (CASCADE se ud jaate), isliye dono copy.
CREATE TABLE uploads_new (
  id            TEXT PRIMARY KEY,
  user_id       TEXT REFERENCES users (id) ON DELETE SET NULL,
  kind          TEXT NOT NULL,
  name          TEXT NOT NULL,
  size_bytes    INTEGER NOT NULL,
  last_modified INTEGER NOT NULL DEFAULT 0,
  file_key      TEXT NOT NULL UNIQUE,
  r2_upload_id  TEXT NOT NULL,
  status        TEXT NOT NULL DEFAULT 'uploading',
  crc32         INTEGER,
  created_at    TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ready_at      TEXT,
  CONSTRAINT uploads_kind_valid   CHECK (kind IN ('pack-video', 'clip', 'music', 'sfx', 'voice-line', 'picture', 'sponsor-video')),
  CONSTRAINT uploads_status_valid CHECK (status IN ('uploading', 'ready', 'deleting')),
  CONSTRAINT uploads_size_valid   CHECK (size_bytes > 0)
) STRICT;
INSERT INTO uploads_new (id, user_id, kind, name, size_bytes, last_modified, file_key, r2_upload_id, status, crc32, created_at, ready_at)
  SELECT id, user_id, kind, name, size_bytes, last_modified, file_key, r2_upload_id, status, crc32, created_at, ready_at FROM uploads;

CREATE TABLE upload_parts_new (
  upload_id  TEXT NOT NULL REFERENCES uploads (id) ON DELETE CASCADE,
  part       INTEGER NOT NULL,
  etag       TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (upload_id, part)
) STRICT, WITHOUT ROWID;
INSERT INTO upload_parts_new (upload_id, part, etag, created_at) SELECT upload_id, part, etag, created_at FROM upload_parts;

DROP TABLE upload_parts;
DROP TABLE uploads;
ALTER TABLE uploads_new RENAME TO uploads;
ALTER TABLE upload_parts_new RENAME TO upload_parts;
CREATE INDEX uploads_user_idx   ON uploads (user_id, kind);
CREATE INDEX uploads_status_idx ON uploads (status, created_at);

-- 2. Site ke cards: title / pack page ki right rail (phone pe list ke neeche strip).
--    sponsor = bahar ka brand (image / video zaroori), banner = L4 ka apna (Premium, Discord, Advertise).
CREATE TABLE site_promos (
  id         INTEGER PRIMARY KEY,
  kind       TEXT NOT NULL,
  places     TEXT NOT NULL DEFAULT 'all',
  label      TEXT NOT NULL,
  title      TEXT NOT NULL,
  text       TEXT NOT NULL DEFAULT '',
  cta        TEXT NOT NULL,
  href       TEXT NOT NULL,
  -- /media/img/<uuid> (image-tools ke sizes)
  image      TEXT,
  -- FILES ki key (uploads, kind sponsor-video). Site pe /api/promo/video se chalta hai
  video_key  TEXT,
  -- Banner ka lime (Premium jaisa) look
  accent     INTEGER NOT NULL DEFAULT 0,
  enabled    INTEGER NOT NULL DEFAULT 1,
  sort       INTEGER NOT NULL DEFAULT 0,
  -- Sponsor ki muddat (IST din, dono shamil). NULL = koi had nahi
  starts_on  TEXT,
  ends_on    TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT site_promos_kind_valid   CHECK (kind IN ('sponsor', 'banner')),
  CONSTRAINT site_promos_places_valid CHECK (places IN ('all', 'source', 'pack')),
  CONSTRAINT site_promos_bools        CHECK (accent IN (0, 1) AND enabled IN (0, 1)),
  CONSTRAINT site_promos_media        CHECK (kind <> 'sponsor' OR image IS NOT NULL OR video_key IS NOT NULL),
  CONSTRAINT site_promos_dates        CHECK (starts_on IS NULL OR ends_on IS NULL OR starts_on <= ends_on)
) STRICT;
CREATE INDEX site_promos_order_idx ON site_promos (enabled, sort);

-- 3. Download gateway ke sponsors. Kai hon toh har download pe ek chuna jaata hai (weight ke hisaab se).
--    unlock 'video' = countdown video ki lambai (video_seconds), 'timer' = seconds (NULL = gateway settings wala).
CREATE TABLE gateway_sponsors (
  id            INTEGER PRIMARY KEY,
  name          TEXT NOT NULL,
  label         TEXT NOT NULL DEFAULT 'Sponsored',
  title         TEXT NOT NULL,
  text          TEXT NOT NULL DEFAULT '',
  cta           TEXT NOT NULL,
  href          TEXT NOT NULL,
  image         TEXT,
  video_key     TEXT,
  video_seconds INTEGER,
  unlock        TEXT NOT NULL DEFAULT 'timer',
  seconds       INTEGER,
  weight        INTEGER NOT NULL DEFAULT 1,
  enabled       INTEGER NOT NULL DEFAULT 1,
  starts_on     TEXT,
  ends_on       TEXT,
  created_at    TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT gateway_unlock_valid  CHECK (unlock IN ('video', 'timer')),
  CONSTRAINT gateway_video_unlock  CHECK (unlock <> 'video' OR (video_key IS NOT NULL AND video_seconds BETWEEN 1 AND 300)),
  CONSTRAINT gateway_numbers_valid CHECK (weight BETWEEN 1 AND 100 AND (seconds IS NULL OR seconds BETWEEN 3 AND 60)),
  CONSTRAINT gateway_enabled_bool  CHECK (enabled IN (0, 1)),
  CONSTRAINT gateway_dates         CHECK (starts_on IS NULL OR ends_on IS NULL OR starts_on <= ends_on)
) STRICT;

-- 4. Din ke views (dikha) + clicks. kind 'site' = site_promos, 'gateway' = gateway_sponsors.
--    Sponsor delete ho toh uski rows usi batch mein (queries/promos.ts).
CREATE TABLE promo_stats (
  kind     TEXT NOT NULL,
  promo_id INTEGER NOT NULL,
  day      TEXT NOT NULL,
  views    INTEGER NOT NULL DEFAULT 0,
  clicks   INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (kind, promo_id, day),
  CONSTRAINT promo_stats_kind_valid CHECK (kind IN ('site', 'gateway'))
) STRICT, WITHOUT ROWID;

-- 5. Ab tak jo mock cards site pe dikhte the, unki jagah L4 ke apne banners (client inhe badal / band kar sakta hai).
--    Gateway ka "Advertise with us" bhi: iske bina gateway band ho jaata (sponsor nahi = countdown nahi).
INSERT INTO site_promos (kind, label, title, text, cta, href, accent, sort) VALUES
  ('banner', 'L4 Premium', 'Unlimited downloads', 'Skip the wait, get every pack in one click, and grab new drops first.', 'See Premium', '/premium', 1, 1),
  ('banner', 'Community', 'Join the L4 Discord', 'New drops, pack requests and feedback on your edits.', 'Join the server', '/support#discord', 0, 2),
  ('banner', 'Advertise', 'Your brand, in front of editors', 'Image or video, your link, and tracked clicks. Shown next to every pack list.', 'Advertise with us', '/advertise', 0, 3);

INSERT INTO gateway_sponsors (name, label, title, text, cta, href) VALUES
  ('L4 house ad', 'L4Packs', 'Your brand here, seen on every download',
   'Sponsors keep every pack free. Your image or video shows here for a few seconds while the download gets ready.', 'Advertise with us', '/advertise');
