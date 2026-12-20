-- Phase 6 step 2: reports. Do tarah ke:
--   problem   = pack page ka "Report a problem" (kharab file, galat character, quality, mara hua link). Guest bhi.
--   copyright = /dmca page ka notice form (rights holder ka naam, email, kaam, links, signature). Sirf owner dekhta hai.
-- Pack / kit item delete ho jaye tab bhi report (history) bachi rahe: FK SET NULL + item_label mein naam ki copy.
CREATE TABLE reports (
  id            INTEGER PRIMARY KEY,
  kind          TEXT NOT NULL,
  pack_id       INTEGER REFERENCES packs (id) ON DELETE SET NULL,
  resource_id   INTEGER REFERENCES resources (id) ON DELETE SET NULL,
  item_label    TEXT NOT NULL DEFAULT '',
  reason        TEXT NOT NULL,
  details       TEXT NOT NULL DEFAULT '',
  -- Sirf copyright notice ke liye
  contact_name  TEXT,
  contact_email TEXT,
  work          TEXT,
  links         TEXT,
  signature     TEXT,
  status        TEXT NOT NULL DEFAULT 'open',
  -- Team ka note: kya kiya (member / sender ko nahi dikhta)
  note          TEXT,
  user_id       TEXT REFERENCES users (id) ON DELETE SET NULL,
  -- IP ka hash, sirf spam limit ke liye. Ek din baad NULL (queries/reports.ts)
  sender_hash   TEXT,
  handled_by    TEXT REFERENCES users (id) ON DELETE SET NULL,
  created_at    TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  handled_at    TEXT,
  CONSTRAINT reports_kind_valid   CHECK (kind IN ('problem', 'copyright')),
  CONSTRAINT reports_reason_valid CHECK (reason IN ('broken', 'wrong', 'quality', 'link', 'copyright', 'other')),
  CONSTRAINT reports_status_valid CHECK (status IN ('open', 'resolved', 'dismissed')),
  CONSTRAINT reports_copyright_fields CHECK (kind <> 'copyright' OR (contact_name IS NOT NULL AND contact_email IS NOT NULL AND links IS NOT NULL AND signature IS NOT NULL))
) STRICT;

CREATE INDEX reports_status_idx ON reports (status, kind, id DESC);
CREATE INDEX reports_pack_idx ON reports (pack_id);
CREATE INDEX reports_resource_idx ON reports (resource_id);
CREATE INDEX reports_sender_idx ON reports (sender_hash, created_at);
CREATE INDEX reports_created_idx ON reports (created_at);
