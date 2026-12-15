CREATE TABLE updates (
  id TEXT PRIMARY KEY NOT NULL,
  published TEXT NOT NULL,
  body TEXT NOT NULL,
  photos TEXT NOT NULL,
  link TEXT,
  batch TEXT NOT NULL UNIQUE
);
CREATE INDEX updates_by_time ON updates(published DESC, id DESC);

CREATE TABLE pending_uploads (
  batch TEXT PRIMARY KEY NOT NULL,
  count INTEGER NOT NULL,
  started INTEGER NOT NULL DEFAULT (unixepoch())
);
