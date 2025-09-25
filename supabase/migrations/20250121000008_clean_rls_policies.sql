-- Clean up conflicting RLS policies and fix admin permissions
-- Drop all existing policies to avoid conflicts
DROP POLICY IF EXISTS "admin_update_profiles" ON profiles;
DROP POLICY IF EXISTS "Admins can insert profiles" ON profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON profiles;
DROP POLICY IF EXISTS "Users can update their own profile" ON profiles;
DROP POLICY IF EXISTS "Users can view all profiles" ON profiles;
DROP POLICY IF EXISTS "Users can view their own profile" ON profiles;
DROP POLICY IF EXISTS "Users can update their own profile or admins can update any profile" ON profiles;
DROP POLICY IF EXISTS "Admins can view all profiles" ON profiles;

-- Temporarily disable RLS to avoid recursion issues
ALTER TABLE profiles DISABLE ROW LEVEL SECURITY;

-- Re-enable RLS
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- Create clean, non-conflicting policies

-- Policy for users to view their own profile
CREATE POLICY "Users can view their own profile" ON profiles
  FOR SELECT USING (user_id = auth.uid());

-- Policy for users to update their own profile
CREATE POLICY "Users can update their own profile" ON profiles
  FOR UPDATE USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Policy for admins to view all profiles (using auth.jwt() to avoid recursion)
CREATE POLICY "Admins can view all profiles" ON profiles
  FOR SELECT USING (
    user_id = auth.uid() OR 
    (auth.jwt() ->> 'role') = 'admin'
  );

-- Policy for admins to update any profile (using auth.jwt() to avoid recursion)
CREATE POLICY "Admins can update any profile" ON profiles
  FOR UPDATE USING (
    user_id = auth.uid() OR 
    (auth.jwt() ->> 'role') = 'admin'
  )
  WITH CHECK (
    user_id = auth.uid() OR 
    (auth.jwt() ->> 'role') = 'admin'
  );

-- Policy for admins to insert profiles
CREATE POLICY "Admins can insert profiles" ON profiles
  FOR INSERT WITH CHECK (
    (auth.jwt() ->> 'role') = 'admin'
  );
