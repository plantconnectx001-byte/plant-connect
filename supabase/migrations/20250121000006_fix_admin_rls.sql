-- Fix RLS policies to allow admin updates
-- Drop existing policies that might be blocking admin updates
DROP POLICY IF EXISTS "Users can update their own profile" ON profiles;

-- Create new policy that allows users to update their own profile AND admins to update any profile
CREATE POLICY "Users can update their own profile or admins can update any profile" ON profiles
  FOR UPDATE USING (
    user_id = auth.uid() OR 
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  )
  WITH CHECK (
    user_id = auth.uid() OR 
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

-- Also allow admins to view all profiles
CREATE POLICY "Admins can view all profiles" ON profiles
  FOR SELECT USING (
    user_id = auth.uid() OR 
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );
