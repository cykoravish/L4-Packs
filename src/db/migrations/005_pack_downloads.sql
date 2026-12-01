CREATE TABLE pack_downloads (
  pack_id   bigint NOT NULL REFERENCES packs (id) ON DELETE CASCADE,
  day       date NOT NULL DEFAULT current_date,
  downloads integer NOT NULL DEFAULT 0,
  PRIMARY KEY (pack_id, day),
  CONSTRAINT pack_downloads_positive CHECK (downloads >= 0)
);

CREATE INDEX pack_downloads_day_idx ON pack_downloads (day);