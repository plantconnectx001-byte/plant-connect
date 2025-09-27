-- Add instructions column to checklist_assignments table
ALTER TABLE public.checklist_assignments 
ADD COLUMN IF NOT EXISTS instructions TEXT;

-- Add comment
COMMENT ON COLUMN public.checklist_assignments.instructions IS 'Optional instructions for the assignment';
