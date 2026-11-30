CREATE TABLE characters (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  source_id   bigint NOT NULL REFERENCES sources (id) ON DELETE CASCADE,
  slug        text NOT NULL,
  name        text NOT NULL,
  image_url   text,
  sort_order  integer NOT NULL DEFAULT 0,
  created_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT characters_slug_format CHECK (slug ~ '^[a-z0-9-]+$'),
  CONSTRAINT characters_source_slug_unique UNIQUE (source_id, slug)
);