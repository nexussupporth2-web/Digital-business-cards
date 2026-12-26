-- DIGITAL CARD PRO – run ONCE in your database console

CREATE TABLE IF NOT EXISTS cards (
  slug         TEXT PRIMARY KEY,
  pin          TEXT NOT NULL,
  owner_name   TEXT NOT NULL,
  mobile       TEXT NOT NULL UNIQUE,
  email        TEXT NOT NULL UNIQUE,
  data         TEXT NOT NULL DEFAULT '{}',
  free_until   TEXT NOT NULL,
  premium      INTEGER NOT NULL DEFAULT 0,
  premium_at   TEXT,
  nfc_id       TEXT UNIQUE,
  nfc_until    TEXT,
  fail_count   INTEGER NOT NULL DEFAULT 0,
  locked_until TEXT,
  views        INTEGER NOT NULL DEFAULT 0,
  created_at   TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS codes (
  code       TEXT PRIMARY KEY,
  type       TEXT NOT NULL CHECK (type IN ('premium', 'nfc')),
  created_at TEXT NOT NULL,
  used_by    TEXT,
  used_at    TEXT
);

CREATE TABLE IF NOT EXISTS settings (
  id            INTEGER PRIMARY KEY,
  upi           TEXT NOT NULL DEFAULT '',
  mobile        TEXT NOT NULL DEFAULT '',
  price_premium INTEGER NOT NULL DEFAULT 1199,
  price_nfc     INTEGER NOT NULL DEFAULT 199,
  free_days     INTEGER NOT NULL DEFAULT 365
);
INSERT OR IGNORE INTO settings (id) VALUES (1);

CREATE TABLE IF NOT EXISTS photos (
  id         TEXT PRIMARY KEY,
  slug       TEXT NOT NULL,
  kind       TEXT NOT NULL,
  mime       TEXT NOT NULL,
  data       BLOB NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS photos_slug ON photos (slug);

CREATE TABLE IF NOT EXISTS enquiries (
  id         TEXT PRIMARY KEY,
  slug       TEXT NOT NULL,
  name       TEXT NOT NULL,
  mobile     TEXT NOT NULL,
  message    TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS enquiries_slug ON enquiries (slug, created_at);
