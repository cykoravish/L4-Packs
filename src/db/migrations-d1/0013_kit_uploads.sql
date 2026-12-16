-- Phase 2 step 4: creator kit ke asli uploads (music, SFX, voice lines, pictures, tutorials).
-- `resources` ko packs (0012) jaise status / approval / trash wale columns milte hain.

-- Music ke genres, SFX ke folders, tutorials ke apps: code mein nahi, DB mein, taaki panel se naya jud sake
CREATE TABLE kit_groups (
  kind       TEXT NOT NULL,
  id         TEXT NOT NULL,
  label      TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (kind, id),
  CONSTRAINT kit_groups_kind_valid CHECK (kind IN ('music', 'sfx', 'tutorial')),
  CONSTRAINT kit_groups_id_format  CHECK (id <> '' AND id NOT GLOB '*[^a-z0-9-]*')
) STRICT;

INSERT INTO kit_groups (kind, id, label, sort_order) VALUES
  ('music', 'phonk', 'Phonk', 1),
  ('music', 'funk', 'Funk', 2),
  ('music', 'aesthetic', 'Aesthetic', 3),
  ('music', 'slowed', 'Slowed', 4),
  ('music', 'sped-up', 'Sped up', 5),
  ('music', 'film', 'Film', 6),
  ('music', 'hardstyle', 'Hardstyle', 7),
  ('music', 'edit-audio', 'Edit audio', 8),
  ('sfx', 'whooshes', 'Whooshes', 1),
  ('sfx', 'impacts', 'Impacts', 2),
  ('sfx', 'risers', 'Risers', 3),
  ('sfx', 'transitions', 'Transitions', 4),
  ('sfx', 'anime', 'Anime SFX', 5),
  ('sfx', 'ambience', 'Ambience', 6),
  ('tutorial', 'after-effects', 'After Effects', 1),
  ('tutorial', 'capcut', 'CapCut', 2),
  ('tutorial', 'alight-motion', 'Alight Motion', 3),
  ('tutorial', 'premiere-pro', 'Premiere Pro', 4),
  ('tutorial', 'davinci-resolve', 'DaVinci Resolve', 5);

CREATE TABLE resources_new (
  id               INTEGER PRIMARY KEY,
  kind             TEXT NOT NULL,
  title            TEXT NOT NULL,
  -- Music: artist. Tutorial: YouTube channel
  artist           TEXT,
  -- Music: genre, SFX: folder, tutorial: app (kit_groups)
  group_id         TEXT,
  -- Tutorial: beginner / intermediate / advanced
  level            TEXT,
  -- Picture: still (chaudi) / wallpaper (khadi), aur asli size pixels mein
  picture_type     TEXT,
  width            INTEGER,
  height           INTEGER,
  source_id        INTEGER REFERENCES sources (id) ON DELETE RESTRICT,
  character_id     INTEGER REFERENCES characters (id) ON DELETE RESTRICT,
  -- Creator ka likha naya naam: characters mein tabhi judta hai jab owner approve kare
  new_character    TEXT,
  -- REAL: kai SFX ek second se chhote hote hain
  duration_seconds REAL,
  -- Audio ki asli waveform: 0-100 ke numbers ka JSON array (browser upload ke waqt nikalta hai)
  peaks            TEXT,
  size_bytes       INTEGER,
  credit           TEXT NOT NULL DEFAULT '',
  -- Picture / tutorial ka preview
  image_url        TEXT,
  host             TEXT NOT NULL DEFAULT 'r2',
  file_key         TEXT UNIQUE,
  external_url     TEXT,
  status           TEXT NOT NULL DEFAULT 'draft',
  reject_reason    TEXT,
  duplicate_ok     INTEGER NOT NULL DEFAULT 0,
  duplicate_note   TEXT,
  -- NULL = demo rows (ya account delete ho gaya)
  uploaded_by      TEXT REFERENCES users (id) ON DELETE SET NULL,
  published_at     TEXT,
  created_at       TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  deleted_at       TEXT,
  FOREIGN KEY (kind, group_id) REFERENCES kit_groups (kind, id) ON DELETE RESTRICT,
  CONSTRAINT resources_status_valid  CHECK (status IN ('draft', 'pending', 'rejected', 'published', 'hidden')),
  CONSTRAINT resources_numbers_valid CHECK (duration_seconds >= 0 AND size_bytes >= 0 AND width > 0 AND height > 0),
  CONSTRAINT resources_duplicate_bool CHECK (duplicate_ok IN (0, 1)),
  CONSTRAINT resources_one_character CHECK (character_id IS NULL OR new_character IS NULL),
  -- Har kind ke zaroori fields. IS NOT NULL / COALESCE: NULL pe CHECK chup-chaap paas ho jaata hai
  CONSTRAINT resources_kind_fields CHECK (
    (kind = 'music' AND group_id IS NOT NULL AND artist IS NOT NULL)
    OR (kind = 'sfx' AND group_id IS NOT NULL)
    OR (kind = 'voice-line' AND group_id IS NULL AND source_id IS NOT NULL)
    OR (kind = 'picture' AND group_id IS NULL AND COALESCE(picture_type, '') IN ('still', 'wallpaper') AND image_url IS NOT NULL)
    OR (kind = 'tutorial' AND group_id IS NOT NULL AND COALESCE(level, '') IN ('beginner', 'intermediate', 'advanced') AND image_url IS NOT NULL)
  ),
  CONSTRAINT resources_host_target CHECK (
    (host = 'r2' AND kind <> 'tutorial' AND file_key IS NOT NULL AND external_url IS NULL)
    OR (host IN ('mega', 'drive') AND kind <> 'tutorial' AND external_url IS NOT NULL AND file_key IS NULL)
    OR (host = 'youtube' AND kind = 'tutorial' AND external_url IS NOT NULL AND file_key IS NULL)
  )
) STRICT;

CREATE TABLE resource_downloads_new (
  resource_id INTEGER NOT NULL REFERENCES resources_new (id) ON DELETE CASCADE,
  day         TEXT NOT NULL DEFAULT (date('now')),
  downloads   INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (resource_id, day),
  CONSTRAINT resource_downloads_positive CHECK (downloads >= 0)
) STRICT;

-- Purane demo genres / folders jo upar ki list mein na hon, unka group bhi ban jaaye (FK)
INSERT OR IGNORE INTO kit_groups (kind, id, label, sort_order)
SELECT DISTINCT kind, coalesce(music_kind, folder), coalesce(music_kind, folder), 99 FROM resources WHERE kind IN ('music', 'sfx');

INSERT INTO resources_new (id, kind, title, artist, group_id, source_id, character_id, duration_seconds, size_bytes, credit, image_url,
                           host, file_key, external_url, status, published_at, created_at, updated_at)
SELECT id, kind, title, CASE kind WHEN 'music' THEN coalesce(artist, '') ELSE artist END, CASE kind WHEN 'music' THEN music_kind WHEN 'sfx' THEN folder END,
       source_id, character_id, duration_seconds, size_bytes, credit, image_url, host, file_key, external_url, status, published_at, created_at, updated_at
FROM resources WHERE kind <> 'picture';

INSERT INTO resource_downloads_new (resource_id, day, downloads)
SELECT resource_id, day, downloads FROM resource_downloads WHERE resource_id IN (SELECT id FROM resources_new);

DROP TABLE resource_downloads;
DROP TABLE resources;
ALTER TABLE resources_new RENAME TO resources;
ALTER TABLE resource_downloads_new RENAME TO resource_downloads;

CREATE INDEX resources_kind_idx          ON resources (kind, status, published_at DESC);
CREATE INDEX resources_group_idx         ON resources (kind, group_id);
CREATE INDEX resources_source_id_idx     ON resources (source_id);
CREATE INDEX resources_character_idx     ON resources (character_id);
CREATE INDEX resources_uploaded_by_idx   ON resources (uploaded_by, created_at DESC);
-- Duplicate check: naam se, aur bilkul wahi file (size + crc32) dobara
CREATE INDEX resources_title_idx         ON resources (kind, title COLLATE NOCASE);
CREATE INDEX uploads_crc32_idx           ON uploads (crc32);
CREATE INDEX resource_downloads_day_idx  ON resource_downloads (day);
-- Ek YouTube video ek hi baar (trash / reject wale chhod ke)
CREATE UNIQUE INDEX resources_tutorial_idx ON resources (external_url)
  WHERE kind = 'tutorial' AND deleted_at IS NULL AND status <> 'rejected';
