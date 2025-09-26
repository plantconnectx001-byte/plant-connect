-- Quick fix for Plant B issue
-- This handles the specific case where "Plant B" doesn't exist

-- Option 1: Create Plant B if you want to keep it
-- INSERT INTO public.plants (name, code, location) 
-- VALUES ('Plant B', 'PLANT-B', 'Location TBD')
-- ON CONFLICT (name) DO NOTHING;

-- Option 2: Update the user with Plant B to use an existing plant
-- This is safer - we'll assign them to the first available plant
UPDATE public.profiles 
SET plant = 'Jeddah Important Plant'  -- or whatever plant you want to use
WHERE plant = 'Plant B';

-- Verify the fix
SELECT 
  'After fix - Plant B users' as status,
  plant,
  COUNT(*) as count
FROM public.profiles 
WHERE plant = 'Plant B'
GROUP BY plant;
