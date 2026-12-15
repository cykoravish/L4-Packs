-- Phase 1: roles + har bande ki alag permissions, suspend / ban, audit log.
--
-- SQLite mein CHECK badalne ke liye table dobara banani padti hai ('creator' role naya hai).
-- Khatra: `DROP TABLE users` pehle uski saari rows delete karta hai, aur ON DELETE CASCADE se sabke
-- sessions + accounts (login) ud jaate. Isliye teeno tables saath mein banti hain:
--   1. users_new, phir sessions_new + accounts_new jo users_new ko point karti hain
--   2. data copy
--   3. purani child tables pehle drop, users aakhir mein (tab use koi point nahi karta)
--   4. rename: SQLite child tables ka REFERENCES bhi khud "users" kar deta hai

CREATE TABLE users_new (
  id              TEXT PRIMARY KEY,
  name            TEXT NOT NULL,
  email           TEXT NOT NULL UNIQUE,
  email_verified  INTEGER NOT NULL DEFAULT 0,
  image           TEXT,
  -- 'user' = visitor, 'creator' = upload karne wala, 'staff' = helper, 'owner' = client (sab kuch).
  -- Creator / staff kya kar sakta hai yeh `permissions` tay karta hai, role nahi.
  role            TEXT NOT NULL DEFAULT 'user',
  -- JSON array: ["upload.pack", "request.manage"]. Poori list src/lib/permissions.ts mein.
  permissions     TEXT NOT NULL DEFAULT '[]',
  -- 'suspended' = login + browse chalta hai, baaki sab band. 'banned' = login hi nahi.
  status          TEXT NOT NULL DEFAULT 'active',
  status_reason   TEXT,
  -- Suspension kab khatam (ISO time). NULL = jab tak owner khud na hataye.
  suspended_until TEXT,
  created_at      TEXT NOT NULL,
  updated_at      TEXT NOT NULL,
  CONSTRAINT users_email_verified_bool CHECK (email_verified IN (0, 1)),
  CONSTRAINT users_role_valid          CHECK (role IN ('user', 'creator', 'staff', 'owner')),
  CONSTRAINT users_permissions_json    CHECK (json_valid(permissions) AND json_type(permissions) = 'array'),
  CONSTRAINT users_status_valid        CHECK (status IN ('active', 'suspended', 'banned')),
  -- Normal user ke paas kabhi permission nahi: role hatao toh permissions bhi hatani padengi
  CONSTRAINT users_plain_no_perms      CHECK (role <> 'user' OR permissions = '[]'),
  -- Owner suspend / ban ho hi nahi sakta, code mein bug ho tab bhi
  CONSTRAINT users_owner_active        CHECK (role <> 'owner' OR status = 'active'),
  CONSTRAINT users_until_if_suspended  CHECK (suspended_until IS NULL OR status = 'suspended')
) STRICT;

CREATE TABLE sessions_new (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users_new (id) ON DELETE CASCADE,
  token      TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  ip_address TEXT,
  user_agent TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
) STRICT;

CREATE TABLE accounts_new (
  id                       TEXT PRIMARY KEY,
  user_id                  TEXT NOT NULL REFERENCES users_new (id) ON DELETE CASCADE,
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
  CONSTRAINT accounts_provider_unique UNIQUE (provider_id, account_id)
) STRICT;

-- Purane flag naam (0008) kabhi use nahi hue, isliye sab [] se shuru. Owner ko flags chahiye hi nahi.
INSERT INTO users_new (id, name, email, email_verified, image, role, permissions, created_at, updated_at)
SELECT id, name, email, email_verified, image, role, '[]', created_at, updated_at FROM users;

INSERT INTO sessions_new (id, user_id, token, expires_at, ip_address, user_agent, created_at, updated_at)
SELECT id, user_id, token, expires_at, ip_address, user_agent, created_at, updated_at FROM sessions;

INSERT INTO accounts_new (id, user_id, account_id, provider_id, access_token, refresh_token, id_token,
                          access_token_expires_at, refresh_token_expires_at, scope, password, created_at, updated_at)
SELECT id, user_id, account_id, provider_id, access_token, refresh_token, id_token,
       access_token_expires_at, refresh_token_expires_at, scope, password, created_at, updated_at FROM accounts;

DROP TABLE sessions;
DROP TABLE accounts;
DROP TABLE users;

ALTER TABLE users_new RENAME TO users;
ALTER TABLE sessions_new RENAME TO sessions;
ALTER TABLE accounts_new RENAME TO accounts;

CREATE INDEX sessions_user_idx ON sessions (user_id);
CREATE INDEX accounts_user_idx ON accounts (user_id);
CREATE INDEX users_role_idx ON users (role);

-- Kisne kya kiya. Sirf INSERT hota hai, code mein kahin UPDATE / DELETE nahi.
-- Foreign key jaan-boojh kar nahi: account delete ho jaaye tab bhi record rahe, isliye naam bhi copy.
CREATE TABLE audit_log (
  id           INTEGER PRIMARY KEY,
  actor_id     TEXT NOT NULL,
  actor_name   TEXT NOT NULL,
  action       TEXT NOT NULL,               -- 'user.access', 'user.status' …
  target_type  TEXT NOT NULL,               -- 'user', 'pack' …
  target_id    TEXT NOT NULL,
  target_label TEXT NOT NULL DEFAULT '',
  details      TEXT NOT NULL DEFAULT '{}',  -- JSON: { before, after, reason }
  created_at   TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT audit_log_details_json CHECK (json_valid(details))
) STRICT;

CREATE INDEX audit_log_target_idx ON audit_log (target_type, target_id);
CREATE INDEX audit_log_actor_idx ON audit_log (actor_id);
