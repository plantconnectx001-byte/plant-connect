-- Add assignment_id to submissions table to properly link submissions to specific assignments
-- This fixes the issue where multiple assignments of the same checklist get confused

-- 1. Add assignment_id column to submissions table
ALTER TABLE public.submissions 
ADD COLUMN IF NOT EXISTS assignment_id UUID REFERENCES public.checklist_assignments(id) ON DELETE CASCADE;

-- 2. Create index for better performance
CREATE INDEX IF NOT EXISTS idx_submissions_assignment_id ON public.submissions(assignment_id);

-- 3. Create index for combined queries
CREATE INDEX IF NOT EXISTS idx_submissions_technician_assignment ON public.submissions(technician_id, assignment_id);

-- 4. Add comment explaining the new field
COMMENT ON COLUMN public.submissions.assignment_id IS 'Reference to the specific checklist assignment this submission belongs to. Allows multiple assignments of the same checklist to be tracked separately.';

-- 5. Update existing submissions to link them to assignments where possible
-- This is a best-effort migration for existing data
UPDATE public.submissions 
SET assignment_id = ca.id
FROM public.checklist_assignments ca
WHERE submissions.checklist_id = ca.checklist_id 
  AND submissions.technician_id = ca.user_id
  AND submissions.assignment_id IS NULL
  AND ca.status IN ('pending', 'in_progress', 'completed');

-- 6. Add a constraint to ensure assignment_id is provided for new submissions
-- (We'll make this required in the application logic rather than at DB level to avoid breaking existing code)
