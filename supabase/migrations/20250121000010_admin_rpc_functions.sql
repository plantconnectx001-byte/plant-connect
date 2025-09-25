-- Create RPC functions for admin operations that bypass RLS
CREATE OR REPLACE FUNCTION admin_update_user_profile(
  target_user_id UUID,
  new_name TEXT DEFAULT NULL,
  new_email TEXT DEFAULT NULL,
  new_role TEXT DEFAULT NULL,
  new_plant TEXT DEFAULT NULL,
  new_zone TEXT DEFAULT NULL,
  new_area TEXT DEFAULT NULL,
  new_status TEXT DEFAULT NULL,
  new_manager_id UUID DEFAULT NULL,
  new_supervisor_id UUID DEFAULT NULL
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  result JSON;
  current_user_role TEXT;
BEGIN
  -- Get current user's role
  SELECT role INTO current_user_role
  FROM profiles
  WHERE user_id = auth.uid();

  -- Check if the current user is an admin
  IF current_user_role != 'admin' THEN
    RAISE EXCEPTION 'Access denied: Only admins can update user profiles';
  END IF;

  -- Update the user's profile
  UPDATE profiles
  SET
    name = COALESCE(new_name, name),
    email = COALESCE(new_email, email),
    role = COALESCE(new_role, role),
    plant = COALESCE(new_plant, plant),
    zone = COALESCE(new_zone, zone),
    area = COALESCE(new_area, area),
    status = COALESCE(new_status, status),
    manager_id = COALESCE(new_manager_id, manager_id),
    supervisor_id = COALESCE(new_supervisor_id, supervisor_id)
  WHERE user_id = target_user_id;

  -- Return the updated user data
  SELECT to_json(p.*) INTO result
  FROM profiles p
  WHERE p.user_id = target_user_id;

  RETURN result;
END;
$$;
