-- Robust profile creation fix
-- This ensures profiles are created even if the trigger fails

-- First, let's make sure the trigger function is simple and robust
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Simple profile creation without foreign keys initially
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

-- Ensure the trigger exists and is enabled
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Also create a simple function to manually create profiles for existing users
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
  
  -- Create the profile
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
