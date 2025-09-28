-- Create a function to sync submission status with assignment status
-- This ensures that when a submission is approved/rejected, the assignment status is updated accordingly

CREATE OR REPLACE FUNCTION sync_submission_assignment_status()
RETURNS TRIGGER AS $$
DECLARE
  assignment_id_value UUID;
BEGIN
  -- Check if assignment_id column exists and get its value
  BEGIN
    assignment_id_value := NEW.assignment_id;
  EXCEPTION
    WHEN undefined_column THEN
      -- Column doesn't exist yet, skip synchronization
      RETURN NEW;
  END;
  
  -- Only proceed if assignment_id is not null
  IF assignment_id_value IS NOT NULL THEN
    -- If submission is approved, mark assignment as completed
    IF NEW.status = 'approved' AND (OLD.status IS NULL OR OLD.status != 'approved') THEN
      UPDATE public.checklist_assignments 
      SET 
        status = 'completed',
        completed_at = NOW(),
        updated_at = NOW()
      WHERE id = assignment_id_value;
      
      -- Log the status change
      RAISE NOTICE 'Assignment % marked as completed due to submission approval', assignment_id_value;
    END IF;
    
    -- If submission is rejected, mark assignment as pending (so it reappears in technician dashboard)
    IF NEW.status = 'rejected' AND (OLD.status IS NULL OR OLD.status != 'rejected') THEN
      UPDATE public.checklist_assignments 
      SET 
        status = 'pending',
        completed_at = NULL,
        updated_at = NOW()
      WHERE id = assignment_id_value;
      
      -- Log the status change
      RAISE NOTICE 'Assignment % marked as pending due to submission rejection', assignment_id_value;
    END IF;
    
    -- If submission is in_review, mark assignment as in_progress
    IF NEW.status = 'in_review' AND (OLD.status IS NULL OR OLD.status != 'in_review') THEN
      UPDATE public.checklist_assignments 
      SET 
        status = 'in_progress',
        updated_at = NOW()
      WHERE id = assignment_id_value;
      
      -- Log the status change
      RAISE NOTICE 'Assignment % marked as in_progress due to submission in_review', assignment_id_value;
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to automatically sync statuses when submission status changes
DROP TRIGGER IF EXISTS trigger_sync_submission_assignment_status ON public.submissions;
CREATE TRIGGER trigger_sync_submission_assignment_status
  AFTER UPDATE OF status ON public.submissions
  FOR EACH ROW
  EXECUTE FUNCTION sync_submission_assignment_status();

-- Add comment explaining the trigger
COMMENT ON FUNCTION sync_submission_assignment_status() IS 'Automatically syncs submission status with assignment status when submission status changes';
COMMENT ON TRIGGER trigger_sync_submission_assignment_status ON public.submissions IS 'Triggers status synchronization between submissions and assignments';
