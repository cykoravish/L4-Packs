-- Badi files ke upload (Phase 2 step 2). Ek row = `FILES` bucket ki ek file, shuru hone se lekar delete hone tak.
CREATE TABLE uploads (
  id            TEXT PRIMARY KEY,
  user_id       TEXT REFERENCES users (id) ON DELETE SET NULL,
  kind          TEXT NOT NULL,
  -- Uploader ke computer pe file ka naam, size, date. Wahi file dobara chune toh isi se pehchaan ke aage badhta hai
  name          TEXT NOT NULL,
  size_bytes    INTEGER NOT NULL,
  last_modified INTEGER NOT NULL DEFAULT 0,
  file_key      TEXT NOT NULL UNIQUE,
  -- R2 ka multipart upload id
  r2_upload_id  TEXT NOT NULL,
  -- deleting: R2 se hatna baaki hai (fail ho toh roz ka cleanup dobara karta hai)
  status        TEXT NOT NULL DEFAULT 'uploading',
  -- Sirf clips: ZIP banate waqt chahiye (docs/pack-system-spec.md §8)
  crc32         INTEGER,
  created_at    TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ready_at      TEXT,
  CONSTRAINT uploads_kind_valid   CHECK (kind IN ('pack-video', 'clip', 'music', 'sfx', 'voice-line', 'picture')),
  CONSTRAINT uploads_status_valid CHECK (status IN ('uploading', 'ready', 'deleting')),
  CONSTRAINT uploads_size_valid   CHECK (size_bytes > 0)
) STRICT;

CREATE INDEX uploads_user_idx   ON uploads (user_id, kind);
CREATE INDEX uploads_status_idx ON uploads (status, created_at);

-- Jo tukde R2 tak pahunch gaye. Upload poora hote hi yeh rows hat jaati hain.
CREATE TABLE upload_parts (
  upload_id  TEXT NOT NULL REFERENCES uploads (id) ON DELETE CASCADE,
  part       INTEGER NOT NULL,
  etag       TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (upload_id, part)
) STRICT, WITHOUT ROWID;

-- "Yeh file kisi pack mein lagi hai?" jaldi pata chale
CREATE INDEX packs_file_key_idx     ON packs (file_key);
CREATE INDEX resources_file_key_idx ON resources (file_key);

-- Owner ki settings: ek key = ek JSON (abhi 'storage', aage downloads / gateway)
CREATE TABLE settings (
  key        TEXT PRIMARY KEY,
  value      TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
) STRICT;
