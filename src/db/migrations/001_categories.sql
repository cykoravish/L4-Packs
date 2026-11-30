CREATE TABLE categories (
    id text PRIMARY KEY,
    slug text NOT NULL UNIQUE,
    label text NOT NULL,
    plural text NOT NULL,
    description text NOT NULL DEFAULT '',
    sort_order integer NOT NULL DEFAULT 0,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT categories_slug_format CHECK (slug ~ '^[a-z0-9-]+$')
)