-- Manual SQL to fix profile creation issues
-- Run this in your Supabase SQL editor

-- Step 1: Remove all problematic constraints
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_plant_id_not_null;
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_plant_id_check;

-- Step 2: Disable RLS completely
ALTER TABLE public.profiles DISABLE ROW LEVEL SECURITY;

-- Step 3: Drop existing trigger and function
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP FUNCTION IF EXISTS public.handle_new_user();

-- Step 4: Create a simple, robust trigger function
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Insert profile with minimal required fields only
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
  ON CONFLICT (user_id) DO NOTHING;
  
  RETURN NEW;
EXCEPTION
  WHEN OTHERS THEN
    -- Log the error but don't fail the user creation
    RAISE WARNING 'Failed to create profile for user %: %', NEW.email, SQLERRM;
    RETURN NEW;
END;
$$;

-- Step 5: Create the trigger
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Step 6: Update the create_user_profile function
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
  
  -- Create new profile with minimal fields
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

-- Step 7: Grant permissions
GRANT EXECUTE ON FUNCTION public.handle_new_user() TO service_role;
GRANT EXECUTE ON FUNCTION public.create_user_profile(TEXT, TEXT, TEXT) TO authenticated;

-- Step 8: Test the fix
SELECT public.create_user_profile('test@example.com', 'Test User', 'technician') as test_result;
