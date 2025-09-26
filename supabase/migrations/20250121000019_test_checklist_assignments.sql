-- Test script to verify checklist_assignments table works
-- This will help debug the issue

-- First, let's check if the table exists and what's in it
DO $$
BEGIN
    -- Check if table exists
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'checklist_assignments') THEN
        RAISE NOTICE 'Table checklist_assignments exists';
        
        -- Check table structure
        RAISE NOTICE 'Table columns: %', (
            SELECT string_agg(column_name, ', ')
            FROM information_schema.columns 
            WHERE table_name = 'checklist_assignments'
        );
        
        -- Check row count
        RAISE NOTICE 'Row count: %', (
            SELECT COUNT(*) FROM public.checklist_assignments
        );
        
    ELSE
        RAISE NOTICE 'Table checklist_assignments does NOT exist';
    END IF;
END $$;

-- Insert a test assignment if we have data (only if no assignments exist)
INSERT INTO public.checklist_assignments (
    checklist_id,
    user_id,
    assigned_by,
    due_date,
    status
)
SELECT 
    c.id as checklist_id,
    p.user_id,
    p.user_id as assigned_by,
    NOW() + INTERVAL '7 days' as due_date,
    'pending' as status
FROM public.checklists c
CROSS JOIN public.profiles p
WHERE c.status = 'active' 
  AND p.status = 'active'
  AND p.role IN ('technician', 'supervisor', 'manager')
  AND NOT EXISTS (SELECT 1 FROM public.checklist_assignments LIMIT 1)
LIMIT 1;

-- Check if the insert worked
SELECT 
    ca.id,
    ca.status,
    p.name as user_name,
    c.name as checklist_name
FROM public.checklist_assignments ca
JOIN public.profiles p ON ca.user_id = p.user_id
JOIN public.checklists c ON ca.checklist_id = c.id
LIMIT 5;
