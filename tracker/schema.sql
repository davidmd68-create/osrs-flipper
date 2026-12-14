CREATE TABLE IF NOT EXISTS trades (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts INTEGER NOT NULL,
  person TEXT NOT NULL,
  player TEXT,
  account_hash TEXT,
  slot INTEGER,
  status TEXT,
  item_id INTEGER NOT NULL,
  item_name TEXT,
  qty INTEGER NOT NULL,
  price_each INTEGER NOT NULL,
  target_price INTEGER,
  target_qty INTEGER,
  seller_tax INTEGER DEFAULT 0,
  market_price INTEGER
);
CREATE INDEX IF NOT EXISTS trades_ts ON trades (ts);
CREATE INDEX IF NOT EXISTS trades_person ON trades (person, ts);

CREATE TABLE IF NOT EXISTS state (
  name TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  ts INTEGER NOT NULL
);
