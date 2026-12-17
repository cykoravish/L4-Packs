-- Client ke Phase 2 fixes (17 Dec):
--   1. Naye character ke saath photo (upload form mein)
--   2. Creator apni categories mein title jod sakta hai; site pe owner ke approve karne ke baad
--   3. Separate clips Mega / Drive link se bhi (pehle sirf R2)

-- Creator ka title: pending = 1 aur published = 0, jab tak owner approve na kare.
ALTER TABLE sources ADD COLUMN created_by TEXT REFERENCES users (id) ON DELETE SET NULL;
ALTER TABLE sources ADD COLUMN pending INTEGER NOT NULL DEFAULT 0 CONSTRAINT sources_pending_valid CHECK (pending IN (0, 1) AND (pending = 0 OR published = 0));
CREATE INDEX sources_created_by_idx ON sources (created_by);
CREATE INDEX sources_pending_idx    ON sources (created_at) WHERE pending = 1;

-- new_character ki photo: approve hone pe characters.image_url mein jaati hai
ALTER TABLE resources ADD COLUMN new_character_image TEXT;

-- packs_host_target CHECK badalna hai, isliye table nayi banti hai (tareeka 0012 jaisa). pack_downloads aur
-- pack_clips packs ke saath ud jaate (CASCADE), isliye woh bhi saath mein. requests.pack_id abhi har jagah NULL hai.
CREATE TABLE packs_new (
  id                  INTEGER PRIMARY KEY,
  source_id           INTEGER NOT NULL REFERENCES sources (id) ON DELETE RESTRICT,
  character_id        INTEGER REFERENCES characters (id) ON DELETE RESTRICT,
  -- Creator ka likha naya naam: characters mein tabhi judta hai jab owner pack approve kare
  new_character       TEXT,
  new_character_image TEXT,
  type                TEXT NOT NULL,
  scenepack_type      TEXT,
  scenepack_custom    TEXT,
  processing          TEXT,
  format              TEXT,
  quality             TEXT NOT NULL,
  fps                 INTEGER,
  season_label        TEXT,
  season_key          TEXT NOT NULL DEFAULT '',
  audio               TEXT,
  duration_seconds    INTEGER,
  clips               INTEGER NOT NULL DEFAULT 0,
  size_bytes          INTEGER,
  credit              TEXT NOT NULL DEFAULT '',
  description         TEXT NOT NULL DEFAULT '',
  host                TEXT NOT NULL DEFAULT 'r2',
  file_key            TEXT UNIQUE,
  external_url        TEXT,
  thumb_url           TEXT,
  preview_url         TEXT,
  status              TEXT NOT NULL DEFAULT 'draft',
  reject_reason       TEXT,
  duplicate_ok        INTEGER NOT NULL DEFAULT 0,
  duplicate_note      TEXT,
  uploaded_by         TEXT REFERENCES users (id) ON DELETE SET NULL,
  published_at        TEXT,
  created_at          TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  deleted_at          TEXT,
  CONSTRAINT packs_quality_valid    CHECK (quality IN ('1080p', '2K', '4K', 'REMUX')),
  CONSTRAINT packs_audio_valid      CHECK (audio IN ('dub', 'sub')),
  CONSTRAINT packs_status_valid     CHECK (status IN ('draft', 'pending', 'rejected', 'published', 'hidden')),
  CONSTRAINT packs_numbers_valid    CHECK (clips >= 0 AND duration_seconds >= 0 AND size_bytes >= 0 AND fps BETWEEN 1 AND 480),
  CONSTRAINT packs_duplicate_bool   CHECK (duplicate_ok IN (0, 1)),
  CONSTRAINT packs_one_character    CHECK (character_id IS NULL OR new_character IS NULL),
  -- Scenepack: hamesha raw, ek video, clip count nahi. Clip pack: processing + format zaroori.
  -- COALESCE: NULL pe CHECK chup-chaap paas ho jaata hai
  CONSTRAINT packs_kind_fields CHECK (
    (type = 'scenepack' AND COALESCE(scenepack_type, '') IN ('normal', 'parallel', 'custom')
      AND (scenepack_type = 'custom') = (scenepack_custom IS NOT NULL)
      AND processing IS NULL AND format IS NULL AND clips = 0)
    OR
    (type = 'clippack' AND COALESCE(processing, '') IN ('raw', 'upscaled', 'interpolated', 'upscaled-interpolated')
      AND COALESCE(format, '') IN ('combined', 'separate') AND scenepack_type IS NULL AND scenepack_custom IS NULL)
  ),
  -- R2 pe separate clips ki files pack_clips mein. Link pe sab kuch us link ke andar, hamare paas koi file nahi.
  CONSTRAINT packs_host_target CHECK (
    (host = 'r2' AND external_url IS NULL AND (file_key IS NULL) = (COALESCE(format, '') = 'separate'))
    OR
    (host IN ('mega', 'drive') AND external_url IS NOT NULL AND file_key IS NULL)
  )
) STRICT;

CREATE TABLE pack_downloads_new (
  pack_id   INTEGER NOT NULL REFERENCES packs_new (id) ON DELETE CASCADE,
  day       TEXT NOT NULL DEFAULT (date('now')),
  downloads INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (pack_id, day),
  CONSTRAINT pack_downloads_positive CHECK (downloads >= 0)
) STRICT;

CREATE TABLE pack_clips_new (
  pack_id          INTEGER NOT NULL REFERENCES packs_new (id) ON DELETE CASCADE,
  number           INTEGER NOT NULL,
  name             TEXT NOT NULL,
  file_key         TEXT NOT NULL UNIQUE,
  size_bytes       INTEGER NOT NULL,
  crc32            INTEGER NOT NULL,
  -- NULL: browser file padh nahi paya (kuch MKV)
  duration_seconds REAL,
  thumb_url        TEXT,
  PRIMARY KEY (pack_id, number),
  CONSTRAINT pack_clips_numbers_valid CHECK (number > 0 AND size_bytes > 0 AND crc32 >= 0 AND duration_seconds >= 0)
) STRICT;

INSERT INTO packs_new (id, source_id, character_id, new_character, type, scenepack_type, scenepack_custom, processing, format, quality, fps, season_label, season_key,
                       audio, duration_seconds, clips, size_bytes, credit, description, host, file_key, external_url, thumb_url, preview_url, status, reject_reason,
                       duplicate_ok, duplicate_note, uploaded_by, published_at, created_at, updated_at, deleted_at)
SELECT id, source_id, character_id, new_character, type, scenepack_type, scenepack_custom, processing, format, quality, fps, season_label, season_key,
       audio, duration_seconds, clips, size_bytes, credit, description, host, file_key, external_url, thumb_url, preview_url, status, reject_reason,
       duplicate_ok, duplicate_note, uploaded_by, published_at, created_at, updated_at, deleted_at
FROM packs;
INSERT INTO pack_downloads_new (pack_id, day, downloads) SELECT pack_id, day, downloads FROM pack_downloads;
INSERT INTO pack_clips_new (pack_id, number, name, file_key, size_bytes, crc32, duration_seconds, thumb_url)
SELECT pack_id, number, name, file_key, size_bytes, crc32, duration_seconds, thumb_url FROM pack_clips;

DROP TABLE pack_clips;
DROP TABLE pack_downloads;
DROP TABLE packs;
ALTER TABLE packs_new RENAME TO packs;
ALTER TABLE pack_downloads_new RENAME TO pack_downloads;
ALTER TABLE pack_clips_new RENAME TO pack_clips;

CREATE INDEX packs_source_id_idx      ON packs (source_id);
CREATE INDEX packs_character_id_idx   ON packs (character_id);
CREATE INDEX packs_latest_idx         ON packs (status, published_at DESC);
CREATE INDEX packs_uploaded_by_idx    ON packs (uploaded_by, created_at DESC);
CREATE INDEX pack_downloads_day_idx   ON pack_downloads (day);
