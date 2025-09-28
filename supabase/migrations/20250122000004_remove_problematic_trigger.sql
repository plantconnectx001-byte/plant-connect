-- Remove the problematic trigger that references assignment_id column
-- This column doesn't exist yet, so the trigger is causing errors

-- Drop the trigger if it exists
DROP TRIGGER IF EXISTS trigger_sync_submission_assignment_status ON public.submissions;

-- Drop the function if it exists
DROP FUNCTION IF EXISTS sync_submission_assignment_status();

-- Note: The status synchronization is now handled in the application logic
-- in SubmissionPreview.tsx using checklist_id and technician_id relationships

