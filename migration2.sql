ALTER TABLE requests ADD COLUMN topic TEXT;
ALTER TABLE requests ADD COLUMN goal TEXT;
CREATE UNIQUE INDEX public_alias ON users(alias);
CREATE INDEX author ON entries(owner);
CREATE INDEX thread ON messages(request_id);
CREATE INDEX inbox ON requests(recipient);
CREATE TRIGGER clear_case_target AFTER DELETE ON entries
BEGIN
    UPDATE cases SET target=NULL WHERE kind='entry' AND target=OLD.id;
END;
PRAGMA user_version=2;
