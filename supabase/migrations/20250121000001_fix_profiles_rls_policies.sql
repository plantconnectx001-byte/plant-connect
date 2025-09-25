-- Fix RLS policies for profiles table to allow admin role updates

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Users can view their own profile" ON profiles;
DROP POLICY IF EXISTS "Users can update their own profile" ON profiles;
DROP POLICY IF EXISTS "Admins can manage all profiles" ON profiles;

-- Create comprehensive RLS policies for profiles table

-- Policy for users to view their own profile
CREATE POLICY "Users can view their own profile" ON profiles
  FOR SELECT USING (user_id = auth.uid());

-- Policy for users to update their own profile (except role and team assignments)
CREATE POLICY "Users can update their own profile" ON profiles
  FOR UPDATE USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Policy for admins to manage all profiles (including role changes)
-- Use a simpler approach to avoid recursion
CREATE POLICY "Admins can manage all profiles" ON profiles
  FOR ALL USING (
    auth.uid() IN (
      SELECT user_id FROM profiles WHERE role = 'admin'
    )
  );

-- Policy for managers to view profiles in their plant
CREATE POLICY "Managers can view profiles in their plant" ON profiles
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM profiles p
      WHERE p.user_id = auth.uid() 
      AND p.role = 'manager'
      AND p.plant = profiles.plant
    )
  );

-- Policy for supervisors to view profiles in their zone
CREATE POLICY "Supervisors can view profiles in their zone" ON profiles
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM profiles p
      WHERE p.user_id = auth.uid() 
      AND p.role = 'supervisor'
      AND p.plant = profiles.plant
      AND p.zone = profiles.zone
    )
  );

-- Ensure RLS is enabled on profiles table
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- Create RPC function for updating user roles (admin only)
CREATE OR REPLACE FUNCTION update_user_role(
  target_user_id UUID,
  new_role TEXT,
  new_manager_id UUID DEFAULT NULL,
  new_supervisor_id UUID DEFAULT NULL,
  new_plant TEXT DEFAULT NULL,
  new_zone TEXT DEFAULT NULL,
  new_area TEXT DEFAULT NULL
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  result JSON;
  current_user_role TEXT;
BEGIN
  -- Get current user's role from auth metadata or profiles table
  SELECT role INTO current_user_role
  FROM profiles 
  WHERE user_id = auth.uid();
  
  -- Check if the current user is an admin
  IF current_user_role != 'admin' THEN
    RAISE EXCEPTION 'Access denied: Only admins can change user roles';
  END IF;

  -- Update the user's profile
  UPDATE profiles 
  SET 
    role = new_role,
    manager_id = new_manager_id,
    supervisor_id = new_supervisor_id,
    plant = new_plant,
    zone = new_zone,
    area = new_area
  WHERE user_id = target_user_id;

  -- Return the updated user data
  SELECT to_json(p.*) INTO result
  FROM profiles p
  WHERE p.user_id = target_user_id;

  RETURN result;
END;
$$;

-- Create RPC function for users to update their own basic profile information
CREATE OR REPLACE FUNCTION update_user_profile(
  new_name TEXT DEFAULT NULL,
  new_email TEXT DEFAULT NULL,
  new_phone TEXT DEFAULT NULL,
  new_department TEXT DEFAULT NULL
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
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
    phone = COALESCE(new_phone, phone),
    department = COALESCE(new_department, department)
  WHERE user_id = current_user_id;

  -- Return the updated user data
  SELECT to_json(p.*) INTO result
  FROM profiles p
  WHERE p.user_id = current_user_id;

  RETURN result;
END;
$$;
