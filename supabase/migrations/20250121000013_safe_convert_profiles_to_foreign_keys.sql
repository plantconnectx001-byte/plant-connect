-- Migration: Convert profiles table from static values to foreign key relationships
-- This ensures data consistency when plant/zone names change
-- SAFE VERSION - handles edge cases properly

-- Step 1: Add new foreign key columns to profiles table
ALTER TABLE public.profiles 
ADD COLUMN plant_id UUID REFERENCES public.plants(id) ON DELETE SET NULL,
ADD COLUMN zone_id UUID REFERENCES public.zones(id) ON DELETE SET NULL,
ADD COLUMN area_id UUID REFERENCES public.areas(id) ON DELETE SET NULL;

-- Step 2: Migrate existing data by matching plant names to IDs
UPDATE public.profiles 
SET plant_id = (
  SELECT p.id 
  FROM public.plants p 
  WHERE p.name = profiles.plant
)
WHERE profiles.plant IS NOT NULL 
  AND profiles.plant != 'All Plants'
  AND profiles.plant != '';

-- Step 3: Migrate existing data by matching zone names to IDs
UPDATE public.profiles 
SET zone_id = (
  SELECT z.id 
  FROM public.zones z 
  JOIN public.plants p ON z.plant_id = p.id
  WHERE z.name = profiles.zone 
    AND p.id = profiles.plant_id
    AND profiles.zone IS NOT NULL 
    AND profiles.zone != 'none'
    AND profiles.zone != ''
)
WHERE profiles.zone IS NOT NULL 
  AND profiles.zone != 'none'
  AND profiles.zone != ''
  AND profiles.plant_id IS NOT NULL;

-- Step 4: Migrate existing data by matching area names to IDs
UPDATE public.profiles 
SET area_id = (
  SELECT a.id 
  FROM public.areas a 
  JOIN public.zones z ON a.zone_id = z.id
  WHERE a.name = profiles.area 
    AND z.id = profiles.zone_id
    AND profiles.area IS NOT NULL 
    AND profiles.area != 'none'
    AND profiles.area != ''
)
WHERE profiles.area IS NOT NULL 
  AND profiles.area != 'none'
  AND profiles.area != ''
  AND profiles.zone_id IS NOT NULL;

-- Step 5: Handle admin users - they can have NULL plant_id
UPDATE public.profiles 
SET plant_id = NULL 
WHERE role = 'admin';

-- Step 6: For any remaining non-admin users without plant_id, assign them to the first available plant
-- This handles cases where plant names don't match (like "Plant B" that doesn't exist)
UPDATE public.profiles 
SET plant_id = (SELECT id FROM public.plants ORDER BY name LIMIT 1)
WHERE plant_id IS NULL 
  AND role != 'admin' 
  AND EXISTS (SELECT 1 FROM public.plants);

-- Step 6b: Log which users were reassigned due to missing plants
-- This helps with debugging
DO $$
DECLARE
    reassigned_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO reassigned_count
    FROM public.profiles 
    WHERE plant_id IS NOT NULL 
      AND role != 'admin' 
      AND plant IS NOT NULL 
      AND plant != 'All Plants'
      AND plant != ''
      AND NOT EXISTS (
          SELECT 1 FROM public.plants p WHERE p.name = profiles.plant
      );
    
    IF reassigned_count > 0 THEN
        RAISE NOTICE 'Reassigned % users to fallback plant due to missing plant names', reassigned_count;
    END IF;
END $$;

-- Step 7: Create indexes for better performance
CREATE INDEX idx_profiles_plant_id ON public.profiles(plant_id);
CREATE INDEX idx_profiles_zone_id ON public.profiles(zone_id);
CREATE INDEX idx_profiles_area_id ON public.profiles(area_id);

-- Step 8: Add constraints to ensure data integrity
-- Only add the constraint after ensuring all data is valid
ALTER TABLE public.profiles 
ADD CONSTRAINT profiles_plant_id_not_null CHECK (
  (role = 'admin' AND plant_id IS NULL) OR 
  (role != 'admin' AND plant_id IS NOT NULL)
);

-- Step 9: Drop the old static text columns
ALTER TABLE public.profiles 
DROP COLUMN plant,
DROP COLUMN zone,
DROP COLUMN area;

-- Step 10: Add comments for documentation
COMMENT ON COLUMN public.profiles.plant_id IS 'Foreign key reference to plants table - ensures data consistency';
COMMENT ON COLUMN public.profiles.zone_id IS 'Foreign key reference to zones table - ensures data consistency';
COMMENT ON COLUMN public.profiles.area_id IS 'Foreign key reference to areas table - ensures data consistency';
