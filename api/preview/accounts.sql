-- No changes to the draft, camera test or device enrollment tables.
CREATE TABLE IF NOT EXISTS pixel_links (
 device TEXT PRIMARY KEY NOT NULL,
 challenge_hash TEXT UNIQUE,
 expires INTEGER NOT NULL,
 account_id TEXT,
 session_id TEXT,
 CHECK((challenge_hash IS NULL AND session_id IS NOT NULL AND account_id IS NOT NULL)
   OR (challenge_hash IS NOT NULL AND session_id IS NULL AND account_id IS NULL))
);
CREATE INDEX IF NOT EXISTS pixel_links_expiry ON pixel_links(expires);
CREATE TABLE IF NOT EXISTS pixel_account_nonces (
 nonce TEXT PRIMARY KEY NOT NULL,
 expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS pixel_account_nonce_expiry ON pixel_account_nonces(expires);
