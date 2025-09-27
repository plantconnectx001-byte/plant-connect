-- Final fix for user profile creation
-- This addresses the mismatch between trigger functions and current table structure

-- First, let's check what the current table structure actually is
-- The table has been migrated to use foreign keys (plant_id, zone_id, area_id)
-- but the trigger functions are still trying to insert into old columns

-- Drop existing trigger and function to start fresh
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP FUNCTION IF EXISTS public.handle_new_user();

-- Create a new trigger function that matches the current table structure
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Insert profile with current table structure
  -- The table now has plant_id, zone_id, area_id columns instead of plant, zone, area
  INSERT INTO public.profiles (
    user_id, 
    name, 
    email, 
    role, 
    status,
    created_at,
    updated_at
  )
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'name', NEW.email),
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'role', 'technician'),
    'active',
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

-- Update the create_user_profile function to match current structure
CREATE OR REPLACE FUNCTION public.create_user_profile(
  user_email TEXT,
  user_name TEXT,
  user_role TEXT
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  user_id UUID;
  profile_id UUID;
  result JSON;
BEGIN
  -- Get the user ID from auth.users
  SELECT id INTO user_id 
  FROM auth.users 
  WHERE email = user_email;
  
  IF user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'User not found in auth.users');
  END IF;
  
  -- Check if profile already exists
  IF EXISTS (SELECT 1 FROM public.profiles WHERE profiles.user_id = user_id) THEN
    -- Update existing profile
    UPDATE public.profiles 
    SET 
      name = user_name,
      role = user_role,
      updated_at = NOW()
    WHERE profiles.user_id = user_id
    RETURNING id INTO profile_id;
    
    RETURN json_build_object(
      'success', true, 
      'profile_id', profile_id,
      'user_id', user_id,
      'message', 'Profile updated successfully'
    );
  END IF;
  
  -- Create new profile with current table structure
  INSERT INTO public.profiles (
    user_id, 
    name, 
    email, 
    role, 
    status,
    created_at,
    updated_at
  )
  VALUES (
    user_id,
    user_name,
    user_email,
    user_role,
    'active',
    NOW(),
    NOW()
  )
  RETURNING id INTO profile_id;
  
  RETURN json_build_object(
    'success', true, 
    'profile_id', profile_id,
    'user_id', user_id,
    'message', 'Profile created successfully'
  );
  
EXCEPTION
  WHEN OTHERS THEN
    RETURN json_build_object('success', false, 'error', SQLERRM);
END;
$$;

-- Update the ensure_user_profile function
CREATE OR REPLACE FUNCTION public.ensure_user_profile(user_email TEXT)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  user_id UUID;
  profile_id UUID;
  result JSON;
BEGIN
  -- Get the user ID from auth.users
  SELECT id INTO user_id 
  FROM auth.users 
  WHERE email = user_email;
  
  IF user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'User not found in auth.users');
  END IF;
  
  -- Check if profile already exists
  IF EXISTS (SELECT 1 FROM public.profiles WHERE profiles.user_id = user_id) THEN
    RETURN json_build_object('success', true, 'message', 'Profile already exists');
  END IF;
  
  -- Create the profile with current table structure
  INSERT INTO public.profiles (
    user_id, 
    name, 
    email, 
    role, 
    status,
    created_at,
    updated_at
  )
  VALUES (
    user_id,
    user_email,
    user_email,
    'technician',
    'active',
    NOW(),
    NOW()
  )
  RETURNING id INTO profile_id;
  
  RETURN json_build_object(
    'success', true, 
    'profile_id', profile_id,
    'user_id', user_id,
    'message', 'Profile created successfully'
  );
  
EXCEPTION
  WHEN OTHERS THEN
    RETURN json_build_object('success', false, 'error', SQLERRM);
END;
$$;

-- Grant necessary permissions
GRANT EXECUTE ON FUNCTION public.handle_new_user() TO service_role;
GRANT EXECUTE ON FUNCTION public.ensure_user_profile(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_user_profile(TEXT, TEXT, TEXT) TO authenticated;

-- Ensure RLS policies are correct
DROP POLICY IF EXISTS "Allow profile management" ON profiles;
CREATE POLICY "Allow profile management" ON profiles
  FOR ALL USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);
