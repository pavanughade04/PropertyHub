CREATE TABLE IF NOT EXISTS property_views (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id UUID NOT NULL REFERENCES properties (id) ON DELETE CASCADE,
  viewer_hash CHAR(64) NOT NULL,
  viewed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT property_views_viewer_hash_check CHECK (viewer_hash ~ '^[0-9a-f]{64}$')
);

CREATE INDEX IF NOT EXISTS property_views_property_viewed_idx
  ON property_views (property_id, viewed_at DESC);
CREATE INDEX IF NOT EXISTS property_views_property_viewer_window_idx
  ON property_views (property_id, viewer_hash, viewed_at DESC);
