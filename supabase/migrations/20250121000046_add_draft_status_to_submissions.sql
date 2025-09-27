-- Add 'draft' status to submissions table
ALTER TABLE public.submissions 
DROP CONSTRAINT IF EXISTS submissions_status_check;

ALTER TABLE public.submissions 
ADD CONSTRAINT submissions_status_check 
CHECK (status IN ('draft', 'pending', 'approved', 'rejected', 'in_review'));
