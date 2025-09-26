-- Simple fix: Remove the plant_id constraint entirely
-- This will allow profiles to be created without plant_id

-- Drop the problematic constraint
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_plant_id_not_null;

-- The plant_id can be null and will be set later when the user is assigned to a plant
-- No need for a new constraint since we handle this in the application logic

