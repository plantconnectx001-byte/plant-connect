-- Debug the get_user_role function to see what's happening
-- Create a simple test function to check user roles

CREATE OR REPLACE FUNCTION public.debug_user_role()
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  result JSON;
  current_user_id UUID;
  user_role TEXT;
  profile_exists BOOLEAN;
BEGIN
  current_user_id := auth.uid();
  
  -- Check if profile exists
  SELECT EXISTS(SELECT 1 FROM public.profiles WHERE user_id = current_user_id) INTO profile_exists;
  
  -- Get user role
  SELECT role INTO user_role FROM public.profiles WHERE user_id = current_user_id;
  
  -- Build result
  SELECT json_build_object(
    'current_user_id', current_user_id,
    'profile_exists', profile_exists,
    'user_role', user_role,
    'get_user_role_result', public.get_user_role(current_user_id)
  ) INTO result;
  
  RETURN result;
END;
$$;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION public.debug_user_role TO authenticated;

