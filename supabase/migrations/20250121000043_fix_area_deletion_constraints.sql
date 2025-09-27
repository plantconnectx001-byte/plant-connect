-- Fix area deletion constraints
-- This migration ensures that when deleting areas, dependent records are handled properly

-- First, let's check what tables reference areas
-- We know from the schema that:
-- 1. profiles.area_id references areas.id (ON DELETE SET NULL) - this is fine
-- 2. equipment.area_id references areas.id (ON DELETE CASCADE) - this is fine  
-- 3. checklists.area_id references areas.id (ON DELETE CASCADE) - this is fine

-- The issue might be that there are other constraints or the CASCADE isn't working properly
-- Let's ensure all foreign key constraints are properly set up

-- Ensure equipment table has proper CASCADE delete for area_id
DO $$
BEGIN
  -- Drop existing constraint if it exists and recreate with CASCADE
  IF EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'equipment_area_id_fkey' 
    AND table_name = 'equipment'
  ) THEN
    ALTER TABLE public.equipment DROP CONSTRAINT equipment_area_id_fkey;
  END IF;
  
  -- Add the constraint with CASCADE
  ALTER TABLE public.equipment 
  ADD CONSTRAINT equipment_area_id_fkey 
  FOREIGN KEY (area_id) REFERENCES public.areas(id) ON DELETE CASCADE;
END $$;

-- Ensure checklists table has proper CASCADE delete for area_id
DO $$
BEGIN
  -- Drop existing constraint if it exists and recreate with CASCADE
  IF EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'checklists_area_id_fkey' 
    AND table_name = 'checklists'
  ) THEN
    ALTER TABLE public.checklists DROP CONSTRAINT checklists_area_id_fkey;
  END IF;
  
  -- Add the constraint with CASCADE
  ALTER TABLE public.checklists 
  ADD CONSTRAINT checklists_area_id_fkey 
  FOREIGN KEY (area_id) REFERENCES public.areas(id) ON DELETE CASCADE;
END $$;

-- Ensure profiles table has proper SET NULL for area_id
DO $$
BEGIN
  -- Drop existing constraint if it exists and recreate with SET NULL
  IF EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'profiles_area_id_fkey' 
    AND table_name = 'profiles'
  ) THEN
    ALTER TABLE public.profiles DROP CONSTRAINT profiles_area_id_fkey;
  END IF;
  
  -- Add the constraint with SET NULL
  ALTER TABLE public.profiles 
  ADD CONSTRAINT profiles_area_id_fkey 
  FOREIGN KEY (area_id) REFERENCES public.areas(id) ON DELETE SET NULL;
END $$;

-- Create a function to safely delete areas
CREATE OR REPLACE FUNCTION safe_delete_area(area_id_to_delete UUID)
RETURNS BOOLEAN AS $$
DECLARE
  area_exists BOOLEAN;
  dependent_equipment_count INTEGER;
  dependent_checklists_count INTEGER;
  dependent_profiles_count INTEGER;
BEGIN
  -- Check if area exists
  SELECT EXISTS(SELECT 1 FROM public.areas WHERE id = area_id_to_delete) INTO area_exists;
  
  IF NOT area_exists THEN
    RAISE EXCEPTION 'Area with ID % does not exist', area_id_to_delete;
  END IF;
  
  -- Count dependent records
  SELECT COUNT(*) INTO dependent_equipment_count 
  FROM public.equipment WHERE area_id = area_id_to_delete;
  
  SELECT COUNT(*) INTO dependent_checklists_count 
  FROM public.checklists WHERE area_id = area_id_to_delete;
  
  SELECT COUNT(*) INTO dependent_profiles_count 
  FROM public.profiles WHERE area_id = area_id_to_delete;
  
  -- Log the deletion attempt
  RAISE NOTICE 'Deleting area % with % equipment, % checklists, and % profiles', 
    area_id_to_delete, dependent_equipment_count, dependent_checklists_count, dependent_profiles_count;
  
  -- Delete the area (CASCADE will handle equipment and checklists, SET NULL will handle profiles)
  DELETE FROM public.areas WHERE id = area_id_to_delete;
  
  RETURN TRUE;
END;
$$ LANGUAGE plpgsql;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION safe_delete_area(UUID) TO authenticated;
