-- Fix user plant_id issue
-- Run this in your Supabase SQL editor

-- First, let's see what plants exist
SELECT id, name, code FROM public.plants ORDER BY name;

-- Check your current profile (only existing columns)
SELECT id, user_id, name, email, role, plant_id, zone_id, area_id, status, created_at, updated_at
FROM public.profiles 
WHERE email = 'your-email@example.com'; -- Replace with your actual email

-- Update your profile to have the correct plant_id
-- Replace 'Plant A' with your actual plant name
UPDATE public.profiles 
SET plant_id = (SELECT id FROM public.plants WHERE name = 'Plant A' LIMIT 1)
WHERE email = 'your-email@example.com' -- Replace with your actual email
  AND plant_id IS NULL;

-- If you also have zone assignments, update those too
-- Replace 'Your Zone Name' with your actual zone name
UPDATE public.profiles 
SET zone_id = (
  SELECT z.id 
  FROM public.zones z 
  JOIN public.plants p ON z.plant_id = p.id
  WHERE z.name = 'Your Zone Name' -- Replace with your actual zone name
    AND p.id = profiles.plant_id
)
WHERE email = 'your-email@example.com' -- Replace with your actual email
  AND zone_id IS NULL;

-- If you also have area assignments, update those too
-- Replace 'Your Area Name' with your actual area name
UPDATE public.profiles 
SET area_id = (
  SELECT a.id 
  FROM public.areas a 
  JOIN public.zones z ON a.zone_id = z.id
  WHERE a.name = 'Your Area Name' -- Replace with your actual area name
    AND z.id = profiles.zone_id
)
WHERE email = 'your-email@example.com' -- Replace with your actual email
  AND area_id IS NULL;

-- Verify the update worked
SELECT id, user_id, name, email, role, plant_id, zone_id, area_id, status, created_at, updated_at
FROM public.profiles 
WHERE email = 'your-email@example.com'; -- Replace with your actual email
