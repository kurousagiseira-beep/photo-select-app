CREATE TABLE IF NOT EXISTS manual_visits (
 id TEXT PRIMARY KEY,
 business_date TEXT NOT NULL,
 payload TEXT NOT NULL,
 revision INTEGER NOT NULL DEFAULT 1,
 updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS manual_visits_date ON manual_visits(business_date);
CREATE TABLE IF NOT EXISTS manual_visit_audit (
 visit_id TEXT NOT NULL,
 revision INTEGER NOT NULL,
 payload TEXT NOT NULL,
 updated_at INTEGER NOT NULL,
 PRIMARY KEY(visit_id, revision)
);
CREATE TRIGGER IF NOT EXISTS manual_visit_audit_insert AFTER INSERT ON manual_visits
BEGIN
 INSERT INTO manual_visit_audit VALUES (NEW.id, NEW.revision, NEW.payload, NEW.updated_at);
END;
CREATE TRIGGER IF NOT EXISTS manual_visit_audit_update AFTER UPDATE ON manual_visits
BEGIN
 INSERT INTO manual_visit_audit VALUES (NEW.id, NEW.revision, NEW.payload, NEW.updated_at);
END;