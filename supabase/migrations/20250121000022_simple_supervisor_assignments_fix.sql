-- Simple fix for supervisor checklist assignments access
-- Drop and recreate policies with simpler logic

-- Drop all existing policies on checklist_assignments
DROP POLICY IF EXISTS "Users can view their own assignments" ON public.checklist_assignments;
DROP POLICY IF EXISTS "Admins can view all assignments" ON public.checklist_assignments;
DROP POLICY IF EXISTS "Admins can create assignments" ON public.checklist_assignments;
DROP POLICY IF EXISTS "Admins can update assignments" ON public.checklist_assignments;
DROP POLICY IF EXISTS "Admins can delete assignments" ON public.checklist_assignments;
DROP POLICY IF EXISTS "Supervisors and above can create assignments" ON public.checklist_assignments;
DROP POLICY IF EXISTS "Supervisors and above can update assignments" ON public.checklist_assignments;
DROP POLICY IF EXISTS "Supervisors and above can delete assignments" ON public.checklist_assignments;
DROP POLICY IF EXISTS "Supervisors can view assignments in their zone" ON public.checklist_assignments;

-- Create simple policies that allow supervisors and above
CREATE POLICY "Allow all for supervisors and above" ON public.checklist_assignments
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE user_id = auth.uid() 
      AND role IN ('supervisor', 'manager', 'admin')
    )
  ) WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE user_id = auth.uid() 
      AND role IN ('supervisor', 'manager', 'admin')
    )
  );

-- Allow users to view their own assignments
CREATE POLICY "Users can view their own assignments" ON public.checklist_assignments
  FOR SELECT USING (user_id = auth.uid());

