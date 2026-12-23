CREATE TABLE reservations (id TEXT PRIMARY KEY, party INTEGER NOT NULL, slot TEXT NOT NULL, status TEXT NOT NULL, created INTEGER DEFAULT (unixepoch()));
