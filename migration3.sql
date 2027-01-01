ALTER TABLE users ADD COLUMN passhash TEXT;
ALTER TABLE users ADD COLUMN recovery TEXT;
ALTER TABLE users ADD COLUMN totp TEXT;
ALTER TABLE users ADD COLUMN used_step INTEGER DEFAULT -1;
CREATE UNIQUE INDEX recovery_codes ON users(recovery);
CREATE TABLE enrollment(owner TEXT PRIMARY KEY REFERENCES users ON DELETE CASCADE,token TEXT REFERENCES sessions ON DELETE CASCADE,seed TEXT NOT NULL,expires INTEGER);
CREATE TABLE security_events(id INTEGER PRIMARY KEY,owner TEXT REFERENCES users ON DELETE CASCADE,event TEXT NOT NULL,at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX sessions_by_owner ON sessions(owner);
CREATE TABLE attempts(bucket TEXT PRIMARY KEY,started INTEGER NOT NULL,attempts INTEGER NOT NULL);
ALTER TABLE visits ADD COLUMN seen INTEGER;
UPDATE visits SET seen=unixepoch();
CREATE TRIGGER visit_time AFTER INSERT ON visits BEGIN UPDATE visits SET seen=unixepoch() WHERE visitor=NEW.visitor; END;
CREATE TABLE checkins(owner TEXT PRIMARY KEY REFERENCES users ON DELETE CASCADE,due INTEGER NOT NULL,answer TEXT);
INSERT INTO checkins(owner,due) SELECT owner,unixepoch()+604800 FROM votes WHERE followup=1;
ALTER TABLE requests ADD COLUMN closed_at INTEGER;
UPDATE requests SET closed_at=unixepoch() WHERE status IN ('closed','declined');
CREATE TRIGGER mark_closed AFTER UPDATE OF status ON requests WHEN NEW.status IN ('closed','declined') AND OLD.closed_at IS NULL
BEGIN UPDATE requests SET closed_at=unixepoch() WHERE id=NEW.id; END;
PRAGMA user_version=3;
