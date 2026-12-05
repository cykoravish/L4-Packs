-- Login (Phase C): Better Auth ke 4 tables, Discord login ke liye.
-- Better Auth khud in tables mein likhta / padhta hai (src/lib/auth.ts). Column naam snake_case,
-- auth.ts mein `fields` se map kiye hain (Better Auth default camelCase rakhta hai).
--
-- Fark baaki tables se:
-- - id TEXT hai (Better Auth random string banata hai), INTEGER nahi
-- - time ISO TEXT hai ("2026-12-04T10:15:00.000Z"), CURRENT_TIMESTAMP wala format nahi.
--   parseDbTime() (types.ts) dono samajhta hai.

-- Har login karne wala banda. role + permissions hamare apne columns hain (admin panel, Phase D).
CREATE TABLE users (
  id             TEXT PRIMARY KEY,
  name           TEXT NOT NULL,
  email          TEXT NOT NULL UNIQUE,
  email_verified INTEGER NOT NULL DEFAULT 0,
  image          TEXT,
  -- 'user' = normal visitor, 'staff' = helper (permissions ke hisaab se), 'owner' = client (sab kuch)
  role           TEXT NOT NULL DEFAULT 'user',
  -- Staff ke permission flags, JSON array: ["pack.upload.scenepack", "request.manage"]
  permissions    TEXT NOT NULL DEFAULT '[]',
  created_at     TEXT NOT NULL,
  updated_at     TEXT NOT NULL,
  CONSTRAINT users_email_verified_bool CHECK (email_verified IN (0, 1)),
  CONSTRAINT users_role_valid          CHECK (role IN ('user', 'staff', 'owner')),
  CONSTRAINT users_permissions_json    CHECK (json_valid(permissions) AND json_type(permissions) = 'array')
) STRICT;

-- Login session: browser ki cookie mein `token` hota hai
CREATE TABLE sessions (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  token      TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  ip_address TEXT,
  user_agent TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
) STRICT;

CREATE INDEX sessions_user_idx ON sessions (user_id);

-- Login ka tareeka: abhi sirf Discord. account_id = Discord user id, provider_id = 'discord'.
-- Discord ke tokens yahan rehte hain (baad mein Discord server roles ke kaam aayenge).
CREATE TABLE accounts (
  id                       TEXT PRIMARY KEY,
  user_id                  TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  account_id               TEXT NOT NULL,
  provider_id              TEXT NOT NULL,
  access_token             TEXT,
  refresh_token            TEXT,
  id_token                 TEXT,
  access_token_expires_at  TEXT,
  refresh_token_expires_at TEXT,
  scope                    TEXT,
  password                 TEXT,
  created_at               TEXT NOT NULL,
  updated_at               TEXT NOT NULL,
  -- Ek Discord account sirf ek user se juda ho
  CONSTRAINT accounts_provider_unique UNIQUE (provider_id, account_id)
) STRICT;

CREATE INDEX accounts_user_idx ON accounts (user_id);

-- Login ke beech ka temporary data (OAuth state wagairah), kuch minute mein expire
CREATE TABLE verifications (
  id         TEXT PRIMARY KEY,
  identifier TEXT NOT NULL,
  value      TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
) STRICT;

CREATE INDEX verifications_identifier_idx ON verifications (identifier);
