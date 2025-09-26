-- Create checklist_assignments table if it doesn't exist
-- This table stores assignments of checklists to users

CREATE TABLE IF NOT EXISTS public.checklist_assignments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  checklist_id UUID NOT NULL REFERENCES public.checklists(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  assigned_by UUID NOT NULL REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  assigned_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  due_date TIMESTAMP WITH TIME ZONE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed', 'overdue', 'cancelled')),
  completed_at TIMESTAMP WITH TIME ZONE,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  
  -- Ensure unique assignments per user-checklist
  UNIQUE(checklist_id, user_id)
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_checklist_assignments_checklist_id ON public.checklist_assignments(checklist_id);
CREATE INDEX IF NOT EXISTS idx_checklist_assignments_user_id ON public.checklist_assignments(user_id);
CREATE INDEX IF NOT EXISTS idx_checklist_assignments_status ON public.checklist_assignments(status);
CREATE INDEX IF NOT EXISTS idx_checklist_assignments_due_date ON public.checklist_assignments(due_date);

-- Enable RLS
ALTER TABLE public.checklist_assignments ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
CREATE POLICY "Users can view their own assignments" ON public.checklist_assignments
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "Admins can view all assignments" ON public.checklist_assignments
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

CREATE POLICY "Admins can create assignments" ON public.checklist_assignments
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

CREATE POLICY "Admins can update assignments" ON public.checklist_assignments
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

CREATE POLICY "Admins can delete assignments" ON public.checklist_assignments
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

-- Add comments
COMMENT ON TABLE public.checklist_assignments IS 'Stores assignments of checklists to users with due dates and status tracking';
COMMENT ON COLUMN public.checklist_assignments.checklist_id IS 'Reference to the checklist being assigned';
COMMENT ON COLUMN public.checklist_assignments.user_id IS 'Reference to the user the checklist is assigned to';
COMMENT ON COLUMN public.checklist_assignments.assigned_by IS 'Reference to the user who made the assignment';
COMMENT ON COLUMN public.checklist_assignments.due_date IS 'When the checklist should be completed by';
COMMENT ON COLUMN public.checklist_assignments.status IS 'Current status of the assignment';
