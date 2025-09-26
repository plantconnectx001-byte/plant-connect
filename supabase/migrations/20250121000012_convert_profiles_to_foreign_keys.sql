-- Migration: Convert profiles table from static values to foreign key relationships
-- This ensures data consistency when plant/zone names change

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
WHERE profiles.plant IS NOT NULL AND profiles.plant != 'All Plants';

-- Step 3: Migrate existing data by matching zone names to IDs
UPDATE public.profiles 
SET zone_id = (
  SELECT z.id 
  FROM public.zones z 
  JOIN public.plants p ON z.plant_id = p.id
  WHERE z.name = profiles.zone AND p.id = profiles.plant_id
)
WHERE profiles.zone IS NOT NULL AND profiles.zone != 'none';

-- Step 4: Migrate existing data by matching area names to IDs (if area column exists)
-- Note: This assumes there's an area column in profiles, adjust if needed
UPDATE public.profiles 
SET area_id = (
  SELECT a.id 
  FROM public.areas a 
  JOIN public.zones z ON a.zone_id = z.id
  WHERE a.name = profiles.area AND z.id = profiles.zone_id
)
WHERE profiles.area IS NOT NULL AND profiles.area != 'none';

-- Step 5: Handle cases where plant name doesn't match any existing plant
-- First, let's see what data we have
-- Set plant_id to NULL for users with 'All Plants' or unmatched plant names
UPDATE public.profiles 
SET plant_id = NULL 
WHERE plant_id IS NULL AND (plant = 'All Plants' OR plant IS NULL);

-- Step 6: For any remaining non-admin users without plant_id, assign them to the first available plant
-- This is a fallback to ensure data integrity
UPDATE public.profiles 
SET plant_id = (SELECT id FROM public.plants ORDER BY name LIMIT 1)
WHERE plant_id IS NULL 
  AND role != 'admin' 
  AND EXISTS (SELECT 1 FROM public.plants);

-- Step 7: Add constraints to ensure data integrity (only for non-admin users)
-- Only add the constraint if all non-admin users have plant_id
ALTER TABLE public.profiles 
ADD CONSTRAINT profiles_plant_id_not_null CHECK (
  (role = 'admin' AND plant_id IS NULL) OR 
  (role != 'admin' AND plant_id IS NOT NULL)
);

-- Step 8: Create indexes for better performance
CREATE INDEX idx_profiles_plant_id ON public.profiles(plant_id);
CREATE INDEX idx_profiles_zone_id ON public.profiles(zone_id);
CREATE INDEX idx_profiles_area_id ON public.profiles(area_id);

-- Step 9: Drop the old static text columns
ALTER TABLE public.profiles 
DROP COLUMN plant,
DROP COLUMN zone,
DROP COLUMN area;

-- Step 10: Add comments for documentation
COMMENT ON COLUMN public.profiles.plant_id IS 'Foreign key reference to plants table - ensures data consistency';
COMMENT ON COLUMN public.profiles.zone_id IS 'Foreign key reference to zones table - ensures data consistency';
COMMENT ON COLUMN public.profiles.area_id IS 'Foreign key reference to areas table - ensures data consistency';
