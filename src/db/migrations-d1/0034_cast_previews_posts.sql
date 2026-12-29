-- Client, 29 Dec: ek pack mein kai characters, clip previews, creator ka public naam, har naye pack ka Discord post.
-- Sirf nayi cheezein judti hain: purani koi row ya column nahi badalta.

-- Pack ke BAAKI characters. Pehla (main) character pehle ki tarah packs.character_id / packs.new_character mein hi rehta hai.
CREATE TABLE pack_characters (
  pack_id INTEGER NOT NULL REFERENCES packs (id) ON DELETE CASCADE,
  position INTEGER NOT NULL CHECK (position BETWEEN 1 AND 20),
  character_id INTEGER REFERENCES characters (id) ON DELETE CASCADE,
  -- Creator ka likha naya naam: approve hone pe character banta hai
  new_character TEXT CHECK (new_character IS NULL OR new_character <> ''),
  PRIMARY KEY (pack_id, position),
  CONSTRAINT pack_characters_one CHECK ((character_id IS NULL) <> (new_character IS NULL))
) STRICT;
CREATE UNIQUE INDEX pack_characters_unique ON pack_characters (pack_id, character_id) WHERE character_id IS NOT NULL;
CREATE INDEX pack_characters_character ON pack_characters (character_id) WHERE character_id IS NOT NULL;

-- Ek clip ka chhota preview video (/media/preview/...). Poore pack ka packs.preview_url pehle se hai.
ALTER TABLE pack_clips ADD COLUMN preview_url TEXT;

-- Creator ka naam jo site pe dikhe. NULL = Discord ka naam.
ALTER TABLE users ADD COLUMN display_name TEXT;
CREATE UNIQUE INDEX users_display_name ON users (lower(display_name)) WHERE display_name IS NOT NULL;

-- Har naya pack Discord pe ek baar
CREATE TABLE discord_pack_posts (
  pack_id INTEGER PRIMARY KEY REFERENCES packs (id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('skipped', 'posting', 'posted', 'failed')),
  message_id TEXT,
  attempts INTEGER NOT NULL DEFAULT 0,
  error TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
) STRICT;
-- Jo packs aaj site pe hain unka post nahi jaayega
INSERT INTO discord_pack_posts (pack_id, status) SELECT id, 'skipped' FROM packs WHERE status = 'published' AND deleted_at IS NULL;
