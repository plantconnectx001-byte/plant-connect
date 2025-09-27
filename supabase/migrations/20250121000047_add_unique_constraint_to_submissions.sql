-- Add unique constraint to prevent duplicate drafts per user-checklist
-- This allows only one draft per user per checklist
CREATE UNIQUE INDEX IF NOT EXISTS idx_submissions_unique_draft 
ON public.submissions (checklist_id, technician_id) 
WHERE status = 'draft';
