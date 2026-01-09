CREATE TABLE IF NOT EXISTS events (
  id BIGSERIAL PRIMARY KEY,
  slot BIGINT NOT NULL,
  signature TEXT NOT NULL,
  idx INT NOT NULL,
  event_type TEXT NOT NULL,
  attestation TEXT,
  data JSONB NOT NULL,
  ts TIMESTAMPTZ DEFAULT now(),
  UNIQUE(signature, idx, event_type)
);

CREATE TABLE IF NOT EXISTS checkpoints (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);