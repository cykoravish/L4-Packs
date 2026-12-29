-- Client ka "Master Changes" (27 Dec 2026), Batch 1. Kya naya hai:
-- 1. Intros: apna type (clip pack nahi). Ek video, kam se kam 60 second, Raw / Upscaled / Interpolated.
-- 2. Pack ka apna naam (packs.title). NULL = apne aap "Character - ScenePack".
-- 3. Overlays: apna kit type. Tutorials mein topic. Topics bhi kit_groups mein, taaki naam admin se badal sakein.
-- 4. Title ka status: naya column `stage` (Completed bhi). Purane `status` ka CHECK badalne ke liye sources dobara banani padti.
-- 5. Cast, director, studio: people + source_people.
--
-- packs / resources / kit_groups ka CHECK badalna hai, isliye nayi table banti hai. Purani DROP hote hi CASCADE wali tables ki
-- rows ud jaati hain aur SET NULL wale links khaali ho jaate hain, isliye woh sab pehle keep_* mein, ant mein wapas.

CREATE TABLE keep_pack_downloads     AS SELECT * FROM pack_downloads;
CREATE TABLE keep_pack_clips         AS SELECT * FROM pack_clips;
CREATE TABLE keep_pack_views         AS SELECT * FROM pack_views;
CREATE TABLE keep_saved_packs        AS SELECT * FROM saved_packs;
CREATE TABLE keep_resource_downloads AS SELECT * FROM resource_downloads;
CREATE TABLE keep_resource_views     AS SELECT * FROM resource_views;
CREATE TABLE keep_audio_posts        AS SELECT * FROM discord_audio_posts;
CREATE TABLE keep_requests           AS SELECT id, pack_id FROM requests WHERE pack_id IS NOT NULL;
CREATE TABLE keep_reports            AS SELECT id, pack_id, resource_id FROM reports WHERE pack_id IS NOT NULL OR resource_id IS NOT NULL;
CREATE TABLE keep_upload_parts       AS SELECT * FROM upload_parts;

-- ---------- packs ----------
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
  CONSTRAINT packs_quality_valid    CHECK (quality IN ('1080p', '2K', '4K', 'REMUX')),
  CONSTRAINT packs_audio_valid      CHECK (audio IN ('dub', 'sub')),
  CONSTRAINT packs_status_valid     CHECK (status IN ('draft', 'pending', 'rejected', 'published', 'hidden')),
  CONSTRAINT packs_numbers_valid    CHECK (clips >= 0 AND duration_seconds >= 0 AND size_bytes >= 0 AND fps BETWEEN 1 AND 480),
  CONSTRAINT packs_duplicate_bool   CHECK (duplicate_ok IN (0, 1)),
  CONSTRAINT packs_title_filled     CHECK (title <> ''),
  CONSTRAINT packs_one_character    CHECK (character_id IS NULL OR new_character IS NULL),
  -- Scenepack: raw, ek video. Clip pack: processing + format. Intro: processing, ek video, ginti nahi.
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
      AND format IS NULL AND clips = 0 AND scenepack_type IS NULL AND scenepack_custom IS NULL)
  ),
  -- R2 pe separate clips ki files pack_clips mein. Link pe sab kuch us link ke andar, hamare paas koi file nahi.
  CONSTRAINT packs_host_target CHECK (
    (host = 'r2' AND external_url IS NULL AND (file_key IS NULL) = (COALESCE(format, '') = 'separate'))
    OR
    (host IN ('mega', 'drive') AND external_url IS NOT NULL AND file_key IS NULL)
  )
) STRICT;

INSERT INTO packs_new (id, source_id, character_id, new_character, new_character_image, type, scenepack_type, scenepack_custom, processing, format, quality, fps,
    season_label, season_key, audio, duration_seconds, clips, size_bytes, credit, description, host, file_key, external_url, thumb_url, preview_url,
    status, reject_reason, duplicate_ok, duplicate_note, uploaded_by, published_at, created_at, updated_at, deleted_at)
  SELECT id, source_id, character_id, new_character, new_character_image, type, scenepack_type, scenepack_custom, processing, format, quality, fps,
    season_label, season_key, audio, duration_seconds, clips, size_bytes, credit, description, host, file_key, external_url, thumb_url, preview_url,
    status, reject_reason, duplicate_ok, duplicate_note, uploaded_by, published_at, created_at, updated_at, deleted_at FROM packs;

DROP TABLE packs;
ALTER TABLE packs_new RENAME TO packs;
CREATE INDEX packs_source_id_idx    ON packs (source_id);
CREATE INDEX packs_character_id_idx ON packs (character_id);
CREATE INDEX packs_latest_idx       ON packs (status, published_at DESC);
CREATE INDEX packs_uploaded_by_idx  ON packs (uploaded_by, created_at DESC);

INSERT INTO pack_downloads (pack_id, day, downloads, valid) SELECT pack_id, day, downloads, valid FROM keep_pack_downloads;
INSERT INTO pack_clips (pack_id, number, name, file_key, size_bytes, crc32, duration_seconds, thumb_url)
  SELECT pack_id, number, name, file_key, size_bytes, crc32, duration_seconds, thumb_url FROM keep_pack_clips;
INSERT INTO pack_views (pack_id, day, views) SELECT pack_id, day, views FROM keep_pack_views;
INSERT INTO saved_packs (user_id, pack_id, created_at) SELECT user_id, pack_id, created_at FROM keep_saved_packs;
UPDATE requests SET pack_id = (SELECT k.pack_id FROM keep_requests k WHERE k.id = requests.id) WHERE id IN (SELECT id FROM keep_requests);

-- ---------- kit_groups + resources ----------
CREATE TABLE kit_groups_new (
  kind       TEXT NOT NULL,
  id         TEXT NOT NULL,
  label      TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (kind, id),
  CONSTRAINT kit_groups_kind_valid CHECK (kind IN ('music', 'sfx', 'picture', 'tutorial', 'overlay', 'topic')),
  CONSTRAINT kit_groups_id_format  CHECK (id <> '' AND id NOT GLOB '*[^a-z0-9-]*')
) STRICT;

-- "Overlays" ab apna page hai: picture category tabhi rahe jab koi picture usme ho
INSERT INTO kit_groups_new (kind, id, label, sort_order)
  SELECT kind, id, label, sort_order FROM kit_groups g
  WHERE NOT (g.kind = 'picture' AND g.id = 'overlays' AND NOT EXISTS (SELECT 1 FROM resources r WHERE r.kind = 'picture' AND r.group_id = 'overlays'));
INSERT INTO kit_groups_new (kind, id, label, sort_order) VALUES
  ('overlay', 'light-leaks', 'Light leaks', 1),
  ('overlay', 'film-grain', 'Film grain', 2),
  ('overlay', 'dust-scratches', 'Dust and scratches', 3),
  ('overlay', 'particles', 'Particles', 4),
  ('overlay', 'smoke-fog', 'Smoke and fog', 5),
  ('overlay', 'glitch', 'Glitch', 6),
  ('overlay', 'frames', 'Frames and borders', 7),
  ('topic', 'basics', 'Basics', 1),
  ('topic', 'transitions', 'Transitions', 2),
  ('topic', 'velocity', 'Velocity and speed', 3),
  ('topic', 'effects', 'Effects', 4),
  ('topic', 'colour', 'Colour and CC', 5),
  ('topic', 'text', 'Text and titles', 6),
  ('topic', 'masking', 'Masking', 7),
  ('topic', 'audio-sync', 'Audio sync', 8),
  ('topic', 'export', 'Quality and export', 9);

CREATE TABLE resources_new (
  id                  INTEGER PRIMARY KEY,
  kind                TEXT NOT NULL,
  title               TEXT NOT NULL,
  -- Music: artist. Tutorial: YouTube channel
  artist              TEXT,
  -- Music: genre, SFX: folder, picture / overlay: category, tutorial: app (kit_groups)
  group_id            TEXT,
  -- Tutorial ka topic: kit_groups kind 'topic'. Yahan FK nahi (kind alag hai), rok db/queries/kit.ts mein
  topic_id            TEXT,
  -- Tutorial: beginner / intermediate / advanced
  level               TEXT,
  -- Picture / overlay ka asli size pixels mein (gallery isi se chaudi / khadi tay karti hai)
  width               INTEGER,
  height              INTEGER,
  -- Overlay: background transparent hai ya nahi
  transparent         INTEGER NOT NULL DEFAULT 0,
  source_id           INTEGER REFERENCES sources (id) ON DELETE RESTRICT,
  character_id        INTEGER REFERENCES characters (id) ON DELETE RESTRICT,
  -- Creator ka likha naya naam: characters mein tabhi judta hai jab owner approve kare
  new_character       TEXT,
  new_character_image TEXT,
  -- REAL: kai SFX ek second se chhote hote hain
  duration_seconds    REAL,
  -- Audio ki asli waveform: 0-100 ke numbers ka JSON array (browser upload ke waqt nikalta hai)
  peaks               TEXT,
  size_bytes          INTEGER,
  credit              TEXT NOT NULL DEFAULT '',
  -- Picture / overlay / tutorial ka preview, music ka cover
  image_url           TEXT,
  host                TEXT NOT NULL DEFAULT 'r2',
  file_key            TEXT UNIQUE,
  external_url        TEXT,
  status              TEXT NOT NULL DEFAULT 'draft',
  reject_reason       TEXT,
  duplicate_ok        INTEGER NOT NULL DEFAULT 0,
  duplicate_note      TEXT,
  -- NULL = account delete ho gaya
  uploaded_by         TEXT REFERENCES users (id) ON DELETE SET NULL,
  published_at        TEXT,
  created_at          TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  deleted_at          TEXT,
  FOREIGN KEY (kind, group_id) REFERENCES kit_groups_new (kind, id) ON DELETE RESTRICT,
  CONSTRAINT resources_status_valid  CHECK (status IN ('draft', 'pending', 'rejected', 'published', 'hidden')),
  CONSTRAINT resources_numbers_valid CHECK (duration_seconds >= 0 AND size_bytes >= 0 AND width > 0 AND height > 0),
  CONSTRAINT resources_bools         CHECK (duplicate_ok IN (0, 1) AND transparent IN (0, 1)),
  CONSTRAINT resources_one_character CHECK (character_id IS NULL OR new_character IS NULL),
  -- Har kind ke zaroori fields. IS NOT NULL / COALESCE: NULL pe CHECK chup-chaap paas ho jaata hai
  CONSTRAINT resources_kind_fields CHECK (
    (kind = 'music' AND group_id IS NOT NULL AND artist IS NOT NULL)
    OR (kind = 'sfx' AND group_id IS NOT NULL)
    OR (kind = 'voice-line' AND group_id IS NULL AND source_id IS NOT NULL)
    OR (kind IN ('picture', 'overlay') AND group_id IS NOT NULL AND image_url IS NOT NULL)
    OR (kind = 'tutorial' AND group_id IS NOT NULL AND COALESCE(level, '') IN ('beginner', 'intermediate', 'advanced') AND image_url IS NOT NULL)
  ),
  CONSTRAINT resources_host_target CHECK (
    (host = 'r2' AND kind <> 'tutorial' AND file_key IS NOT NULL AND external_url IS NULL)
    OR (host IN ('mega', 'drive') AND kind <> 'tutorial' AND external_url IS NOT NULL AND file_key IS NULL)
    OR (host = 'youtube' AND kind = 'tutorial' AND external_url IS NOT NULL AND file_key IS NULL)
  )
) STRICT;

INSERT INTO resources_new (id, kind, title, artist, group_id, level, width, height, source_id, character_id, new_character, new_character_image, duration_seconds,
    peaks, size_bytes, credit, image_url, host, file_key, external_url, status, reject_reason, duplicate_ok, duplicate_note, uploaded_by, published_at,
    created_at, updated_at, deleted_at)
  SELECT id, kind, title, artist, group_id, level, width, height, source_id, character_id, new_character, new_character_image, duration_seconds,
    peaks, size_bytes, credit, image_url, host, file_key, external_url, status, reject_reason, duplicate_ok, duplicate_note, uploaded_by, published_at,
    created_at, updated_at, deleted_at FROM resources;

DROP TABLE resources;
DROP TABLE kit_groups;
ALTER TABLE kit_groups_new RENAME TO kit_groups;
ALTER TABLE resources_new RENAME TO resources;
CREATE INDEX resources_kind_idx        ON resources (kind, status, published_at DESC);
CREATE INDEX resources_group_idx       ON resources (kind, group_id);
CREATE INDEX resources_source_id_idx   ON resources (source_id);
CREATE INDEX resources_character_idx   ON resources (character_id);
CREATE INDEX resources_uploaded_by_idx ON resources (uploaded_by, created_at DESC);
CREATE INDEX resources_title_idx       ON resources (kind, title COLLATE NOCASE);
CREATE UNIQUE INDEX resources_tutorial_idx ON resources (external_url)
  WHERE kind = 'tutorial' AND deleted_at IS NULL AND status <> 'rejected';

INSERT INTO resource_downloads (resource_id, day, downloads, valid) SELECT resource_id, day, downloads, valid FROM keep_resource_downloads;
INSERT INTO resource_views (resource_id, day, views) SELECT resource_id, day, views FROM keep_resource_views;
INSERT INTO discord_audio_posts SELECT * FROM keep_audio_posts;
UPDATE reports SET pack_id = (SELECT k.pack_id FROM keep_reports k WHERE k.id = reports.id), resource_id = (SELECT k.resource_id FROM keep_reports k WHERE k.id = reports.id)
  WHERE id IN (SELECT id FROM keep_reports);

-- ---------- uploads: overlay files ----------
CREATE TABLE uploads_new (
  id            TEXT PRIMARY KEY,
  user_id       TEXT REFERENCES users (id) ON DELETE SET NULL,
  kind          TEXT NOT NULL,
  name          TEXT NOT NULL,
  size_bytes    INTEGER NOT NULL,
  last_modified INTEGER NOT NULL DEFAULT 0,
  file_key      TEXT NOT NULL UNIQUE,
  r2_upload_id  TEXT NOT NULL,
  status        TEXT NOT NULL DEFAULT 'uploading',
  crc32         INTEGER,
  created_at    TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ready_at      TEXT,
  CONSTRAINT uploads_kind_valid   CHECK (kind IN ('pack-video', 'clip', 'music', 'sfx', 'voice-line', 'picture', 'overlay', 'sponsor-video')),
  CONSTRAINT uploads_status_valid CHECK (status IN ('uploading', 'ready', 'deleting')),
  CONSTRAINT uploads_size_valid   CHECK (size_bytes > 0)
) STRICT;
INSERT INTO uploads_new (id, user_id, kind, name, size_bytes, last_modified, file_key, r2_upload_id, status, crc32, created_at, ready_at)
  SELECT id, user_id, kind, name, size_bytes, last_modified, file_key, r2_upload_id, status, crc32, created_at, ready_at FROM uploads;
DROP TABLE uploads;
ALTER TABLE uploads_new RENAME TO uploads;
CREATE INDEX uploads_user_idx   ON uploads (user_id, kind);
CREATE INDEX uploads_status_idx ON uploads (status, created_at);
INSERT INTO upload_parts (upload_id, part, etag, created_at) SELECT upload_id, part, etag, created_at FROM keep_upload_parts;

-- ---------- creator_applications: overlays ke liye bhi apply ----------
CREATE TABLE creator_applications_new (
  id           INTEGER PRIMARY KEY,
  user_id      TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  kind         TEXT NOT NULL,
  categories   TEXT NOT NULL DEFAULT '[]',
  links        TEXT NOT NULL DEFAULT '[]',
  -- Moderator application mein khaali
  sample       TEXT NOT NULL DEFAULT '',
  pace         TEXT NOT NULL,
  about        TEXT NOT NULL DEFAULT '',
  -- Moderator: { timezone, experience, why }
  answers      TEXT NOT NULL DEFAULT '{}',
  from_discord INTEGER NOT NULL DEFAULT 0,
  status       TEXT NOT NULL DEFAULT 'pending',
  reason       TEXT,
  granted      TEXT,
  decided_by   TEXT REFERENCES users (id) ON DELETE SET NULL,
  decided_at   TEXT,
  created_at   TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT applications_kind_valid   CHECK (kind IN ('packs', 'music', 'sfx', 'voice-line', 'picture', 'overlay', 'tutorial', 'moderator')),
  CONSTRAINT applications_pace_valid   CHECK (pace IN ('daily', 'weekly', 'monthly', 'sometimes')),
  CONSTRAINT applications_status_valid CHECK (status IN ('pending', 'approved', 'rejected')),
  CONSTRAINT applications_discord_bool CHECK (from_discord IN (0, 1)),
  CONSTRAINT applications_reason       CHECK (status <> 'rejected' OR reason IS NOT NULL)
) STRICT;
INSERT INTO creator_applications_new (id, user_id, kind, categories, links, sample, pace, about, answers, from_discord, status, reason, granted, decided_by, decided_at, created_at)
  SELECT id, user_id, kind, categories, links, sample, pace, about, answers, from_discord, status, reason, granted, decided_by, decided_at, created_at FROM creator_applications;
DROP TABLE creator_applications;
ALTER TABLE creator_applications_new RENAME TO creator_applications;
CREATE UNIQUE INDEX applications_one_pending ON creator_applications (user_id) WHERE status = 'pending';
CREATE INDEX applications_status_idx ON creator_applications (status, id DESC);
CREATE INDEX applications_user_idx   ON creator_applications (user_id, id DESC);

DROP TABLE keep_pack_downloads;
DROP TABLE keep_pack_clips;
DROP TABLE keep_pack_views;
DROP TABLE keep_saved_packs;
DROP TABLE keep_resource_downloads;
DROP TABLE keep_resource_views;
DROP TABLE keep_audio_posts;
DROP TABLE keep_requests;
DROP TABLE keep_reports;
DROP TABLE keep_upload_parts;

-- ---------- sources: status + genres ----------
-- `status` ab koi nahi padhta. Hatana mana hai (uske CHECK mein uska naam hai), isliye khaali kar dete hain.
ALTER TABLE sources ADD COLUMN stage TEXT CONSTRAINT sources_stage_valid CHECK (stage IN ('new', 'working', 'remaking', 'completed'));
UPDATE sources SET stage = status, status = NULL;
-- ["Action", "Drama"]
ALTER TABLE sources ADD COLUMN genres TEXT NOT NULL DEFAULT '[]';

-- ---------- Cast, voice cast, director, creator, studio ----------
CREATE TABLE people (
  id         INTEGER PRIMARY KEY,
  slug       TEXT NOT NULL UNIQUE,
  name       TEXT NOT NULL,
  -- studio bhi yahin: games ka developer, anime ka studio
  kind       TEXT NOT NULL DEFAULT 'person',
  image_url  TEXT,
  -- "tmdb:3223", "anilist:95011", "anilist-studio:569", "steam-dev:rockstar". Ek hi bande ki do profile na bane. Haath se jode ka NULL
  ref        TEXT UNIQUE,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT people_slug_format CHECK (slug <> '' AND slug NOT GLOB '*[^a-z0-9-]*'),
  CONSTRAINT people_kind_valid  CHECK (kind IN ('person', 'studio'))
) STRICT;
CREATE INDEX people_name_idx ON people (name COLLATE NOCASE);

CREATE TABLE source_people (
  source_id  INTEGER NOT NULL REFERENCES sources (id) ON DELETE CASCADE,
  person_id  INTEGER NOT NULL REFERENCES people (id) ON DELETE CASCADE,
  role       TEXT NOT NULL,
  -- Kaunsa character nibhaya ("Tony Stark")
  character  TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (source_id, person_id, role),
  CONSTRAINT source_people_role_valid CHECK (role IN ('cast', 'voice', 'director', 'creator', 'studio'))
) STRICT;
CREATE INDEX source_people_person_idx ON source_people (person_id);

-- Do profile jodi (merge) toh purani wali ki ref yahan: agla import wahi jodi hui profile le, dobara na banaye
CREATE TABLE person_aliases (
  ref       TEXT PRIMARY KEY,
  person_id INTEGER NOT NULL REFERENCES people (id) ON DELETE CASCADE
) STRICT;
CREATE INDEX person_aliases_person_idx ON person_aliases (person_id);
