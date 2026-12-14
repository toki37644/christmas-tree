CREATE TABLE rooms (
  id TEXT PRIMARY KEY NOT NULL,
  owner TEXT NOT NULL UNIQUE,
  invite TEXT UNIQUE
);
--> statement-breakpoint
CREATE TABLE cards (
  id TEXT PRIMARY KEY NOT NULL,
  room TEXT NOT NULL REFERENCES rooms(id),
  author TEXT NOT NULL,
  request_key TEXT NOT NULL,
  name TEXT NOT NULL,
  message TEXT NOT NULL,
  x REAL NOT NULL,
  y REAL NOT NULL,
  anchor TEXT NOT NULL,
  UNIQUE(room,author,request_key)
);
--> statement-breakpoint
CREATE TABLE gifts (
  id TEXT PRIMARY KEY NOT NULL,
  room TEXT NOT NULL REFERENCES rooms(id),
  author TEXT NOT NULL,
  request_key TEXT NOT NULL,
  name TEXT NOT NULL,
  wrap TEXT NOT NULL,
  message TEXT NOT NULL,
  image BLOB,
  opened INTEGER NOT NULL DEFAULT 0,
  UNIQUE(room,author,request_key)
);
