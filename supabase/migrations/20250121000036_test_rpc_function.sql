-- Test the RPC function to make sure it works
-- This will help debug the user creation issue

-- First, let's check if the function exists
SELECT routine_name, routine_type 
FROM information_schema.routines 
WHERE routine_schema = 'public' 
AND routine_name = 'create_user_profile';

-- Test the function with a dummy user (this will fail if user doesn't exist in auth.users)
-- But it will help us see if the function is accessible
SELECT public.create_user_profile(
  'test@example.com',
  'Test User',
  'technician'
) as test_result;
