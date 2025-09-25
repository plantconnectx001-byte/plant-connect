-- Simple fix for RLS recursion - disable RLS temporarily and use RPC functions

-- Drop all existing policies
DROP POLICY IF EXISTS "Users can view their own profile" ON profiles;
DROP POLICY IF EXISTS "Users can update their own profile" ON profiles;
DROP POLICY IF EXISTS "Admins can manage all profiles" ON profiles;
DROP POLICY IF EXISTS "Managers can view profiles in their plant" ON profiles;
DROP POLICY IF EXISTS "Supervisors can view profiles in their zone" ON profiles;

-- Temporarily disable RLS to fix the recursion issue
ALTER TABLE profiles DISABLE ROW LEVEL SECURITY;

-- Re-enable RLS with minimal policies
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- Create basic policies without recursion
CREATE POLICY "Users can view their own profile" ON profiles
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "Users can update their own profile" ON profiles
  FOR UPDATE USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- For admin operations, we'll rely on RPC functions instead of RLS policies
-- This avoids the recursion issue while maintaining security
