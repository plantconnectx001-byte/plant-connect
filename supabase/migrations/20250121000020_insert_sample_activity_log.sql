-- Insert sample activity log data for testing
-- This will help verify that the Activity Log page is working correctly

-- First, get some user IDs from profiles
DO $$
DECLARE
    admin_user_id UUID;
    manager_user_id UUID;
    technician_user_id UUID;
BEGIN
    -- Get user IDs
    SELECT user_id INTO admin_user_id FROM public.profiles WHERE role = 'admin' LIMIT 1;
    SELECT user_id INTO manager_user_id FROM public.profiles WHERE role = 'manager' LIMIT 1;
    SELECT user_id INTO technician_user_id FROM public.profiles WHERE role = 'technician' LIMIT 1;

    -- Insert sample activity log entries
    INSERT INTO public.activity_log (user_id, action_type, description, details, created_at) VALUES
    (admin_user_id, 'user_management', 'Created user "John Doe"', '{"target_user_name": "John Doe", "target_user_id": "test-user-1"}', NOW() - INTERVAL '2 hours'),
    (admin_user_id, 'user_management', 'Updated user "Jane Smith"', '{"target_user_name": "Jane Smith", "changes": {"role": "manager"}}', NOW() - INTERVAL '1 hour'),
    (manager_user_id, 'checklist_management', 'Created checklist "Daily Safety Check"', '{"checklist_name": "Daily Safety Check", "checklist_id": "test-checklist-1"}', NOW() - INTERVAL '45 minutes'),
    (technician_user_id, 'completion', 'Completed checklist "Equipment Inspection"', '{"checklist_name": "Equipment Inspection", "checklist_id": "test-checklist-2"}', NOW() - INTERVAL '30 minutes'),
    (admin_user_id, 'user_management', 'Changed status of "Mike Johnson" to active', '{"target_user_name": "Mike Johnson", "new_status": "active"}', NOW() - INTERVAL '15 minutes'),
    (manager_user_id, 'assignment', 'Assigned checklist "Weekly Maintenance" to user', '{"checklist_name": "Weekly Maintenance", "assigned_to": "test-user-2"}', NOW() - INTERVAL '10 minutes'),
    (admin_user_id, 'system', 'User "Admin User" logged in', '{"user_name": "Admin User"}', NOW() - INTERVAL '5 minutes'),
    (technician_user_id, 'issue_management', 'Reported issue "Equipment malfunction in Zone A"', '{"issue_title": "Equipment malfunction in Zone A", "issue_id": "test-issue-1"}', NOW() - INTERVAL '2 minutes');

    -- Only insert if we have users
    IF admin_user_id IS NOT NULL THEN
        RAISE NOTICE 'Sample activity log data inserted successfully';
    ELSE
        RAISE NOTICE 'No users found, skipping activity log insertion';
    END IF;
END $$;
