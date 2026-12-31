-- Intros mein bhi kai intros ek upload mein (client, 31 Dec): alag-alag files (separate) ya ek hi video (combined), clip packs jaisa.
-- Purana "ek intro" waisa hi rehta hai: format NULL, clips 0.
--
-- Sirf packs_kind_fields CHECK badalta hai, par SQLite mein uske liye nayi table banti hai. Purani DROP hote hi CASCADE wali
-- tables ki rows ud jaati hain aur SET NULL wale links khaali ho jaate hain, isliye woh pehle keep_* mein, ant mein wapas.

CREATE TABLE keep_pack_downloads AS SELECT * FROM pack_downloads;
CREATE TABLE keep_pack_clips AS SELECT * FROM pack_clips;
CREATE TABLE keep_pack_views AS SELECT * FROM pack_views;
CREATE TABLE keep_saved_packs AS SELECT * FROM saved_packs;
CREATE TABLE keep_pack_characters AS SELECT * FROM pack_characters;
CREATE TABLE keep_discord_pack_posts AS SELECT * FROM discord_pack_posts;
CREATE TABLE keep_requests AS SELECT id, pack_id FROM requests WHERE pack_id IS NOT NULL;
CREATE TABLE keep_reports AS SELECT id, pack_id FROM reports WHERE pack_id IS NOT NULL;

CREATE TABLE packs_new (
  id                  INTEGER PRIMARY KEY,
  source_id           INTEGER NOT NULL REFERENCES sources (id) ON DELETE RESTRICT,
  character_id        INTEGER REFERENCES characters (id) ON DELETE RESTRICT,
  -- Creator ka likha naya naam: characters mein tabhi judta hai jab owner pack approve kare
  new_character       TEXT,
  new_character_image TEXT,
  -- Haath se likha naam. NULL = "Character - ScenePack" (lib/pack-meta.ts packTitle)
  title               TEXT,
  type                TEXT NOT NULL,
  scenepack_type      TEXT,
  scenepack_custom    TEXT,
  processing          TEXT,
  format              TEXT,
  quality             TEXT NOT NULL,
  fps                 INTEGER,
  season_label        TEXT,
  season_key          TEXT NOT NULL DEFAULT '',
  audio               TEXT,
  duration_seconds    INTEGER,
  clips               INTEGER NOT NULL DEFAULT 0,
  size_bytes          INTEGER,
  credit              TEXT NOT NULL DEFAULT '',
  description         TEXT NOT NULL DEFAULT '',
  host                TEXT NOT NULL DEFAULT 'r2',
  file_key            TEXT UNIQUE,
  external_url        TEXT,
  -- NULL (sirf link wale packs): title ka backdrop dikhta hai
  thumb_url           TEXT,
  preview_url         TEXT,
  status              TEXT NOT NULL DEFAULT 'draft',
  reject_reason       TEXT,
  duplicate_ok        INTEGER NOT NULL DEFAULT 0,
  duplicate_note      TEXT,
  uploaded_by         TEXT REFERENCES users (id) ON DELETE SET NULL,
  published_at        TEXT,
  created_at          TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  deleted_at          TEXT,
  youtube_id          TEXT CHECK (youtube_id IS NULL OR length(youtube_id) = 11),
  youtube_title       TEXT,
  youtube_channel     TEXT,
  youtube_channel_url TEXT,
  origin_platform     TEXT CHECK (origin_platform IS NULL OR origin_platform IN ('instagram', 'discord', 'telegram', 'youtube', 'other')),
  origin_creator      TEXT CHECK ((origin_creator IS NULL) = (origin_platform IS NULL)),
  origin_link         TEXT CHECK (origin_link IS NULL OR (origin_platform IS NOT NULL AND origin_link LIKE 'https://%')),
  CONSTRAINT packs_quality_valid    CHECK (quality IN ('1080p', '2K', '4K', 'REMUX')),
  CONSTRAINT packs_audio_valid      CHECK (audio IN ('dub', 'sub')),
  CONSTRAINT packs_status_valid     CHECK (status IN ('draft', 'pending', 'rejected', 'published', 'hidden')),
  CONSTRAINT packs_numbers_valid    CHECK (clips >= 0 AND duration_seconds >= 0 AND size_bytes >= 0 AND fps BETWEEN 1 AND 480),
  CONSTRAINT packs_duplicate_bool   CHECK (duplicate_ok IN (0, 1)),
  CONSTRAINT packs_title_filled     CHECK (title <> ''),
  CONSTRAINT packs_one_character    CHECK (character_id IS NULL OR new_character IS NULL),
  -- Scenepack: raw, ek video. Clip pack: processing + format. Intro: processing, aur ek video (format NULL, ginti nahi) ya kai intros.
  -- COALESCE: NULL pe CHECK chup-chaap paas ho jaata hai
  CONSTRAINT packs_kind_fields CHECK (
    (type = 'scenepack' AND COALESCE(scenepack_type, '') IN ('normal', 'parallel', 'custom')
      AND (scenepack_type = 'custom') = (scenepack_custom IS NOT NULL)
      AND processing IS NULL AND format IS NULL AND clips = 0)
    OR
    (type = 'clippack' AND COALESCE(processing, '') IN ('raw', 'upscaled', 'interpolated', 'upscaled-interpolated')
      AND COALESCE(format, '') IN ('combined', 'separate') AND scenepack_type IS NULL AND scenepack_custom IS NULL)
    OR
    (type = 'intro' AND COALESCE(processing, '') IN ('raw', 'upscaled', 'interpolated', 'upscaled-interpolated')
      AND scenepack_type IS NULL AND scenepack_custom IS NULL
      AND ((format IS NULL AND clips = 0) OR COALESCE(format, '') IN ('combined', 'separate')))
  ),
  -- R2 pe separate clips ki files pack_clips mein. Link pe sab kuch us link ke andar, hamare paas koi file nahi.
  CONSTRAINT packs_host_target CHECK (
    (host = 'r2' AND external_url IS NULL AND (file_key IS NULL) = (COALESCE(format, '') = 'separate'))
    OR
    (host IN ('mega', 'drive') AND external_url IS NOT NULL AND file_key IS NULL)
  )
) STRICT;

INSERT INTO packs_new (
    id, source_id, character_id, new_character, new_character_image, title, type, scenepack_type, scenepack_custom, processing, format, quality, fps,
    season_label, season_key, audio, duration_seconds, clips, size_bytes, credit, description, host, file_key, external_url, thumb_url, preview_url,
    status, reject_reason, duplicate_ok, duplicate_note, uploaded_by, published_at, created_at, updated_at, deleted_at, youtube_id, youtube_title,
    youtube_channel, youtube_channel_url, origin_platform, origin_creator, origin_link)
  SELECT
    id, source_id, character_id, new_character, new_character_image, title, type, scenepack_type, scenepack_custom, processing, format, quality, fps,
    season_label, season_key, audio, duration_seconds, clips, size_bytes, credit, description, host, file_key, external_url, thumb_url, preview_url,
    status, reject_reason, duplicate_ok, duplicate_note, uploaded_by, published_at, created_at, updated_at, deleted_at, youtube_id, youtube_title,
    youtube_channel, youtube_channel_url, origin_platform, origin_creator, origin_link
  FROM packs;

DROP TABLE packs;
ALTER TABLE packs_new RENAME TO packs;
CREATE INDEX packs_source_id_idx    ON packs (source_id);
CREATE INDEX packs_character_id_idx ON packs (character_id);
CREATE INDEX packs_latest_idx       ON packs (status, published_at DESC);
CREATE INDEX packs_uploaded_by_idx  ON packs (uploaded_by, created_at DESC);

INSERT INTO pack_downloads (pack_id, day, downloads, valid)
  SELECT pack_id, day, downloads, valid FROM keep_pack_downloads;
INSERT INTO pack_clips (pack_id, number, name, file_key, size_bytes, crc32, duration_seconds, thumb_url, preview_url)
  SELECT pack_id, number, name, file_key, size_bytes, crc32, duration_seconds, thumb_url, preview_url FROM keep_pack_clips;
INSERT INTO pack_views (pack_id, day, views)
  SELECT pack_id, day, views FROM keep_pack_views;
INSERT INTO saved_packs (user_id, pack_id, created_at)
  SELECT user_id, pack_id, created_at FROM keep_saved_packs;
INSERT INTO pack_characters (pack_id, position, character_id, new_character)
  SELECT pack_id, position, character_id, new_character FROM keep_pack_characters;
INSERT INTO discord_pack_posts (pack_id, status, message_id, attempts, error, created_at, updated_at)
  SELECT pack_id, status, message_id, attempts, error, created_at, updated_at FROM keep_discord_pack_posts;
UPDATE requests SET pack_id = (SELECT k.pack_id FROM keep_requests k WHERE k.id = requests.id) WHERE id IN (SELECT id FROM keep_requests);
UPDATE reports SET pack_id = (SELECT k.pack_id FROM keep_reports k WHERE k.id = reports.id) WHERE id IN (SELECT id FROM keep_reports);

DROP TABLE keep_pack_downloads;
DROP TABLE keep_pack_clips;
DROP TABLE keep_pack_views;
DROP TABLE keep_saved_packs;
DROP TABLE keep_pack_characters;
DROP TABLE keep_discord_pack_posts;
DROP TABLE keep_requests;
DROP TABLE keep_reports;
