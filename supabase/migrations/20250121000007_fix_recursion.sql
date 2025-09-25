-- Fix infinite recursion in RLS policies
-- Drop all existing policies to avoid conflicts
DROP POLICY IF EXISTS "Users can update their own profile or admins can update any profile" ON profiles;
DROP POLICY IF EXISTS "Admins can view all profiles" ON profiles;
DROP POLICY IF EXISTS "Users can view their own profile" ON profiles;
DROP POLICY IF EXISTS "Users can update their own profile" ON profiles;
DROP POLICY IF EXISTS "Admins can manage all profiles" ON profiles;
DROP POLICY IF EXISTS "Managers can view profiles in their plant" ON profiles;
DROP POLICY IF EXISTS "Supervisors can view profiles in their zone" ON profiles;

-- Temporarily disable RLS to avoid recursion issues
ALTER TABLE profiles DISABLE ROW LEVEL SECURITY;

-- Re-enable RLS
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- Create simple, non-recursive policies

-- Policy for users to view their own profile
CREATE POLICY "Users can view their own profile" ON profiles
  FOR SELECT USING (user_id = auth.uid());

-- Policy for users to update their own profile
CREATE POLICY "Users can update their own profile" ON profiles
  FOR UPDATE USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- For admin operations, we'll rely on application-level checks
-- This avoids the recursion issue while maintaining security
