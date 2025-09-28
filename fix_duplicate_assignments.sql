-- Fix for duplicate checklist assignments issue
-- Run this SQL directly in your database

-- 1. First, let's see what duplicates exist
SELECT 
    checklist_id, 
    user_id, 
    due_date, 
    assigned_by, 
    COUNT(*) as duplicate_count
FROM public.checklist_assignments 
GROUP BY checklist_id, user_id, due_date, assigned_by 
HAVING COUNT(*) > 1
ORDER BY duplicate_count DESC;

-- 2. Remove duplicates by keeping only the most recent one
WITH duplicates AS (
  SELECT id, 
         ROW_NUMBER() OVER (
           PARTITION BY checklist_id, user_id, due_date, assigned_by 
           ORDER BY created_at DESC
         ) as rn
  FROM public.checklist_assignments
)
DELETE FROM public.checklist_assignments 
WHERE id IN (
  SELECT id FROM duplicates WHERE rn > 1
);

-- 3. Drop the old unique constraint
ALTER TABLE public.checklist_assignments 
DROP CONSTRAINT IF EXISTS checklist_assignments_checklist_id_user_id_key;

-- 4. Add the new unique constraint that allows multiple assignments with different due dates
ALTER TABLE public.checklist_assignments 
ADD CONSTRAINT checklist_assignments_unique_assignment 
UNIQUE (checklist_id, user_id, due_date, assigned_by);

-- 5. Add indexes for better performance
CREATE INDEX IF NOT EXISTS idx_checklist_assignments_user_checklist_status 
ON public.checklist_assignments(user_id, checklist_id, status);

CREATE INDEX IF NOT EXISTS idx_checklist_assignments_due_date_status 
ON public.checklist_assignments(due_date, status);

-- 6. Update table comment
COMMENT ON TABLE public.checklist_assignments IS 'Stores assignments of checklists to users with due dates and status tracking. Multiple assignments of the same checklist to the same user are allowed with different due dates.';

-- 7. Add constraint comment
COMMENT ON CONSTRAINT checklist_assignments_unique_assignment ON public.checklist_assignments 
IS 'Ensures unique assignments per user-checklist-due_date-assigned_by combination, allowing multiple assignments of the same checklist with different due dates';
