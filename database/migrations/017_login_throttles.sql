-- Migration 017: limit repeated failed school sign-ins.
-- One row per attempted email, stored as a hash because unknown addresses (and
-- anything mistyped into the email field) are counted too.

CREATE TABLE IF NOT EXISTS login_throttles (
  email_hash CHAR(64) NOT NULL,
  failures INT UNSIGNED NOT NULL DEFAULT 0,
  last_attempt_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (email_hash),
  KEY login_throttles_last_attempt_index (last_attempt_at)
);
