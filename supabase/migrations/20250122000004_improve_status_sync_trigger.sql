-- Improve status synchronization between submissions and assignments
-- This migration enhances the existing trigger to be more robust

-- Drop existing trigger and function if they exist
DROP TRIGGER IF EXISTS trigger_sync_submission_assignment_status ON public.submissions;
DROP FUNCTION IF EXISTS sync_submission_assignment_status();

-- Create improved function to sync submission status with assignment status
CREATE OR REPLACE FUNCTION sync_submission_assignment_status()
RETURNS TRIGGER AS $$
DECLARE
  assignment_id_value UUID;
  assignment_exists BOOLEAN;
BEGIN
  -- Get assignment_id from responses JSONB field
  assignment_id_value := (NEW.responses->>'assignment_id')::UUID;
  
  -- Only proceed if assignment_id exists
  IF assignment_id_value IS NOT NULL THEN
    -- Check if assignment exists
    SELECT EXISTS(
      SELECT 1 FROM public.checklist_assignments 
      WHERE id = assignment_id_value
    ) INTO assignment_exists;
    
    IF assignment_exists THEN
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
      
      -- If submission is pending, mark assignment as active
      IF NEW.status = 'pending' AND (OLD.status IS NULL OR OLD.status != 'pending') THEN
        UPDATE public.checklist_assignments 
        SET 
          status = 'active',
          updated_at = NOW()
        WHERE id = assignment_id_value;
        
        -- Log the status change
        RAISE NOTICE 'Assignment % marked as active due to submission pending', assignment_id_value;
      END IF;
    ELSE
      -- Assignment not found, try to find by checklist_id and technician_id
      UPDATE public.checklist_assignments 
      SET 
        status = CASE 
          WHEN NEW.status = 'approved' THEN 'completed'
          WHEN NEW.status = 'rejected' THEN 'pending'
          WHEN NEW.status = 'in_review' THEN 'in_progress'
          WHEN NEW.status = 'pending' THEN 'active'
          ELSE status
        END,
        completed_at = CASE 
          WHEN NEW.status = 'approved' THEN NOW()
          ELSE completed_at
        END,
        updated_at = NOW()
      WHERE checklist_id = NEW.checklist_id 
        AND user_id = NEW.technician_id
        AND status IN ('active', 'pending', 'in_progress');
        
      -- Log the fallback update
      RAISE NOTICE 'Assignment updated via fallback method for submission %', NEW.id;
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to automatically sync statuses when submission status changes
CREATE TRIGGER trigger_sync_submission_assignment_status
  AFTER UPDATE OF status ON public.submissions
  FOR EACH ROW
  EXECUTE FUNCTION sync_submission_assignment_status();

-- Add comments explaining the trigger
COMMENT ON FUNCTION sync_submission_assignment_status() IS 'Automatically syncs submission status with assignment status when submission status changes. Handles both direct assignment_id lookup and fallback to checklist_id/technician_id matching.';
COMMENT ON TRIGGER trigger_sync_submission_assignment_status ON public.submissions IS 'Triggers status synchronization between submissions and assignments when submission status is updated.';

-- Create a function to manually sync all existing submissions with their assignments
CREATE OR REPLACE FUNCTION sync_all_submission_assignment_statuses()
RETURNS TABLE(
  submission_id UUID,
  assignment_id UUID,
  submission_status TEXT,
  assignment_status TEXT,
  synced BOOLEAN
) AS $$
BEGIN
  RETURN QUERY
  WITH submission_updates AS (
    SELECT 
      s.id as submission_id,
      s.status as submission_status,
      (s.responses->>'assignment_id')::UUID as assignment_id,
      CASE 
        WHEN s.status = 'approved' THEN 'completed'
        WHEN s.status = 'rejected' THEN 'pending'
        WHEN s.status = 'in_review' THEN 'in_progress'
        WHEN s.status = 'pending' THEN 'active'
        ELSE 'active'
      END as target_assignment_status
    FROM public.submissions s
    WHERE s.responses->>'assignment_id' IS NOT NULL
  ),
  assignment_updates AS (
    UPDATE public.checklist_assignments ca
    SET 
      status = su.target_assignment_status,
      completed_at = CASE 
        WHEN su.target_assignment_status = 'completed' THEN NOW()
        ELSE completed_at
      END,
      updated_at = NOW()
    FROM submission_updates su
    WHERE ca.id = su.assignment_id
    RETURNING ca.id, ca.status
  )
  SELECT 
    su.submission_id,
    su.assignment_id,
    su.submission_status,
    au.status as assignment_status,
    (au.status = su.target_assignment_status) as synced
  FROM submission_updates su
  LEFT JOIN assignment_updates au ON au.id = su.assignment_id;
END;
$$ LANGUAGE plpgsql;

-- Add comment for the manual sync function
COMMENT ON FUNCTION sync_all_submission_assignment_statuses() IS 'Manually syncs all existing submissions with their corresponding assignments. Returns a table showing which submissions were synced and their statuses.';
