-- Create an RPC function to manually create profiles
-- This can be called from the frontend if needed

CREATE OR REPLACE FUNCTION public.create_user_profile(
  user_email TEXT,
  user_name TEXT DEFAULT NULL,
  user_role TEXT DEFAULT 'technician'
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
    RETURN json_build_object('success', false, 'error', 'Profile already exists');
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
    COALESCE(user_name, user_email),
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

