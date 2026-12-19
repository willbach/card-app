-- Only an explicitly enrolled device has a row. This is separate from the
-- general Pixel credential so future installations cannot opt in implicitly.
CREATE TABLE IF NOT EXISTS spread_access (
 owner TEXT PRIMARY KEY NOT NULL,
 enabled INTEGER NOT NULL DEFAULT 1,
 epoch INTEGER NOT NULL DEFAULT 1,
 last_change TEXT
);
CREATE TABLE IF NOT EXISTS spread_examples (
 owner TEXT NOT NULL, example TEXT NOT NULL, object_key TEXT UNIQUE NOT NULL,
 geometry TEXT NOT NULL, created INTEGER NOT NULL, expires INTEGER NOT NULL,
 PRIMARY KEY(owner,example)
);
CREATE INDEX IF NOT EXISTS spread_expiry ON spread_examples(expires);
CREATE TABLE IF NOT EXISTS spread_cleanup (
 object_key TEXT PRIMARY KEY NOT NULL, due INTEGER NOT NULL
);
CREATE TRIGGER IF NOT EXISTS spread_ready AFTER INSERT ON spread_examples BEGIN
 DELETE FROM spread_cleanup WHERE object_key=NEW.object_key;
 DELETE FROM spread_examples WHERE rowid IN (
   SELECT rowid FROM spread_examples WHERE owner=NEW.owner
   ORDER BY created DESC,rowid DESC LIMIT -1 OFFSET 50
 );
END;
CREATE TRIGGER IF NOT EXISTS spread_retired AFTER DELETE ON spread_examples BEGIN
 INSERT OR IGNORE INTO spread_cleanup VALUES(OLD.object_key,0);
END;
