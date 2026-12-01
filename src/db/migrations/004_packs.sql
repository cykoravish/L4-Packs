CREATE TABLE packs (
  id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  source_id        bigint NOT NULL REFERENCES sources (id) ON DELETE RESTRICT,
  character_id     bigint REFERENCES characters (id) ON DELETE RESTRICT,
  type             text NOT NULL,
  quality          text NOT NULL,
  season_label     text,
  audio            text,
  duration_seconds integer,
  clips            integer NOT NULL DEFAULT 0,
  size_bytes       bigint,
  credit           text NOT NULL DEFAULT '',
  description      text NOT NULL DEFAULT '',
  host             text NOT NULL DEFAULT 'r2',
  file_key         text,
  external_url     text,
  thumb_url        text,
  preview_url      text,
  status           text NOT NULL DEFAULT 'draft',
  published_at     timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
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
);

CREATE INDEX packs_source_id_idx    ON packs (source_id);
CREATE INDEX packs_character_id_idx ON packs (character_id);
CREATE INDEX packs_latest_idx       ON packs (status, published_at DESC);
