-- A player is a random id and a hashed browser key. No email, no password, no address
CREATE TABLE IF NOT EXISTS players (id TEXT PRIMARY KEY, key TEXT NOT NULL UNIQUE, name TEXT, hidden INTEGER NOT NULL DEFAULT 0, made INTEGER NOT NULL);
-- One row per player per day, and the primary key is what allows only one. place: inches from the pin, 0 for an ace, a million more for OB
CREATE TABLE IF NOT EXISTS scores (day INTEGER NOT NULL, player TEXT NOT NULL REFERENCES players(id), throw TEXT NOT NULL, ft REAL NOT NULL, zone INTEGER NOT NULL, place INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (day, player)) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS board ON scores (day, place, at);
CREATE INDEX IF NOT EXISTS log ON scores (player, day);
