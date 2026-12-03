-- Har pack ki har din ki ek row (UPSERT se +1). SQLite mein `date` type nahi: 'YYYY-MM-DD' text, UTC.
CREATE TABLE pack_downloads (
  pack_id   INTEGER NOT NULL REFERENCES packs (id) ON DELETE CASCADE,
  day       TEXT NOT NULL DEFAULT (date('now')),
  downloads INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (pack_id, day),
  CONSTRAINT pack_downloads_positive CHECK (downloads >= 0)
) STRICT;

CREATE INDEX pack_downloads_day_idx ON pack_downloads (day);
