-- Migration 019: Control Center super admins working inside a school.
-- One row per visit: who entered, which school, as which account, and when it ended.

CREATE TABLE IF NOT EXISTS control_school_access (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  token_hash CHAR(64) NOT NULL,
  control_user_id BIGINT UNSIGNED NOT NULL,
  control_session_id BIGINT UNSIGNED NOT NULL,
  school_id VARCHAR(64) NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ended_at DATETIME NULL,
  PRIMARY KEY (id),
  UNIQUE KEY control_school_access_token_unique (token_hash),
  KEY control_school_access_school_index (school_id, created_at)
);
