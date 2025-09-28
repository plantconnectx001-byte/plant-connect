-- Fix checklist assignments to allow multiple assignments of same checklist to same user
-- This migration removes the problematic unique constraint and adds proper indexing

-- 1. Drop the problematic unique constraint that prevents multiple assignments
ALTER TABLE public.checklist_assignments 
DROP CONSTRAINT IF EXISTS checklist_assignments_checklist_id_user_id_key;

-- 2. Handle existing duplicate data by removing duplicates and keeping the most recent one
-- This ensures we can have multiple assignments of the same checklist to the same user
-- but prevents creating identical assignments (same checklist, user, due_date, assigned_by)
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

-- 3. Add a new unique constraint that allows multiple assignments but prevents exact duplicates
-- This ensures we can have multiple assignments of the same checklist to the same user
-- but prevents creating identical assignments (same checklist, user, due_date, assigned_by)
ALTER TABLE public.checklist_assignments 
ADD CONSTRAINT checklist_assignments_unique_assignment 
UNIQUE (checklist_id, user_id, due_date, assigned_by);

-- 4. Add an index for better performance on common queries
CREATE INDEX IF NOT EXISTS idx_checklist_assignments_user_checklist_status 
ON public.checklist_assignments(user_id, checklist_id, status);

-- 5. Add an index for due date queries
CREATE INDEX IF NOT EXISTS idx_checklist_assignments_due_date_status 
ON public.checklist_assignments(due_date, status);

-- 6. Update the table comment to reflect the new structure
COMMENT ON TABLE public.checklist_assignments IS 'Stores assignments of checklists to users with due dates and status tracking. Multiple assignments of the same checklist to the same user are allowed with different due dates.';

-- 7. Add a comment explaining the new unique constraint
COMMENT ON CONSTRAINT checklist_assignments_unique_assignment ON public.checklist_assignments 
IS 'Ensures unique assignments per user-checklist-due_date-assigned_by combination, allowing multiple assignments of the same checklist with different due dates';
