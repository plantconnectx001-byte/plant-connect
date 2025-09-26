-- Debug user creation issue
-- Check if the trigger exists and is enabled

-- Check if the trigger function exists
SELECT 
  routine_name, 
  routine_type,
  routine_definition
FROM information_schema.routines 
WHERE routine_schema = 'public' 
AND routine_name = 'handle_new_user';

-- Check if the trigger exists
SELECT 
  trigger_name,
  event_manipulation,
  action_timing,
  action_statement
FROM information_schema.triggers 
WHERE trigger_schema = 'public' 
AND trigger_name = 'on_auth_user_created';

-- Check the current RLS policies on profiles table
SELECT 
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual,
  with_check
FROM pg_policies 
WHERE schemaname = 'public' 
AND tablename = 'profiles';

-- Check if there are any constraints on the profiles table
SELECT 
  conname,
  contype,
  confrelid::regclass as foreign_table,
  conkey,
  confkey
FROM pg_constraint 
WHERE conrelid = 'public.profiles'::regclass;
