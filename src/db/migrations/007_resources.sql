-- Resources: music, SFX, voice lines aur pictures. Ek hi table, `kind` se pata chalta hai kaunsa hai.
CREATE TABLE resources (
  id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  kind             text NOT NULL,
  title            text NOT NULL,
  -- Music: artist ka naam
  artist           text,
  -- Music: genre (phonk, funk …)
  music_kind       text,
  -- SFX: folder (whooshes, impacts …)
  folder           text,
  -- Voice lines aur pictures kisi title / character se jude hote hain
  source_id        bigint REFERENCES sources (id) ON DELETE RESTRICT,
  character_id     bigint REFERENCES characters (id) ON DELETE RESTRICT,
  duration_seconds integer,
  size_bytes       bigint,
  credit           text NOT NULL DEFAULT '',
  image_url        text,
  -- Storage packs jaisa hi: R2 file ya Mega / Drive link
  host             text NOT NULL DEFAULT 'r2',
  file_key         text,
  external_url     text,
  status           text NOT NULL DEFAULT 'draft',
  published_at     timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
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
);

-- Resource pages "is kind ke latest published" dikhate hain
CREATE INDEX resources_kind_idx      ON resources (kind, status, published_at DESC);
CREATE INDEX resources_source_id_idx ON resources (source_id);
CREATE INDEX resources_character_idx ON resources (character_id);

-- Downloads: pack_downloads jaisa hi, har resource ki har din ki ek row
CREATE TABLE resource_downloads (
  resource_id bigint NOT NULL REFERENCES resources (id) ON DELETE CASCADE,
  day         date NOT NULL DEFAULT current_date,
  downloads   integer NOT NULL DEFAULT 0,
  PRIMARY KEY (resource_id, day),
  CONSTRAINT resource_downloads_positive CHECK (downloads >= 0)
);

CREATE INDEX resource_downloads_day_idx ON resource_downloads (day);
