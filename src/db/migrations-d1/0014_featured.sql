-- Phase 2 step 6: homepage pe kya aage dikhe, owner khud chunta hai (client spec §9).
--   spotlight: hero ke bade cards (characters)
--   library:   Library mein apni category ke sabse aage (titles)
-- sources.featured purana demo flag hai, ab use nahi hota (CHECK ki wajah se hata nahi sakte).
CREATE TABLE featured (
  id           INTEGER PRIMARY KEY,
  slot         TEXT NOT NULL,
  -- Title / character delete ho toh yahan se bhi chala jaaye
  character_id INTEGER REFERENCES characters (id) ON DELETE CASCADE,
  source_id    INTEGER REFERENCES sources (id) ON DELETE CASCADE,
  sort_order   INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT featured_target CHECK (
    (slot = 'spotlight' AND character_id IS NOT NULL AND source_id IS NULL)
    OR (slot = 'library' AND source_id IS NOT NULL AND character_id IS NULL)
  ),
  CONSTRAINT featured_once_character UNIQUE (slot, character_id),
  CONSTRAINT featured_once_source    UNIQUE (slot, source_id)
) STRICT;

CREATE INDEX featured_character_idx ON featured (character_id);
CREATE INDEX featured_source_idx    ON featured (source_id);
