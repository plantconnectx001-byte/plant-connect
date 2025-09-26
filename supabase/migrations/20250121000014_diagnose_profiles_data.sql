-- Diagnostic script to check profiles data before migration
-- Run this first to understand your data structure

-- Check current profiles data
SELECT 
  role,
  plant,
  zone,
  area,
  COUNT(*) as count
FROM public.profiles 
GROUP BY role, plant, zone, area
ORDER BY role, plant, zone, area;

-- Check for users with 'All Plants' or empty values
SELECT 
  'Users with All Plants or empty plant' as issue,
  role,
  plant,
  COUNT(*) as count
FROM public.profiles 
WHERE plant = 'All Plants' OR plant IS NULL OR plant = ''
GROUP BY role, plant;

-- Check for users with 'none' or empty zone/area
SELECT 
  'Users with none/empty zone' as issue,
  role,
  zone,
  COUNT(*) as count
FROM public.profiles 
WHERE zone = 'none' OR zone IS NULL OR zone = ''
GROUP BY role, zone;

SELECT 
  'Users with none/empty area' as issue,
  role,
  area,
  COUNT(*) as count
FROM public.profiles 
WHERE area = 'none' OR area IS NULL OR area = ''
GROUP BY role, area;

-- Check if there are any plants/zones/areas in the system
SELECT 'Plants count' as table_name, COUNT(*) as count FROM public.plants
UNION ALL
SELECT 'Zones count' as table_name, COUNT(*) as count FROM public.zones
UNION ALL
SELECT 'Areas count' as table_name, COUNT(*) as count FROM public.areas;

-- Check for potential matching issues
SELECT 
  'Plant name matching issues' as issue,
  p.plant,
  CASE 
    WHEN EXISTS (SELECT 1 FROM public.plants WHERE name = p.plant) THEN 'MATCHES'
    ELSE 'NO MATCH'
  END as status,
  COUNT(*) as count
FROM public.profiles p
WHERE p.plant IS NOT NULL AND p.plant != 'All Plants' AND p.plant != ''
GROUP BY p.plant;
