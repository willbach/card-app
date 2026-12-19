CREATE TABLE IF NOT EXISTS request_nonces (
  nonce TEXT PRIMARY KEY NOT NULL,
  expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS nonce_expiry ON request_nonces(expires);
