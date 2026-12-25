CREATE TABLE rooms (
  code TEXT PRIMARY KEY,
  revision INTEGER NOT NULL,
  expires INTEGER NOT NULL,
  state TEXT NOT NULL
);
