PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS customers (
 id TEXT PRIMARY KEY,
 name TEXT NOT NULL CHECK(length(name) BETWEEN 1 AND 40),
 first_request_id TEXT NOT NULL,
 guest_index INTEGER NOT NULL,
 created_at INTEGER NOT NULL,
 UNIQUE(first_request_id, guest_index)
);
CREATE TABLE IF NOT EXISTS customer_visits (
 customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
 visit_id TEXT NOT NULL,
 business_day TEXT NOT NULL,
 time INTEGER NOT NULL,
 first_visit INTEGER NOT NULL CHECK(first_visit IN (0,1)),
 cast_ids TEXT NOT NULL DEFAULT '[]',
 cancelled INTEGER NOT NULL DEFAULT 0 CHECK(cancelled IN (0,1)),
 PRIMARY KEY(customer_id,visit_id),
 UNIQUE(customer_id,business_day)
);
CREATE INDEX IF NOT EXISTS customer_visits_time ON customer_visits(time);
CREATE INDEX IF NOT EXISTS customers_name ON customers(name);
