-- Characters: ek source ke andar. Source delete → uske characters bhi (CASCADE).
-- UNIQUE (source_id, slug) ka index FK lookup bhi sambhal leta hai, alag index nahi chahiye.
CREATE TABLE characters (
  id         INTEGER PRIMARY KEY,
  source_id  INTEGER NOT NULL REFERENCES sources (id) ON DELETE CASCADE,
  slug       TEXT NOT NULL,
  name       TEXT NOT NULL,
  image_url  TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT characters_slug_format CHECK (slug <> '' AND slug NOT GLOB '*[^a-z0-9-]*'),
  CONSTRAINT characters_source_slug_unique UNIQUE (source_id, slug)
) STRICT;
