CREATE TABLE account_deletion (
  user_id TEXT PRIMARY KEY NOT NULL,
  requested_at INTEGER NOT NULL,
  next_attempt INTEGER NOT NULL DEFAULT 0
);
