-- Fix the plant_id constraint that's preventing user creation
-- The constraint requires plant_id to not be null, but we need to allow null for admins

-- Drop the problematic constraint
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_plant_id_not_null;

-- Create a new constraint that allows null for admins but requires plant_id for other roles
ALTER TABLE public.profiles ADD CONSTRAINT profiles_plant_id_check 
CHECK (
  (role = 'admin' AND plant_id IS NULL) OR 
  (role != 'admin' AND plant_id IS NOT NULL)
);

-- Also fix any existing users who might have null plant_id but aren't admins
-- Set them to a default plant if one exists
UPDATE public.profiles 
SET plant_id = (SELECT id FROM public.plants LIMIT 1)
WHERE plant_id IS NULL AND role != 'admin' 
AND EXISTS (SELECT 1 FROM public.plants LIMIT 1);

