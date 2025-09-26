-- Fix the get_user_role function to handle edge cases and add better error handling
-- This should resolve the "Access denied. Admin privileges required" error

-- Drop and recreate the get_user_role function with better error handling
DROP FUNCTION IF EXISTS public.get_user_role(UUID);

CREATE OR REPLACE FUNCTION public.get_user_role(user_uuid UUID)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  user_role TEXT;
BEGIN
  -- Handle NULL input
  IF user_uuid IS NULL THEN
    RETURN NULL;
  END IF;
  
  -- Get the role from profiles table
  SELECT role INTO user_role 
  FROM public.profiles 
  WHERE user_id = user_uuid;
  
  -- Return the role or NULL if not found
  RETURN user_role;
END;
$$;

-- Also create a safer version that returns 'unknown' instead of NULL
CREATE OR REPLACE FUNCTION public.get_user_role_safe(user_uuid UUID)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  user_role TEXT;
BEGIN
  -- Handle NULL input
  IF user_uuid IS NULL THEN
    RETURN 'unknown';
  END IF;
  
  -- Get the role from profiles table
  SELECT role INTO user_role 
  FROM public.profiles 
  WHERE user_id = user_uuid;
  
  -- Return the role or 'unknown' if not found
  RETURN COALESCE(user_role, 'unknown');
END;
$$;

