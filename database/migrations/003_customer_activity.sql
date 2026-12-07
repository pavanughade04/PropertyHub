CREATE TABLE IF NOT EXISTS customer_recently_viewed (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL,
  customer_role VARCHAR(16) GENERATED ALWAYS AS ('customer'::VARCHAR(16)) STORED,
  property_id UUID NOT NULL REFERENCES properties (id) ON DELETE CASCADE,
  viewed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT customer_recently_viewed_customer_fk
    FOREIGN KEY (customer_id, customer_role) REFERENCES users (id, role) ON DELETE CASCADE,
  CONSTRAINT customer_recently_viewed_unique UNIQUE (customer_id, property_id)
);

CREATE INDEX IF NOT EXISTS customer_recently_viewed_customer_order_idx
  ON customer_recently_viewed (customer_id, viewed_at DESC, id DESC);
