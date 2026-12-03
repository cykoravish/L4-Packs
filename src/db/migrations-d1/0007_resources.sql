-- Resources: music, SFX, voice lines aur pictures. Ek hi table, `kind` se pata chalta hai kaunsa hai.
CREATE TABLE resources (
  id               INTEGER PRIMARY KEY,
  kind             TEXT NOT NULL,
  title            TEXT NOT NULL,
  -- Music: artist ka naam
  artist           TEXT,
  -- Music: genre (phonk, funk …)
  music_kind       TEXT,
  -- SFX: folder (whooshes, impacts …)
  folder           TEXT,
  -- Voice lines aur pictures kisi title / character se jude hote hain
  source_id        INTEGER REFERENCES sources (id) ON DELETE RESTRICT,
  character_id     INTEGER REFERENCES characters (id) ON DELETE RESTRICT,
  duration_seconds INTEGER,
  size_bytes       INTEGER,
  credit           TEXT NOT NULL DEFAULT '',
  image_url        TEXT,
  -- Storage packs jaisa hi: R2 file ya Mega / Drive link
  host             TEXT NOT NULL DEFAULT 'r2',
  file_key         TEXT,
  external_url     TEXT,
  status           TEXT NOT NULL DEFAULT 'draft',
  published_at     TEXT,
  created_at       TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT resources_kind_valid    CHECK (kind IN ('music', 'sfx', 'voice-line', 'picture')),
  CONSTRAINT resources_status_valid  CHECK (status IN ('draft', 'published')),
  CONSTRAINT resources_numbers_valid CHECK (duration_seconds >= 0 AND size_bytes >= 0),
  -- Har kind ka zaroori field: music → genre, sfx → folder, voice line → source
  CONSTRAINT resources_kind_fields CHECK (
    (kind <> 'music'      OR music_kind IS NOT NULL) AND
    (kind <> 'sfx'        OR folder IS NOT NULL) AND
    (kind <> 'voice-line' OR source_id IS NOT NULL)
  ),
  CONSTRAINT resources_host_target CHECK (
    (host = 'r2' AND file_key IS NOT NULL AND external_url IS NULL)
    OR
    (host IN ('mega', 'drive') AND external_url IS NOT NULL AND file_key IS NULL)
  )
) STRICT;

-- Resource pages "is kind ke latest published" dikhate hain
CREATE INDEX resources_kind_idx      ON resources (kind, status, published_at DESC);
CREATE INDEX resources_source_id_idx ON resources (source_id);
CREATE INDEX resources_character_idx ON resources (character_id);

-- Downloads: pack_downloads jaisa hi, har resource ki har din ki ek row
CREATE TABLE resource_downloads (
  resource_id INTEGER NOT NULL REFERENCES resources (id) ON DELETE CASCADE,
  day         TEXT NOT NULL DEFAULT (date('now')),
  downloads   INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (resource_id, day),
  CONSTRAINT resource_downloads_positive CHECK (downloads >= 0)
) STRICT;

CREATE INDEX resource_downloads_day_idx ON resource_downloads (day);
