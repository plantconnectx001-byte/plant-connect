-- Fix assignment status constraint to include all necessary statuses
-- This migration updates the checklist_assignments table to allow all status values
-- needed for proper status synchronization

-- Drop the existing constraint
ALTER TABLE public.checklist_assignments 
DROP CONSTRAINT IF EXISTS checklist_assignments_status_check;

-- Add the updated constraint with all necessary status values
ALTER TABLE public.checklist_assignments 
ADD CONSTRAINT checklist_assignments_status_check 
CHECK (status IN ('active', 'pending', 'in_progress', 'completed', 'overdue', 'cancelled'));

-- Add comment explaining the status values
COMMENT ON COLUMN public.checklist_assignments.status IS 'Assignment status: active (default), pending (waiting), in_progress (being worked on), completed (finished), overdue (past due), cancelled (cancelled)';
