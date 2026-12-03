-- Migration number: 0001 	 2026-12-03T02:54:44.592Z
-- Categories (Postgres ke 001 + 008 ek saath, kyunki naya DB khaali hai)
CREATE TABLE categories (
  id          TEXT PRIMARY KEY,
  slug        TEXT NOT NULL UNIQUE,
  label       TEXT NOT NULL,
  plural      TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  sort_order  INTEGER NOT NULL DEFAULT 0,
  group_label TEXT NOT NULL DEFAULT 'Characters',
  people      INTEGER NOT NULL DEFAULT 0,
  ambient     INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT categories_slug_format CHECK (slug <> '' AND slug NOT GLOB '*[^a-z0-9-]*'),
  CONSTRAINT categories_people_bool  CHECK (people IN (0, 1)),
  CONSTRAINT categories_ambient_bool CHECK (ambient IN (0, 1))
) STRICT;