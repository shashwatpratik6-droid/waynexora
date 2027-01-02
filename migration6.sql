-- Require fresh authorization for privileged work.
CREATE TABLE staff_keys(
    owner TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    rp TEXT NOT NULL,
    credential_id BLOB UNIQUE NOT NULL,
    credential BLOB NOT NULL
);
CREATE TABLE key_challenges(
    token TEXT PRIMARY KEY REFERENCES sessions(token) ON DELETE CASCADE,
    purpose TEXT NOT NULL,
    state TEXT NOT NULL,
    expires INTEGER NOT NULL
);
CREATE TABLE staff_proofs(
    token TEXT PRIMARY KEY REFERENCES sessions(token) ON DELETE CASCADE,
    expires INTEGER NOT NULL
);
CREATE TABLE helper_clearance(
    owner TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    expires INTEGER NOT NULL
);
CREATE VIEW eligible_helpers AS
    SELECT owner FROM helper_clearance WHERE expires>unixepoch();
CREATE TRIGGER end_clearance AFTER DELETE ON helper_clearance BEGIN
    UPDATE users SET helper=0,until_at=0 WHERE id=OLD.owner;
    UPDATE requests SET status='closed' WHERE recipient=OLD.owner AND status IN ('pending','accepted');
END;
CREATE TRIGGER suspended_clearance AFTER UPDATE OF suspended ON users WHEN NEW.suspended=1 BEGIN
    DELETE FROM helper_clearance WHERE owner=NEW.id;
END;
UPDATE users SET helper=0,until_at=0;
DELETE FROM sessions WHERE owner IN (SELECT id FROM users WHERE role<>'member');
CREATE INDEX pending_priority ON entries(status,visibility,urgent DESC,id);
PRAGMA user_version=6;
