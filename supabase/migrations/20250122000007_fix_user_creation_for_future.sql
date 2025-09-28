-- Fix user creation for future users
-- This ensures new users get proper plant_id, zone_id, area_id values

-- Drop existing trigger and function to start fresh
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP FUNCTION IF EXISTS public.handle_new_user();

-- Create a new trigger function that works with the current table structure
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  default_plant_id UUID;
  default_zone_id UUID;
  default_area_id UUID;
BEGIN
  -- Get default plant (first available plant)
  SELECT id INTO default_plant_id FROM public.plants ORDER BY name LIMIT 1;
  
  -- Get default zone for that plant (first zone in the plant)
  IF default_plant_id IS NOT NULL THEN
    SELECT id INTO default_zone_id 
    FROM public.zones 
    WHERE plant_id = default_plant_id 
    ORDER BY name LIMIT 1;
  END IF;
  
  -- Get default area for that zone (first area in the zone)
  IF default_zone_id IS NOT NULL THEN
    SELECT id INTO default_area_id 
    FROM public.areas 
    WHERE zone_id = default_zone_id 
    ORDER BY name LIMIT 1;
  END IF;

  -- Insert profile with proper foreign key values
  INSERT INTO public.profiles (
    user_id, 
    name, 
    email, 
    role, 
    status,
    plant_id,
    zone_id,
    area_id,
    created_at,
    updated_at
  )
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'name', NEW.email),
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'role', 'technician'),
    'active',
    COALESCE((NEW.raw_user_meta_data->>'plant_id')::uuid, default_plant_id),
    COALESCE((NEW.raw_user_meta_data->>'zone_id')::uuid, default_zone_id),
    COALESCE((NEW.raw_user_meta_data->>'area_id')::uuid, default_area_id),
    NOW(),
    NOW()
  )
  ON CONFLICT (user_id) DO NOTHING; -- Prevent duplicate creation
  
  RETURN NEW;
EXCEPTION
  WHEN OTHERS THEN
    -- Log the error but don't fail the user creation
    RAISE WARNING 'Failed to create profile for user %: %', NEW.email, SQLERRM;
    RETURN NEW;
END;
$$;

-- Create the trigger
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Create a function to manually assign users to plants/zones/areas
CREATE OR REPLACE FUNCTION public.assign_user_to_plant(
  user_email TEXT,
  plant_name TEXT,
  zone_name TEXT DEFAULT NULL,
  area_name TEXT DEFAULT NULL
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  target_plant_id UUID;
  target_zone_id UUID;
  target_area_id UUID;
  user_profile_id UUID;
  result JSON;
BEGIN
  -- Get plant ID
  SELECT id INTO target_plant_id FROM public.plants WHERE name = plant_name;
  IF target_plant_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Plant not found: ' || plant_name);
  END IF;
  
  -- Get zone ID if provided
  IF zone_name IS NOT NULL THEN
    SELECT z.id INTO target_zone_id 
    FROM public.zones z 
    WHERE z.name = zone_name AND z.plant_id = target_plant_id;
    IF target_zone_id IS NULL THEN
      RETURN json_build_object('success', false, 'error', 'Zone not found: ' || zone_name);
    END IF;
  END IF;
  
  -- Get area ID if provided
  IF area_name IS NOT NULL AND target_zone_id IS NOT NULL THEN
    SELECT a.id INTO target_area_id 
    FROM public.areas a 
    WHERE a.name = area_name AND a.zone_id = target_zone_id;
    IF target_area_id IS NULL THEN
      RETURN json_build_object('success', false, 'error', 'Area not found: ' || area_name);
    END IF;
  END IF;
  
  -- Update user profile
  UPDATE public.profiles 
  SET 
    plant_id = target_plant_id,
    zone_id = target_zone_id,
    area_id = target_area_id,
    updated_at = NOW()
  WHERE email = user_email;
  
  IF FOUND THEN
    RETURN json_build_object('success', true, 'message', 'User assigned successfully');
  ELSE
    RETURN json_build_object('success', false, 'error', 'User not found: ' || user_email);
  END IF;
END;
$$;

-- Add comments for documentation
COMMENT ON FUNCTION public.handle_new_user() IS 'Creates user profiles with proper foreign key assignments for new users';
COMMENT ON FUNCTION public.assign_user_to_plant(TEXT, TEXT, TEXT, TEXT) IS 'Manually assigns existing users to specific plants, zones, and areas';
