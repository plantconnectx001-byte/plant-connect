-- Test function to verify profile creation works
-- This can be run manually to test the fix

-- Create a test function that simulates user creation
CREATE OR REPLACE FUNCTION public.test_profile_creation()
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  test_email TEXT := 'test-profile-creation@example.com';
  test_name TEXT := 'Test User';
  test_role TEXT := 'technician';
  result JSON;
BEGIN
  -- First, clean up any existing test user
  DELETE FROM public.profiles WHERE email = test_email;
  DELETE FROM auth.users WHERE email = test_email;
  
  -- Test the create_user_profile function directly
  SELECT public.create_user_profile(test_email, test_name, test_role) INTO result;
  
  -- Check if profile was created
  IF EXISTS (SELECT 1 FROM public.profiles WHERE email = test_email) THEN
    RETURN json_build_object(
      'success', true,
      'message', 'Profile creation test passed',
      'profile_created', true,
      'function_result', result
    );
  ELSE
    RETURN json_build_object(
      'success', false,
      'message', 'Profile creation test failed',
      'profile_created', false,
      'function_result', result
    );
  END IF;
  
EXCEPTION
  WHEN OTHERS THEN
    RETURN json_build_object(
      'success', false,
      'error', SQLERRM,
      'message', 'Test function failed with error'
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.test_profile_creation() TO authenticated;
