-- Kora alpha schema expansion (Cloudflare D1 / SQLite)
-- Aligns daily_logs with docs/ALPHA.md: new metric columns,
-- updated_at audit timestamp, and upsert key UNIQUE(user_id, log_date).
-- weight_logs.bmi stays persisted, computed server-side on write.
-- All rows remain scoped by user_id (AGENTS.md rule 1).

ALTER TABLE daily_logs ADD COLUMN wake_time TEXT;
ALTER TABLE daily_logs ADD COLUMN exercise_min REAL;
ALTER TABLE daily_logs ADD COLUMN study_min REAL;
ALTER TABLE daily_logs ADD COLUMN steps INTEGER;
ALTER TABLE daily_logs ADD COLUMN screen_hours REAL;
ALTER TABLE daily_logs ADD COLUMN junk_intake INTEGER NOT NULL DEFAULT 0;
ALTER TABLE daily_logs ADD COLUMN updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- Upsert key: one daily summary per user per day.
-- SQLite cannot add a UNIQUE constraint via ALTER TABLE, so it is a unique index.
DROP INDEX IF EXISTS idx_daily_logs_user_date;
CREATE UNIQUE INDEX idx_daily_logs_user_date
  ON daily_logs (user_id, log_date);
