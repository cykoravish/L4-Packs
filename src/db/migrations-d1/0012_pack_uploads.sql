-- Phase 2 step 3: asli pack upload. Packs ko spec ke naye fields milte hain (docs/pack-system-spec.md), aur
-- approval / hide / trash (step 5-6) ke columns bhi abhi, taaki table dobara na banani pade.
--
-- CHECK badalne ke liye table nayi banti hai. `DROP TABLE packs` se pack_downloads ki rows bhi ud jaati (CASCADE),
-- isliye woh bhi saath mein banti hai (tareeka 0009 jaisa). requests.pack_id abhi har jagah NULL hai.

CREATE TABLE packs_new (
  id               INTEGER PRIMARY KEY,
  source_id        INTEGER NOT NULL REFERENCES sources (id) ON DELETE RESTRICT,
  character_id     INTEGER REFERENCES characters (id) ON DELETE RESTRICT,
  -- Creator ka likha naya naam: characters mein tabhi judta hai jab owner pack approve kare
  new_character    TEXT,
  type             TEXT NOT NULL,
  scenepack_type   TEXT,
  scenepack_custom TEXT,
  processing       TEXT,
  format           TEXT,
  quality          TEXT NOT NULL,
  fps              INTEGER,
  season_label     TEXT,
  -- "S1 EP2" aur "s01e02" dono = "s1e2" (lib/pack-rules.ts seasonKey): duplicate check isi se
  season_key       TEXT NOT NULL DEFAULT '',
  audio            TEXT,
  duration_seconds INTEGER,
  clips            INTEGER NOT NULL DEFAULT 0,
  size_bytes       INTEGER,
  credit           TEXT NOT NULL DEFAULT '',
  description      TEXT NOT NULL DEFAULT '',
  host             TEXT NOT NULL DEFAULT 'r2',
  -- UNIQUE: ek file do packs mein nahi (save do baar dab jaaye tab bhi)
  file_key         TEXT UNIQUE,
  external_url     TEXT,
  thumb_url        TEXT,
  preview_url      TEXT,
  status           TEXT NOT NULL DEFAULT 'draft',
  reject_reason    TEXT,
  -- Owner ne duplicate hote hue bhi allow kiya / creator ne wajah likhi ki allow kyun ho
  duplicate_ok     INTEGER NOT NULL DEFAULT 0,
  duplicate_note   TEXT,
  -- NULL = seed ke demo packs (ya account delete ho gaya)
  uploaded_by      TEXT REFERENCES users (id) ON DELETE SET NULL,
  published_at     TEXT,
  created_at       TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  -- Trash
  deleted_at       TEXT,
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
  -- Separate clips sirf R2 pe, unki files pack_clips mein
  CONSTRAINT packs_host_target CHECK (
    (host = 'r2' AND external_url IS NULL AND (file_key IS NULL) = (COALESCE(format, '') = 'separate'))
    OR
    (host IN ('mega', 'drive') AND external_url IS NOT NULL AND file_key IS NULL AND COALESCE(format, '') <> 'separate')
  )
) STRICT;

CREATE TABLE pack_downloads_new (
  pack_id   INTEGER NOT NULL REFERENCES packs_new (id) ON DELETE CASCADE,
  day       TEXT NOT NULL DEFAULT (date('now')),
  downloads INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (pack_id, day),
  CONSTRAINT pack_downloads_positive CHECK (downloads >= 0)
) STRICT;

-- Abhi sirf demo packs hain: unhe seedhe default fields
INSERT INTO packs_new (id, source_id, character_id, type, scenepack_type, processing, format, quality, season_label, season_key, audio,
                       duration_seconds, clips, size_bytes, credit, description, host, file_key, external_url, thumb_url, preview_url,
                       status, published_at, created_at, updated_at)
SELECT id, source_id, character_id, type,
       CASE type WHEN 'scenepack' THEN 'normal' END, CASE type WHEN 'clippack' THEN 'raw' END, CASE type WHEN 'clippack' THEN 'combined' END,
       quality, season_label, replace(replace(replace(lower(coalesce(season_label, '')), ' ', ''), 'ep', 'e'), 'chapter', 'c'), audio,
       duration_seconds, CASE type WHEN 'clippack' THEN clips ELSE 0 END, size_bytes, credit, description, host, file_key, external_url,
       thumb_url, preview_url, status, published_at, created_at, updated_at
FROM packs;

INSERT INTO pack_downloads_new (pack_id, day, downloads) SELECT pack_id, day, downloads FROM pack_downloads;

DROP TABLE pack_downloads;
DROP TABLE packs;
ALTER TABLE packs_new RENAME TO packs;
ALTER TABLE pack_downloads_new RENAME TO pack_downloads;

CREATE INDEX packs_source_id_idx      ON packs (source_id);
CREATE INDEX packs_character_id_idx   ON packs (character_id);
CREATE INDEX packs_latest_idx         ON packs (status, published_at DESC);
CREATE INDEX packs_uploaded_by_idx    ON packs (uploaded_by, created_at DESC);
CREATE INDEX pack_downloads_day_idx   ON pack_downloads (day);

-- Separate clip pack ki files. size + crc32 yahin copy: download ke waqt ZIP seedha isi se banta hai (spec §8)
CREATE TABLE pack_clips (
  pack_id          INTEGER NOT NULL REFERENCES packs (id) ON DELETE CASCADE,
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
