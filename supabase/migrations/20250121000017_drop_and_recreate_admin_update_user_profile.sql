-- Drop existing admin_update_user_profile function if it exists
-- and recreate it with the correct parameters

DROP FUNCTION IF EXISTS public.admin_update_user_profile;

-- Create admin_update_user_profile RPC function
-- This allows admins to update user profiles bypassing RLS

CREATE OR REPLACE FUNCTION public.admin_update_user_profile(
  target_user_id UUID,
  new_name TEXT DEFAULT NULL,
  new_email TEXT DEFAULT NULL,
  new_role TEXT DEFAULT NULL,
  new_status TEXT DEFAULT NULL,
  new_plant_id UUID DEFAULT NULL,
  new_zone_id UUID DEFAULT NULL,
  new_area_id UUID DEFAULT NULL,
  new_manager_id UUID DEFAULT NULL,
  new_supervisor_id UUID DEFAULT NULL
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  result JSON;
BEGIN
  -- Check if the current user is an admin
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE user_id = auth.uid() AND role = 'admin'
  ) THEN
    RAISE EXCEPTION 'Access denied: Only admins can update user profiles';
  END IF;

  -- Update the profile
  UPDATE public.profiles 
  SET 
    name = COALESCE(new_name, name),
    email = COALESCE(new_email, email),
    role = COALESCE(new_role, role),
    status = COALESCE(new_status, status),
    plant_id = COALESCE(new_plant_id, plant_id),
    zone_id = COALESCE(new_zone_id, zone_id),
    area_id = COALESCE(new_area_id, area_id),
    manager_id = COALESCE(new_manager_id, manager_id),
    supervisor_id = COALESCE(new_supervisor_id, supervisor_id),
    updated_at = now()
  WHERE user_id = target_user_id;

  -- Return success
  SELECT json_build_object('success', true, 'message', 'Profile updated successfully') INTO result;
  RETURN result;
END;
$$;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION public.admin_update_user_profile TO authenticated;
