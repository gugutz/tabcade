CREATE TABLE coin_events (
  day TEXT NOT NULL,
  source TEXT NOT NULL,
  event TEXT NOT NULL,
  total INTEGER NOT NULL,
  PRIMARY KEY (day, source, event)
);
