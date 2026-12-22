CREATE TABLE tidal_times (
  day TEXT NOT NULL,
  player TEXT NOT NULL,
  ticks INTEGER NOT NULL CHECK (ticks BETWEEN 1 AND 28800),
  PRIMARY KEY (day, player)
) WITHOUT ROWID;
CREATE INDEX tidal_fastest ON tidal_times(day, ticks, player);
