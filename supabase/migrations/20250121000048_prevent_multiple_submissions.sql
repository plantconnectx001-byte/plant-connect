-- Add unique constraint to prevent multiple submissions per technician per checklist
-- This ensures one technician can only submit one checklist once
CREATE UNIQUE INDEX IF NOT EXISTS idx_submissions_unique_technician_checklist 
ON public.submissions (checklist_id, technician_id) 
WHERE status IN ('pending', 'approved', 'rejected', 'in_review');

-- Note: This allows multiple drafts but only one final submission per technician per checklist
