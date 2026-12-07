DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'location_localities_owner_city_check'
      AND conrelid = 'location_localities'::regclass
  ) THEN
    ALTER TABLE location_localities
      ADD CONSTRAINT location_localities_owner_city_check
      CHECK (source <> 'owner' OR city_id IS NOT NULL);
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'properties_location_locality_requires_city_check'
      AND conrelid = 'properties'::regclass
  ) THEN
    ALTER TABLE properties
      ADD CONSTRAINT properties_location_locality_requires_city_check
      CHECK (location_locality_id IS NULL OR location_city_id IS NOT NULL);
  END IF;
END $$;
