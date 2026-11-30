CREATE TABLE sources (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  category_id  text NOT NULL REFERENCES categories (id) ON DELETE RESTRICT,
  slug         text NOT NULL UNIQUE,
  title        text NOT NULL,
  year         integer,
  description  text NOT NULL DEFAULT '',
  poster_url   text,
  backdrop_url text,
  status       text,
  featured     boolean NOT NULL DEFAULT false,
  published    boolean NOT NULL DEFAULT false,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sources_slug_format CHECK (slug ~ '^[a-z0-9-]+$'),
  CONSTRAINT sources_status_valid CHECK (status IN ('new', 'working', 'remaking'))
);

CREATE INDEX sources_category_id_idx ON sources (category_id);