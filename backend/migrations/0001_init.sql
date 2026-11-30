-- Kora initial schema (Cloudflare D1 / SQLite)
-- Author: GRUS HQ
-- All user data tables reference users(id) with ON DELETE CASCADE and are indexed by user_id.

CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  height_cm REAL,
  birth_date TEXT,
  preferred_lang TEXT NOT NULL DEFAULT 'pt-PT',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE external_connections (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  provider TEXT NOT NULL,
  access_token TEXT NOT NULL,
  refresh_token TEXT,
  expires_at INTEGER,
  external_athlete_id TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE weight_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  weight_kg REAL NOT NULL,
  bmi REAL,
  measured_at TEXT NOT NULL,
  note TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE daily_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  log_date TEXT NOT NULL,
  sleep_hours REAL,
  sleep_quality INTEGER,
  energy_level INTEGER,
  water_ml INTEGER,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE vital_signs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  systolic INTEGER,
  diastolic INTEGER,
  resting_hr INTEGER,
  temperature_c REAL,
  measured_at TEXT NOT NULL,
  note TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE activities (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'manual',
  external_id TEXT,
  activity_type TEXT NOT NULL,
  duration_min REAL,
  distance_km REAL,
  avg_hr INTEGER,
  activity_date TEXT NOT NULL,
  note TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE clinical_notes (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  record_date TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_weight_logs_user_measured
  ON weight_logs (user_id, measured_at);

CREATE INDEX IF NOT EXISTS idx_daily_logs_user_date
  ON daily_logs (user_id, log_date);

CREATE INDEX IF NOT EXISTS idx_vital_signs_user_measured
  ON vital_signs (user_id, measured_at);

CREATE INDEX IF NOT EXISTS idx_activities_user_date
  ON activities (user_id, activity_date);

CREATE INDEX IF NOT EXISTS idx_clinical_notes_user_record
  ON clinical_notes (user_id, record_date);
