-- Application-level audit guardrails. The Windows account still controls the files.
CREATE TRIGGER audit_no_update BEFORE UPDATE ON audit BEGIN SELECT RAISE(ABORT,'Append-only audit'); END;
CREATE TRIGGER audit_no_delete BEFORE DELETE ON audit BEGIN SELECT RAISE(ABORT,'Append-only audit'); END;
CREATE INDEX published_topics ON entries(topic,status,parent,id);
CREATE INDEX child_posts ON entries(parent,status,id);
CREATE INDEX case_priority ON cases(status,urgent,id);
CREATE INDEX chat_pages ON messages(request_id,id);
CREATE INDEX audit_time ON audit(at);
CREATE INDEX expiry ON sessions(expires);
CREATE INDEX reaction_target ON reactions(target);
CREATE INDEX message_quota ON messages(owner,created);
PRAGMA user_version=4;
