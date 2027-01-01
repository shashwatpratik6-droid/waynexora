-- Reuse existing session shape for portable snapshots and old clients.
CREATE TABLE session_activity(
    token TEXT PRIMARY KEY REFERENCES sessions(token) ON DELETE CASCADE,
    touched INTEGER NOT NULL
);
INSERT INTO session_activity SELECT token,unixepoch() FROM sessions;
CREATE TRIGGER session_clock AFTER INSERT ON sessions BEGIN
    INSERT INTO session_activity VALUES(NEW.token,unixepoch());
END;
CREATE INDEX session_idle ON session_activity(touched);
CREATE TABLE security_counts(day TEXT NOT NULL, category TEXT NOT NULL, total INTEGER NOT NULL, PRIMARY KEY(day,category));
CREATE TRIGGER role_change AFTER UPDATE OF role ON users WHEN OLD.role<>NEW.role BEGIN
    DELETE FROM sessions WHERE owner=NEW.id;
    INSERT INTO security_events(owner,event) VALUES(NEW.id,'Role changed. Sessions ended');
END;
CREATE TRIGGER access_change AFTER UPDATE OF suspended ON users WHEN OLD.suspended<>NEW.suspended BEGIN
    DELETE FROM sessions WHERE owner=NEW.id;
    INSERT INTO security_events(owner,event) VALUES(NEW.id,'Account access changed. Sessions ended');
END;
PRAGMA user_version=5;
