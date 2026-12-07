-- TrendLens 2.0 PostgreSQL Schema (SRS v1.3 Section 3.3 & Task 3)

CREATE TABLE IF NOT EXISTS images (
  id SERIAL PRIMARY KEY,
  item_id TEXT NOT NULL UNIQUE,
  domain TEXT NOT NULL,            -- 'fashion' | 'cars'
  path TEXT NOT NULL,
  taken_on DATE NOT NULL,
  embed_index INT NOT NULL,        -- row index in datasets/processed/{domain}_clip_embeddings.npy
  title TEXT NOT NULL,
  category TEXT,
  style TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_images_domain ON images (domain);

CREATE TABLE IF NOT EXISTS clusters (
  domain TEXT NOT NULL,
  cluster_id INT NOT NULL,
  name TEXT NOT NULL,
  exemplar_image_id INT REFERENCES images(id) ON DELETE SET NULL,
  silhouette_score DOUBLE PRECISION,
  PRIMARY KEY (domain, cluster_id)
);

CREATE TABLE IF NOT EXISTS image_clusters (
  image_id INT NOT NULL REFERENCES images(id) ON DELETE CASCADE,
  algo TEXT NOT NULL,              -- 'kmeans' | 'dbscan'
  cluster_id INT NOT NULL,         -- -1 marks DBSCAN noise
  PRIMARY KEY (image_id, algo)
);

CREATE TABLE IF NOT EXISTS trends (
  domain TEXT NOT NULL,
  cluster_id INT NOT NULL,
  year INT NOT NULL,
  share DOUBLE PRECISION NOT NULL,
  label TEXT NOT NULL,             -- 'Emerging' | 'Declining' | 'Stable'
  PRIMARY KEY (domain, cluster_id, year)
);

CREATE TABLE IF NOT EXISTS forecasts (
  domain TEXT NOT NULL,
  cluster_id INT NOT NULL,
  year INT NOT NULL,
  yhat DOUBLE PRECISION NOT NULL,
  lower DOUBLE PRECISION NOT NULL,
  upper DOUBLE PRECISION NOT NULL,
  holdout_mape DOUBLE PRECISION,   -- plain 6-month holdout MAPE (FR-5.4); NULL when undefined
  holdout_wape DOUBLE PRECISION,   -- weighted 6-month holdout error (WAPE); NULL when undefined
  engine TEXT NOT NULL DEFAULT 'Prophet',
  PRIMARY KEY (domain, cluster_id, year)
);
