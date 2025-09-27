-- Improve checklist assignment logic with proper role-based workflow
-- This migration restructures the assignment system for better admin/supervisor/technician workflow

-- 1. Add assignment scheduling fields to checklist_assignments
ALTER TABLE public.checklist_assignments 
ADD COLUMN IF NOT EXISTS assignment_type TEXT DEFAULT 'single' CHECK (assignment_type IN ('single', 'recurring')),
ADD COLUMN IF NOT EXISTS frequency TEXT CHECK (frequency IN ('daily', 'weekly', 'monthly')),
ADD COLUMN IF NOT EXISTS frequency_interval INTEGER DEFAULT 1, -- Every N days/weeks/months
ADD COLUMN IF NOT EXISTS max_repetitions INTEGER DEFAULT 10, -- Max 10 repetitions
ADD COLUMN IF NOT EXISTS current_repetition INTEGER DEFAULT 1, -- Current repetition count
ADD COLUMN IF NOT EXISTS parent_assignment_id UUID REFERENCES public.checklist_assignments(id), -- For recurring assignments
ADD COLUMN IF NOT EXISTS shift TEXT CHECK (shift IN ('morning', 'afternoon', 'evening', 'night', 'all')),
ADD COLUMN IF NOT EXISTS start_date DATE, -- When recurring assignments start
ADD COLUMN IF NOT EXISTS end_date DATE, -- When recurring assignments end
ADD COLUMN IF NOT EXISTS is_template BOOLEAN DEFAULT false, -- For supervisor assignment templates
ADD COLUMN IF NOT EXISTS template_id UUID REFERENCES public.checklist_assignments(id); -- Reference to template

-- 2. Create assignment_schedules table for complex scheduling
CREATE TABLE IF NOT EXISTS public.assignment_schedules (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  assignment_id UUID NOT NULL REFERENCES public.checklist_assignments(id) ON DELETE CASCADE,
  scheduled_date DATE NOT NULL,
  scheduled_time TIME,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'overdue', 'cancelled')),
  completed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  
  -- Ensure unique scheduled assignments per user-checklist-date
  UNIQUE(assignment_id, scheduled_date)
);

-- 3. Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_assignment_schedules_assignment_id ON public.assignment_schedules(assignment_id);
CREATE INDEX IF NOT EXISTS idx_assignment_schedules_scheduled_date ON public.assignment_schedules(scheduled_date);
CREATE INDEX IF NOT EXISTS idx_assignment_schedules_status ON public.assignment_schedules(status);
CREATE INDEX IF NOT EXISTS idx_checklist_assignments_assignment_type ON public.checklist_assignments(assignment_type);
CREATE INDEX IF NOT EXISTS idx_checklist_assignments_frequency ON public.checklist_assignments(frequency);
CREATE INDEX IF NOT EXISTS idx_checklist_assignments_shift ON public.checklist_assignments(shift);

-- 4. Update RLS policies for new structure
ALTER TABLE public.assignment_schedules ENABLE ROW LEVEL SECURITY;

-- Policy for users to view their own scheduled assignments
CREATE POLICY "Users can view their own scheduled assignments" ON public.assignment_schedules
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.checklist_assignments ca
      WHERE ca.id = assignment_schedules.assignment_id 
      AND ca.user_id = auth.uid()
    )
  );

-- Policy for supervisors to manage scheduled assignments for their team
CREATE POLICY "Supervisors can manage team scheduled assignments" ON public.assignment_schedules
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.checklist_assignments ca
      JOIN public.profiles p ON ca.user_id = p.user_id
      WHERE ca.id = assignment_schedules.assignment_id 
      AND p.supervisor_id = auth.uid()
    )
  );

-- Policy for admins to manage all scheduled assignments
CREATE POLICY "Admins can manage all scheduled assignments" ON public.assignment_schedules
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

-- 5. Create function to generate recurring assignments
CREATE OR REPLACE FUNCTION generate_recurring_assignments()
RETURNS void AS $$
DECLARE
  assignment_record RECORD;
  base_date DATE;
  next_date DATE;
  repetition_count INTEGER;
BEGIN
  -- Find all recurring assignments that need new instances
  FOR assignment_record IN 
    SELECT ca.*, 
           COUNT(sa.id) as scheduled_count
    FROM public.checklist_assignments ca
    LEFT JOIN public.assignment_schedules sa ON ca.id = sa.assignment_id
    WHERE ca.assignment_type = 'recurring' 
    AND ca.current_repetition < ca.max_repetitions
    AND (ca.end_date IS NULL OR ca.end_date >= CURRENT_DATE)
    GROUP BY ca.id
  LOOP
    -- Calculate next scheduled date based on frequency
    base_date := COALESCE(assignment_record.start_date, assignment_record.assigned_at::DATE);
    
    -- Calculate how many instances should exist
    repetition_count := assignment_record.current_repetition;
    
    -- Generate missing instances
    WHILE repetition_count < assignment_record.max_repetitions LOOP
      -- Calculate next date based on frequency
      CASE assignment_record.frequency
        WHEN 'daily' THEN
          next_date := base_date + (assignment_record.frequency_interval * repetition_count) * INTERVAL '1 day';
        WHEN 'weekly' THEN
          next_date := base_date + (assignment_record.frequency_interval * repetition_count) * INTERVAL '1 week';
        WHEN 'monthly' THEN
          next_date := base_date + (assignment_record.frequency_interval * repetition_count) * INTERVAL '1 month';
      END CASE;
      
      -- Only create if not already exists and within end date
      IF NOT EXISTS (
        SELECT 1 FROM public.assignment_schedules 
        WHERE assignment_id = assignment_record.id 
        AND scheduled_date = next_date
      ) AND (assignment_record.end_date IS NULL OR next_date <= assignment_record.end_date) THEN
        
        INSERT INTO public.assignment_schedules (
          assignment_id, 
          scheduled_date, 
          scheduled_time,
          status
        ) VALUES (
          assignment_record.id,
          next_date,
          assignment_record.due_date::TIME,
          'pending'
        );
      END IF;
      
      repetition_count := repetition_count + 1;
    END LOOP;
    
    -- Update current repetition count
    UPDATE public.checklist_assignments 
    SET current_repetition = repetition_count
    WHERE id = assignment_record.id;
  END LOOP;
END;
$$ LANGUAGE plpgsql;

-- 6. Create function to mark assignments as overdue
CREATE OR REPLACE FUNCTION mark_overdue_assignments()
RETURNS void AS $$
BEGIN
  -- Mark overdue assignments
  UPDATE public.assignment_schedules 
  SET status = 'overdue'
  WHERE status = 'pending' 
  AND scheduled_date < CURRENT_DATE;
  
  -- Mark overdue main assignments
  UPDATE public.checklist_assignments 
  SET status = 'overdue'
  WHERE status = 'pending' 
  AND due_date < CURRENT_DATE;
END;
$$ LANGUAGE plpgsql;

-- 7. Create function to clean up completed recurring assignments
CREATE OR REPLACE FUNCTION cleanup_completed_recurring_assignments()
RETURNS void AS $$
BEGIN
  -- Mark recurring assignments as completed when all instances are done
  UPDATE public.checklist_assignments 
  SET status = 'completed'
  WHERE assignment_type = 'recurring'
  AND current_repetition >= max_repetitions
  AND status != 'completed';
END;
$$ LANGUAGE plpgsql;

-- 8. Create scheduled job to run these functions (this would be set up in Supabase cron)
-- For now, we'll create a manual trigger function
CREATE OR REPLACE FUNCTION process_assignment_schedules()
RETURNS void AS $$
BEGIN
  PERFORM generate_recurring_assignments();
  PERFORM mark_overdue_assignments();
  PERFORM cleanup_completed_recurring_assignments();
END;
$$ LANGUAGE plpgsql;
