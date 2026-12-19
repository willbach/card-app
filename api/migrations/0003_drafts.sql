-- Version 0 stages photos before the first manifest. A negative revision
-- tombstones a discarded ID so late writes cannot resurrect it.
CREATE TABLE scan_drafts (
  owner TEXT NOT NULL, draft TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 0,
  updated INTEGER NOT NULL,
  summary TEXT, manifest TEXT, images TEXT,
  PRIMARY KEY(owner,draft)
);
CREATE INDEX draft_recent ON scan_drafts(owner,updated DESC) WHERE version>0;

CREATE TABLE scan_images (
  owner TEXT NOT NULL, draft TEXT NOT NULL, image TEXT NOT NULL,
  object_key TEXT NOT NULL, digest TEXT NOT NULL, expires INTEGER,
  PRIMARY KEY(owner,draft,image),
  FOREIGN KEY(owner,draft) REFERENCES scan_drafts(owner,draft) ON DELETE CASCADE
);
CREATE INDEX draft_expiry ON scan_images(expires);

-- Reserve cleanup before writing an immutable object to R2. The same
-- transaction which publishes a pointer removes it from the cleanup queue.
CREATE TABLE scan_cleanup (object_key TEXT PRIMARY KEY NOT NULL, after_ms INTEGER NOT NULL);
CREATE INDEX draft_cleanup_due ON scan_cleanup(after_ms);
CREATE TRIGGER scan_image_ready AFTER INSERT ON scan_images BEGIN
  DELETE FROM scan_cleanup WHERE object_key=NEW.object_key;
END;
CREATE TRIGGER scan_image_removed AFTER DELETE ON scan_images BEGIN
  INSERT OR IGNORE INTO scan_cleanup VALUES(OLD.object_key,0);
END;
CREATE TRIGGER scan_manifest_changed AFTER UPDATE OF manifest ON scan_drafts BEGIN
  DELETE FROM scan_cleanup WHERE object_key=NEW.manifest;
  INSERT OR IGNORE INTO scan_cleanup SELECT OLD.manifest,0 WHERE OLD.manifest IS NOT NULL;
  UPDATE scan_images SET expires=NULL WHERE owner=NEW.owner AND draft=NEW.draft
    AND image IN (SELECT value FROM json_each(NEW.images));
  UPDATE scan_images SET expires=NEW.updated+86400000 WHERE owner=NEW.owner AND draft=NEW.draft
    AND expires IS NULL AND image NOT IN (SELECT value FROM json_each(NEW.images));
END;
