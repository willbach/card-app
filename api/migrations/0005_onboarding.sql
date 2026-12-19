CREATE TABLE onboarding_v1 (
  exposure_id TEXT PRIMARY KEY NOT NULL,
  variant TEXT NOT NULL CHECK (variant IN ('A','B')),
  shown_at INTEGER NOT NULL,
  user_id TEXT UNIQUE,
  signup_at INTEGER
);
