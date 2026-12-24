-- One row per player. hash = SHA-256 of the player's secret; the secret itself is never stored.
-- day and changes count how much a player changed today.
CREATE TABLE players (
	id TEXT PRIMARY KEY,
	hash TEXT NOT NULL,
	name TEXT NOT NULL,
	blocked INTEGER NOT NULL DEFAULT 0,
	day INTEGER NOT NULL DEFAULT 0,
	changes INTEGER NOT NULL DEFAULT 0
) WITHOUT ROWID;

-- One row per player and drill: the best score. score and accuracy are in tenths, achieved in seconds since 1970.
-- For the daily challenge drill is the day, such as day-2026-12-24; these rows are deleted after 30 days.
-- course = the score at each second in the form of src/course.js, or NULL.
CREATE TABLE scores (
	player TEXT NOT NULL,
	drill TEXT NOT NULL,
	score INTEGER NOT NULL,
	accuracy INTEGER NOT NULL,
	achieved INTEGER NOT NULL,
	course TEXT,
	PRIMARY KEY (player, drill)
) WITHOUT ROWID;

-- The order of a board: highest score, then who had it first.
CREATE INDEX board ON scores (drill, score DESC, achieved, player);

-- New players per day, so that a flood cannot fill the database. nonce is random and new every day.
CREATE TABLE days (
	day INTEGER PRIMARY KEY,
	players INTEGER NOT NULL,
	nonce TEXT NOT NULL
);

-- New players per day and internet connection. network is a keyed hash that cannot be compared between days, never an
-- address. Rows of days and networks are deleted when their day is over.
CREATE TABLE networks (
	day INTEGER NOT NULL,
	network TEXT NOT NULL,
	players INTEGER NOT NULL,
	PRIMARY KEY (day, network)
) WITHOUT ROWID;
