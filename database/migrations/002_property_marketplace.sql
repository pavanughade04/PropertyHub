CREATE UNIQUE INDEX IF NOT EXISTS users_id_role_unique_idx
  ON users (id, role);

CREATE TABLE IF NOT EXISTS properties (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL,
  owner_role VARCHAR(16) GENERATED ALWAYS AS ('owner'::VARCHAR(16)) STORED,
  title VARCHAR(180) NOT NULL,
  slug VARCHAR(220) NOT NULL,
  description TEXT,
  property_purpose VARCHAR(12) NOT NULL,
  property_type VARCHAR(32) NOT NULL,
  price NUMERIC(15, 2) NOT NULL,
  currency VARCHAR(3) NOT NULL DEFAULT 'INR',
  bedrooms SMALLINT,
  bathrooms NUMERIC(4, 1),
  balconies SMALLINT,
  area NUMERIC(12, 2) NOT NULL,
  area_unit VARCHAR(8) NOT NULL,
  furnishing_status VARCHAR(24),
  parking_spaces SMALLINT,
  floor_number INTEGER,
  total_floors INTEGER,
  address TEXT NOT NULL,
  locality VARCHAR(160),
  city VARCHAR(120) NOT NULL,
  district VARCHAR(120),
  state VARCHAR(120) NOT NULL,
  postal_code VARCHAR(16),
  country VARCHAR(80) NOT NULL DEFAULT 'India',
  latitude NUMERIC(9, 6),
  longitude NUMERIC(9, 6),
  property_status VARCHAR(16) NOT NULL DEFAULT 'draft',
  rejection_reason TEXT,
  reviewed_by UUID,
  reviewed_by_role VARCHAR(16) GENERATED ALWAYS AS ('admin'::VARCHAR(16)) STORED,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT properties_owner_role_fk
    FOREIGN KEY (owner_id, owner_role) REFERENCES users (id, role) ON DELETE RESTRICT,
  CONSTRAINT properties_reviewed_by_admin_fk
    FOREIGN KEY (reviewed_by, reviewed_by_role) REFERENCES users (id, role) ON DELETE RESTRICT,
  CONSTRAINT properties_title_check
    CHECK (char_length(btrim(title)) BETWEEN 1 AND 180),
  CONSTRAINT properties_slug_check
    CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  CONSTRAINT properties_purpose_check
    CHECK (property_purpose IN ('sale', 'rent')),
  CONSTRAINT properties_type_check
    CHECK (property_type IN (
      'apartment', 'flat', 'house', 'villa', 'plot', 'land', 'commercial',
      'office', 'shop', 'warehouse', 'industrial', 'farmhouse', 'studio',
      'building', 'other'
    )),
  CONSTRAINT properties_price_check CHECK (price >= 0),
  CONSTRAINT properties_currency_check CHECK (currency ~ '^[A-Z]{3}$'),
  CONSTRAINT properties_bedrooms_check CHECK (bedrooms IS NULL OR bedrooms >= 0),
  CONSTRAINT properties_bathrooms_check CHECK (bathrooms IS NULL OR bathrooms >= 0),
  CONSTRAINT properties_balconies_check CHECK (balconies IS NULL OR balconies >= 0),
  CONSTRAINT properties_area_check CHECK (area > 0),
  CONSTRAINT properties_area_unit_check CHECK (area_unit IN ('sqft', 'sqm', 'acre')),
  CONSTRAINT properties_furnishing_check
    CHECK (furnishing_status IS NULL OR furnishing_status IN ('unfurnished', 'semi_furnished', 'furnished')),
  CONSTRAINT properties_parking_check CHECK (parking_spaces IS NULL OR parking_spaces >= 0),
  CONSTRAINT properties_total_floors_check CHECK (total_floors IS NULL OR total_floors > 0),
  CONSTRAINT properties_floor_range_check
    CHECK (floor_number IS NULL OR total_floors IS NULL OR floor_number <= total_floors),
  CONSTRAINT properties_address_check CHECK (char_length(btrim(address)) > 0),
  CONSTRAINT properties_city_check CHECK (char_length(btrim(city)) > 0),
  CONSTRAINT properties_state_check CHECK (char_length(btrim(state)) > 0),
  CONSTRAINT properties_country_check CHECK (char_length(btrim(country)) > 0),
  CONSTRAINT properties_latitude_check
    CHECK (latitude IS NULL OR latitude BETWEEN -90 AND 90),
  CONSTRAINT properties_longitude_check
    CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180),
  CONSTRAINT properties_status_check
    CHECK (property_status IN ('draft', 'pending', 'approved', 'rejected', 'active', 'inactive', 'sold', 'rented')),
  CONSTRAINT properties_review_timestamp_check
    CHECK ((reviewed_by IS NULL) = (reviewed_at IS NULL))
);

CREATE UNIQUE INDEX IF NOT EXISTS properties_slug_unique_idx ON properties (slug);
CREATE INDEX IF NOT EXISTS properties_owner_id_idx ON properties (owner_id);
CREATE INDEX IF NOT EXISTS properties_status_idx ON properties (property_status);
CREATE INDEX IF NOT EXISTS properties_purpose_idx ON properties (property_purpose);
CREATE INDEX IF NOT EXISTS properties_type_idx ON properties (property_type);
CREATE INDEX IF NOT EXISTS properties_city_idx ON properties (city);
CREATE INDEX IF NOT EXISTS properties_state_idx ON properties (state);
CREATE INDEX IF NOT EXISTS properties_price_idx ON properties (price);
CREATE INDEX IF NOT EXISTS properties_bedrooms_idx ON properties (bedrooms);
CREATE INDEX IF NOT EXISTS properties_created_at_idx ON properties (created_at DESC);
CREATE INDEX IF NOT EXISTS properties_reviewed_by_idx ON properties (reviewed_by);
CREATE INDEX IF NOT EXISTS properties_marketplace_filter_idx
  ON properties (property_status, property_purpose, state, city, price);

CREATE TABLE IF NOT EXISTS property_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id UUID NOT NULL REFERENCES properties (id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  cloudinary_public_id VARCHAR(255),
  alt_text VARCHAR(250),
  display_order INTEGER NOT NULL DEFAULT 0,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT property_images_url_check CHECK (char_length(btrim(image_url)) > 0),
  CONSTRAINT property_images_order_check CHECK (display_order >= 0)
);

CREATE INDEX IF NOT EXISTS property_images_property_order_idx
  ON property_images (property_id, display_order, id);
CREATE UNIQUE INDEX IF NOT EXISTS property_images_one_primary_idx
  ON property_images (property_id) WHERE is_primary;

CREATE TABLE IF NOT EXISTS amenities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(80) NOT NULL,
  slug VARCHAR(80) NOT NULL,
  category VARCHAR(40) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT amenities_name_check CHECK (char_length(btrim(name)) BETWEEN 1 AND 80),
  CONSTRAINT amenities_slug_check CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  CONSTRAINT amenities_category_check CHECK (char_length(btrim(category)) BETWEEN 1 AND 40)
);

CREATE UNIQUE INDEX IF NOT EXISTS amenities_slug_unique_idx ON amenities (slug);

CREATE TABLE IF NOT EXISTS property_amenities (
  property_id UUID NOT NULL REFERENCES properties (id) ON DELETE CASCADE,
  amenity_id UUID NOT NULL REFERENCES amenities (id) ON DELETE RESTRICT,
  PRIMARY KEY (property_id, amenity_id)
);

CREATE INDEX IF NOT EXISTS property_amenities_amenity_id_idx
  ON property_amenities (amenity_id);

CREATE TABLE IF NOT EXISTS favorites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  property_id UUID NOT NULL REFERENCES properties (id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT favorites_user_property_unique UNIQUE (user_id, property_id)
);

CREATE INDEX IF NOT EXISTS favorites_property_id_idx ON favorites (property_id);
