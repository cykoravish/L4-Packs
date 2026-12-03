-- Sources: ek title (anime / movie / series / game …). Category delete nahi ho sakti jab tak uske sources hain.
CREATE TABLE sources (
  id           INTEGER PRIMARY KEY,
  category_id  TEXT NOT NULL REFERENCES categories (id) ON DELETE RESTRICT,
  slug         TEXT NOT NULL UNIQUE,
  title        TEXT NOT NULL,
  year         INTEGER,
  description  TEXT NOT NULL DEFAULT '',
  poster_url   TEXT,
  backdrop_url TEXT,
  status       TEXT,
  featured     INTEGER NOT NULL DEFAULT 0,
  published    INTEGER NOT NULL DEFAULT 0,
  created_at   TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT sources_slug_format  CHECK (slug <> '' AND slug NOT GLOB '*[^a-z0-9-]*'),
  CONSTRAINT sources_status_valid CHECK (status IN ('new', 'working', 'remaking')),
  CONSTRAINT sources_bools        CHECK (featured IN (0, 1) AND published IN (0, 1))
) STRICT;

CREATE INDEX sources_category_id_idx ON sources (category_id);
