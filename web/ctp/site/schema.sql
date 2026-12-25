-- A player is a random id and a hashed browser key. No email, no password, no address
CREATE TABLE IF NOT EXISTS players (id TEXT PRIMARY KEY, key TEXT NOT NULL UNIQUE, name TEXT, hidden INTEGER NOT NULL DEFAULT 0, made INTEGER NOT NULL, gone INTEGER, owner INTEGER NOT NULL DEFAULT 0);
-- gone: a player who asked to be deleted on a day they had already started. Kept without a name so deleting does not buy a second throw, and removed for good once that day is over
CREATE INDEX IF NOT EXISTS leaving ON players (gone) WHERE gone IS NOT NULL;
-- owner: may throw again after their real throw of the day. Those throws are never saved. An invite is the hash of a one-time key that makes one browser an owner
CREATE TABLE IF NOT EXISTS invites (hash TEXT PRIMARY KEY) WITHOUT ROWID;
-- The wind each player was given for a day. The primary key keeps it to one
CREATE TABLE IF NOT EXISTS deals (player TEXT NOT NULL REFERENCES players(id), day INTEGER NOT NULL, mph INTEGER NOT NULL, deg REAL NOT NULL, PRIMARY KEY (player, day)) WITHOUT ROWID;
-- air: a change in the wind during the flight, or null. One row per player per day, and the primary key is what allows only one. place: inches from the pin, 0 for an ace, a million more for OB. lie: where the disc rests and how it tilts, so a later change to the physics never moves an old throw
CREATE TABLE IF NOT EXISTS scores (day INTEGER NOT NULL, player TEXT NOT NULL REFERENCES players(id), throw TEXT NOT NULL, ft REAL NOT NULL, zone INTEGER NOT NULL, place INTEGER NOT NULL, at INTEGER NOT NULL, air TEXT, lie TEXT, PRIMARY KEY (day, player)) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS board ON scores (day, place, at);
CREATE INDEX IF NOT EXISTS log ON scores (player, day);
-- boards: each open day's leaderboard, worked out ahead. It holds names, so deleting a player clears it. until: when to work it out again
CREATE TABLE IF NOT EXISTS boards (day INTEGER PRIMARY KEY, until REAL NOT NULL, data TEXT NOT NULL);
-- counts: totals for a day, such as how many opened the page. Never who
CREATE TABLE IF NOT EXISTS counts (day INTEGER NOT NULL, what TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, what)) WITHOUT ROWID;

-- Accounts. passkeys: the public half of each player's passkeys, which their phone keeps. devices: other browsers signed in to a player, as hashed keys. asks: passkey questions waiting for an answer, for five minutes
CREATE TABLE IF NOT EXISTS passkeys (id TEXT PRIMARY KEY, player TEXT NOT NULL, public TEXT NOT NULL, counter INTEGER NOT NULL, made INTEGER NOT NULL) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS owned ON passkeys (player);
CREATE TABLE IF NOT EXISTS devices (hash TEXT PRIMARY KEY, player TEXT NOT NULL) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS held ON devices (player);
CREATE TABLE IF NOT EXISTS asks (challenge TEXT PRIMARY KEY, until INTEGER NOT NULL) WITHOUT ROWID;
-- verdicts: what an owner thought of a hole after trying it. ok: 1 good, 0 skip
CREATE TABLE IF NOT EXISTS verdicts (hole TEXT PRIMARY KEY, ok INTEGER NOT NULL, note TEXT NOT NULL DEFAULT '', at INTEGER NOT NULL) WITHOUT ROWID;
-- crews: groups of friends, each joined by its code. members: who is in which
CREATE TABLE IF NOT EXISTS crews (code TEXT PRIMARY KEY, name TEXT NOT NULL, made INTEGER NOT NULL) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS members (crew TEXT NOT NULL, player TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (crew, player)) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS joined ON members (player);
-- reminders: where to send a browser's daily reminder, at which hour there, and when that next is. secrets: the key that signs them, made by the server
CREATE TABLE IF NOT EXISTS reminders (endpoint TEXT PRIMARY KEY, player TEXT NOT NULL, zone TEXT NOT NULL, hour INTEGER NOT NULL, due INTEGER NOT NULL) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS due ON reminders (due);
CREATE INDEX IF NOT EXISTS reminded ON reminders (player);
CREATE TABLE IF NOT EXISTS secrets (name TEXT PRIMARY KEY, data TEXT NOT NULL) WITHOUT ROWID;
-- googles: which player a Google sign-in belongs to. id: Google's number for the person, scrambled. No email or name is ever asked for
CREATE TABLE IF NOT EXISTS googles (id TEXT PRIMARY KEY, player TEXT NOT NULL UNIQUE, made INTEGER NOT NULL) WITHOUT ROWID;
