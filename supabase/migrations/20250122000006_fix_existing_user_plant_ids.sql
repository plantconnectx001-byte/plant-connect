-- Fix existing users who are missing plant_id values
-- This migration will update existing profiles to have proper plant_id values

-- For any users without plant_id (non-admins), assign them to the first available plant
UPDATE public.profiles 
SET plant_id = (SELECT id FROM public.plants ORDER BY name LIMIT 1)
WHERE plant_id IS NULL 
  AND role != 'admin' 
  AND EXISTS (SELECT 1 FROM public.plants);

-- Update users who have zone names but no zone_id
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
WHERE profiles.zone_id IS NULL 
  AND profiles.zone IS NOT NULL 
  AND profiles.zone != 'none'
  AND profiles.zone != ''
  AND profiles.plant_id IS NOT NULL
  AND EXISTS (
    SELECT 1 FROM public.zones z 
    JOIN public.plants p ON z.plant_id = p.id
    WHERE z.name = profiles.zone 
      AND p.id = profiles.plant_id
  );

-- Update users who have area names but no area_id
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
WHERE profiles.area_id IS NULL 
  AND profiles.area IS NOT NULL 
  AND profiles.area != 'none'
  AND profiles.area != ''
  AND profiles.zone_id IS NOT NULL
  AND EXISTS (
    SELECT 1 FROM public.areas a 
    JOIN public.zones z ON a.zone_id = z.id
    WHERE a.name = profiles.area 
      AND z.id = profiles.zone_id
  );

-- For any remaining users without plant_id (non-admins), assign them to the first available plant
UPDATE public.profiles 
SET plant_id = (SELECT id FROM public.plants ORDER BY name LIMIT 1)
WHERE plant_id IS NULL 
  AND role != 'admin' 
  AND EXISTS (SELECT 1 FROM public.plants);

-- Add a comment to document this fix
COMMENT ON TABLE public.profiles IS 'User profiles with foreign key relationships to plants, zones, and areas. Updated 2025-01-22 to fix existing users missing plant_id values.';
