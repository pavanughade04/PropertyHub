CREATE TABLE IF NOT EXISTS property_inquiries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id UUID NOT NULL REFERENCES properties (id) ON DELETE CASCADE,
  customer_id UUID,
  customer_role VARCHAR(16) GENERATED ALWAYS AS ('customer'::VARCHAR(16)) STORED,
  customer_name VARCHAR(120) NOT NULL,
  customer_email VARCHAR(320) NOT NULL,
  customer_phone VARCHAR(24),
  message TEXT NOT NULL,
  inquiry_status VARCHAR(16) NOT NULL DEFAULT 'new',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT property_inquiries_customer_fk
    FOREIGN KEY (customer_id, customer_role) REFERENCES users (id, role) ON DELETE SET NULL (customer_id),
  CONSTRAINT property_inquiries_name_check
    CHECK (char_length(btrim(customer_name)) BETWEEN 2 AND 120),
  CONSTRAINT property_inquiries_email_check
    CHECK (char_length(btrim(customer_email)) BETWEEN 3 AND 320),
  CONSTRAINT property_inquiries_phone_check
    CHECK (customer_phone IS NULL OR char_length(btrim(customer_phone)) BETWEEN 7 AND 24),
  CONSTRAINT property_inquiries_message_check
    CHECK (char_length(btrim(message)) BETWEEN 10 AND 2000),
  CONSTRAINT property_inquiries_status_check
    CHECK (inquiry_status IN ('new', 'contacted', 'closed'))
);

CREATE INDEX IF NOT EXISTS property_inquiries_property_status_created_idx
  ON property_inquiries (property_id, inquiry_status, created_at DESC);
CREATE INDEX IF NOT EXISTS property_inquiries_customer_created_idx
  ON property_inquiries (customer_id, created_at DESC)
  WHERE customer_id IS NOT NULL;
