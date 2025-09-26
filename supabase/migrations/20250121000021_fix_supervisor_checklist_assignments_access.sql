-- Fix RLS policies for checklist_assignments to allow supervisors to manage assignments
-- This allows supervisors to assign checklists to technicians in their zone

-- Drop existing restrictive policies
DROP POLICY IF EXISTS "Admins can create assignments" ON public.checklist_assignments;
DROP POLICY IF EXISTS "Admins can update assignments" ON public.checklist_assignments;
DROP POLICY IF EXISTS "Admins can delete assignments" ON public.checklist_assignments;

-- Create new policies that allow supervisors and above to manage assignments
CREATE POLICY "Supervisors and above can create assignments" ON public.checklist_assignments
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE user_id = auth.uid() 
      AND role IN ('supervisor', 'manager', 'admin')
    )
  );

CREATE POLICY "Supervisors and above can update assignments" ON public.checklist_assignments
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE user_id = auth.uid() 
      AND role IN ('supervisor', 'manager', 'admin')
    )
  );

CREATE POLICY "Supervisors and above can delete assignments" ON public.checklist_assignments
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE user_id = auth.uid() 
      AND role IN ('supervisor', 'manager', 'admin')
    )
  );

-- Also allow supervisors to view assignments for technicians in their zone
CREATE POLICY "Supervisors can view assignments in their zone" ON public.checklist_assignments
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.profiles p1
      JOIN public.profiles p2 ON p1.zone_id = p2.zone_id
      WHERE p1.user_id = auth.uid() 
      AND p1.role IN ('supervisor', 'manager', 'admin')
      AND p2.user_id = checklist_assignments.user_id
    )
  );

-- Keep the existing admin policy for viewing all assignments
-- (This is already there from the previous migration)

