-- Packs: scenepack / clippack. File R2 pe (file_key) YA Mega / Drive link (external_url), dono kabhi nahi.
CREATE TABLE packs (
  id               INTEGER PRIMARY KEY,
  source_id        INTEGER NOT NULL REFERENCES sources (id) ON DELETE RESTRICT,
  character_id     INTEGER REFERENCES characters (id) ON DELETE RESTRICT,
  type             TEXT NOT NULL,
  quality          TEXT NOT NULL,
  season_label     TEXT,
  audio            TEXT,
  duration_seconds INTEGER,
  clips            INTEGER NOT NULL DEFAULT 0,
  -- SQLite ka INTEGER 64-bit hai, toh 7 GB (bigint wala case) bhi aa jaata hai
  size_bytes       INTEGER,
  credit           TEXT NOT NULL DEFAULT '',
  description      TEXT NOT NULL DEFAULT '',
  host             TEXT NOT NULL DEFAULT 'r2',
  file_key         TEXT,
  external_url     TEXT,
  thumb_url        TEXT,
  preview_url      TEXT,
  status           TEXT NOT NULL DEFAULT 'draft',
  published_at     TEXT,
  created_at       TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT packs_type_valid    CHECK (type IN ('scenepack', 'clippack')),
  CONSTRAINT packs_quality_valid CHECK (quality IN ('1080p', '2K', '4K', 'REMUX')),
  CONSTRAINT packs_audio_valid   CHECK (audio IN ('dub', 'sub')),
  CONSTRAINT packs_status_valid  CHECK (status IN ('draft', 'published')),
  CONSTRAINT packs_numbers_valid CHECK (clips >= 0 AND duration_seconds >= 0 AND size_bytes >= 0),
  CONSTRAINT packs_host_target CHECK (
    (host = 'r2' AND file_key IS NOT NULL AND external_url IS NULL)
    OR
    (host IN ('mega', 'drive') AND external_url IS NOT NULL AND file_key IS NULL)
  )
) STRICT;

CREATE INDEX packs_source_id_idx    ON packs (source_id);
CREATE INDEX packs_character_id_idx ON packs (character_id);
CREATE INDEX packs_latest_idx       ON packs (status, published_at DESC);
