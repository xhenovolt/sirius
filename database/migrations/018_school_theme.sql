-- Migration 018: each school's own theme (a palette code and sidebar style, as JSON text).

ALTER TABLE schools
  ADD COLUMN IF NOT EXISTS theme VARCHAR(200) NULL;
