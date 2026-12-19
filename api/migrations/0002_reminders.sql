-- An authenticated user's private planner and projected next occurrences.
-- Triggers atomically reconcile device work on plan edits, rollovers and
-- registrations, without re-enqueueing an already delivered due instant.
CREATE TABLE reminder_plans (
  user_id TEXT PRIMARY KEY NOT NULL,
  version INTEGER NOT NULL,
  snapshot TEXT NOT NULL,
  events TEXT NOT NULL,
  rollover_at INTEGER
);
CREATE INDEX reminder_rollover ON reminder_plans(rollover_at);

CREATE TABLE reminder_devices (
  token TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  registered_at INTEGER NOT NULL
);
CREATE INDEX reminder_device_user ON reminder_devices(user_id);

CREATE TABLE reminder_push (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  token TEXT NOT NULL REFERENCES reminder_devices(token) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  entry_id TEXT NOT NULL,
  stamp TEXT NOT NULL,
  due_at INTEGER NOT NULL,
  state TEXT NOT NULL DEFAULT 'pending',
  next_at INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  ticket TEXT,
  accepted_at INTEGER,
  UNIQUE (user_id, token, entry_id, stamp, due_at)
);
CREATE INDEX reminder_push_due ON reminder_push(state,next_at);
CREATE INDEX reminder_push_device ON reminder_push(token);

CREATE TRIGGER reminder_device_added AFTER INSERT ON reminder_devices BEGIN
  INSERT OR IGNORE INTO reminder_push(user_id,token,entry_id,stamp,due_at,next_at)
    SELECT NEW.user_id, NEW.token, j.value->>'id', j.value->>'stamp', j.value->>'at', j.value->>'at'
    FROM reminder_plans p, json_each(p.events) j WHERE p.user_id=NEW.user_id;
END;

CREATE TRIGGER reminder_plan_created AFTER INSERT ON reminder_plans BEGIN
  INSERT OR IGNORE INTO reminder_push(user_id,token,entry_id,stamp,due_at,next_at)
    SELECT NEW.user_id, d.token, j.value->>'id', j.value->>'stamp', j.value->>'at', j.value->>'at'
    FROM reminder_devices d, json_each(NEW.events) j WHERE d.user_id=NEW.user_id;
END;

CREATE TRIGGER reminder_plan_changed AFTER UPDATE OF events ON reminder_plans BEGIN
  DELETE FROM reminder_push WHERE user_id=NEW.user_id AND state='pending'
    AND (entry_id,stamp,due_at) NOT IN (
      SELECT j.value->>'id', j.value->>'stamp', j.value->>'at' FROM json_each(NEW.events) j
    );
  INSERT OR IGNORE INTO reminder_push(user_id,token,entry_id,stamp,due_at,next_at)
    SELECT NEW.user_id, d.token, j.value->>'id', j.value->>'stamp', j.value->>'at', j.value->>'at'
    FROM reminder_devices d, json_each(NEW.events) j WHERE d.user_id=NEW.user_id;
END;
