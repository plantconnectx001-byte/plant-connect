-- Fix update_user_profile function by removing phone and department parameters
-- These columns don't exist in the profiles table

DROP FUNCTION IF EXISTS public.update_user_profile;

-- Recreate the function with only existing fields
CREATE OR REPLACE FUNCTION public.update_user_profile(
  new_name TEXT DEFAULT NULL,
  new_email TEXT DEFAULT NULL
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  result JSON;
  current_user_id UUID;
BEGIN
  -- Get current user ID
  current_user_id := auth.uid();
  
  -- Check if user exists
  IF current_user_id IS NULL THEN
    RAISE EXCEPTION 'User not authenticated';
  END IF;

  -- Update only the allowed fields for the current user
  UPDATE profiles 
  SET 
    name = COALESCE(new_name, name),
    email = COALESCE(new_email, email),
    updated_at = now()
  WHERE user_id = current_user_id;

  -- Return the updated user data
  SELECT to_json(p.*) INTO result
  FROM profiles p
  WHERE p.user_id = current_user_id;

  RETURN result;
END;
$$;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION public.update_user_profile TO authenticated;
