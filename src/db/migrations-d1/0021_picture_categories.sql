-- Client (18 Dec): "pictures shouldn't be limited to stills or wallpapers, users should be able to upload any kind of picture".
-- Ab pictures ki bhi categories hain (kit_groups, music ke genre / SFX ke folder jaisi): content manager form ke andar
-- nayi bana sakta hai. picture_type (still / wallpaper) hat gaya: purane pictures "Stills" / "Wallpapers" mein jaate hain.
-- Title (source) pictures ke liye pehle bhi optional tha DB mein; ab form mein bhi (render, texture ka koi title nahi hota).
--
-- Dono CHECK badalne hain, isliye kit_groups + resources nayi banti hain (tareeka 0013 / 0016 jaisa). resource_downloads
-- aur resource_views resources ke saath ud jaate (CASCADE), isliye woh bhi saath mein, rows copy hoti hain.

CREATE TABLE kit_groups_new (
  kind       TEXT NOT NULL,
  id         TEXT NOT NULL,
  label      TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (kind, id),
  CONSTRAINT kit_groups_kind_valid CHECK (kind IN ('music', 'sfx', 'picture', 'tutorial')),
  CONSTRAINT kit_groups_id_format  CHECK (id <> '' AND id NOT GLOB '*[^a-z0-9-]*')
) STRICT;

INSERT INTO kit_groups_new (kind, id, label, sort_order) SELECT kind, id, label, sort_order FROM kit_groups;
INSERT INTO kit_groups_new (kind, id, label, sort_order) VALUES
  ('picture', 'stills', 'Stills', 1),
  ('picture', 'wallpapers', 'Wallpapers', 2),
  ('picture', 'renders', 'PNG renders', 3),
  ('picture', 'overlays', 'Overlays', 4),
  ('picture', 'textures', 'Textures', 5),
  ('picture', 'backgrounds', 'Backgrounds', 6),
  ('picture', 'logos', 'Logos', 7);

CREATE TABLE resources_new (
  id                  INTEGER PRIMARY KEY,
  kind                TEXT NOT NULL,
  title               TEXT NOT NULL,
  -- Music: artist. Tutorial: YouTube channel
  artist              TEXT,
  -- Music: genre, SFX: folder, picture: category, tutorial: app (kit_groups)
  group_id            TEXT,
  -- Tutorial: beginner / intermediate / advanced
  level               TEXT,
  -- Picture ka asli size pixels mein (gallery isi se chaudi / khadi tay karti hai)
  width               INTEGER,
  height              INTEGER,
  source_id           INTEGER REFERENCES sources (id) ON DELETE RESTRICT,
  character_id        INTEGER REFERENCES characters (id) ON DELETE RESTRICT,
  -- Creator ka likha naya naam: characters mein tabhi judta hai jab owner approve kare
  new_character       TEXT,
  new_character_image TEXT,
  -- REAL: kai SFX ek second se chhote hote hain
  duration_seconds    REAL,
  -- Audio ki asli waveform: 0-100 ke numbers ka JSON array (browser upload ke waqt nikalta hai)
  peaks               TEXT,
  size_bytes          INTEGER,
  credit              TEXT NOT NULL DEFAULT '',
  -- Picture / tutorial ka preview
  image_url           TEXT,
  host                TEXT NOT NULL DEFAULT 'r2',
  file_key            TEXT UNIQUE,
  external_url        TEXT,
  status              TEXT NOT NULL DEFAULT 'draft',
  reject_reason       TEXT,
  duplicate_ok        INTEGER NOT NULL DEFAULT 0,
  duplicate_note      TEXT,
  -- NULL = account delete ho gaya
  uploaded_by         TEXT REFERENCES users (id) ON DELETE SET NULL,
  published_at        TEXT,
  created_at          TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  deleted_at          TEXT,
  FOREIGN KEY (kind, group_id) REFERENCES kit_groups_new (kind, id) ON DELETE RESTRICT,
  CONSTRAINT resources_status_valid  CHECK (status IN ('draft', 'pending', 'rejected', 'published', 'hidden')),
  CONSTRAINT resources_numbers_valid CHECK (duration_seconds >= 0 AND size_bytes >= 0 AND width > 0 AND height > 0),
  CONSTRAINT resources_duplicate_bool CHECK (duplicate_ok IN (0, 1)),
  CONSTRAINT resources_one_character CHECK (character_id IS NULL OR new_character IS NULL),
  -- Har kind ke zaroori fields. IS NOT NULL / COALESCE: NULL pe CHECK chup-chaap paas ho jaata hai
  CONSTRAINT resources_kind_fields CHECK (
    (kind = 'music' AND group_id IS NOT NULL AND artist IS NOT NULL)
    OR (kind = 'sfx' AND group_id IS NOT NULL)
    OR (kind = 'voice-line' AND group_id IS NULL AND source_id IS NOT NULL)
    OR (kind = 'picture' AND group_id IS NOT NULL AND image_url IS NOT NULL)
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
  valid       INTEGER NOT NULL DEFAULT 0 CHECK (valid >= 0),
  PRIMARY KEY (resource_id, day),
  CONSTRAINT resource_downloads_positive CHECK (downloads >= 0)
) STRICT;

CREATE TABLE resource_views_new (
  resource_id INTEGER NOT NULL REFERENCES resources_new (id) ON DELETE CASCADE,
  day         TEXT NOT NULL,
  views       INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (resource_id, day),
  CONSTRAINT resource_views_positive CHECK (views >= 0)
) STRICT;

INSERT INTO resources_new (id, kind, title, artist, group_id, level, width, height, source_id, character_id, new_character, new_character_image,
                           duration_seconds, peaks, size_bytes, credit, image_url, host, file_key, external_url, status, reject_reason,
                           duplicate_ok, duplicate_note, uploaded_by, published_at, created_at, updated_at, deleted_at)
SELECT id, kind, title, artist,
       CASE WHEN kind = 'picture' THEN CASE picture_type WHEN 'wallpaper' THEN 'wallpapers' ELSE 'stills' END ELSE group_id END,
       level, width, height, source_id, character_id, new_character, new_character_image, duration_seconds, peaks, size_bytes, credit,
       image_url, host, file_key, external_url, status, reject_reason, duplicate_ok, duplicate_note, uploaded_by, published_at,
       created_at, updated_at, deleted_at
FROM resources;

INSERT INTO resource_downloads_new (resource_id, day, downloads, valid) SELECT resource_id, day, downloads, valid FROM resource_downloads;
INSERT INTO resource_views_new (resource_id, day, views) SELECT resource_id, day, views FROM resource_views;

DROP TABLE resource_views;
DROP TABLE resource_downloads;
DROP TABLE resources;
DROP TABLE kit_groups;
ALTER TABLE kit_groups_new RENAME TO kit_groups;
ALTER TABLE resources_new RENAME TO resources;
ALTER TABLE resource_downloads_new RENAME TO resource_downloads;
ALTER TABLE resource_views_new RENAME TO resource_views;

CREATE INDEX resources_kind_idx          ON resources (kind, status, published_at DESC);
CREATE INDEX resources_group_idx         ON resources (kind, group_id);
CREATE INDEX resources_source_id_idx     ON resources (source_id);
CREATE INDEX resources_character_idx     ON resources (character_id);
CREATE INDEX resources_uploaded_by_idx   ON resources (uploaded_by, created_at DESC);
CREATE INDEX resources_title_idx         ON resources (kind, title COLLATE NOCASE);
CREATE UNIQUE INDEX resources_tutorial_idx ON resources (external_url)
  WHERE kind = 'tutorial' AND deleted_at IS NULL AND status <> 'rejected';
CREATE INDEX resource_downloads_day_idx  ON resource_downloads (day);
CREATE INDEX resource_views_day_idx      ON resource_views (day);
