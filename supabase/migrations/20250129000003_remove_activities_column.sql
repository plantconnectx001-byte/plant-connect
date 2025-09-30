-- Migration to remove the activities column from logbook_entries
-- This should only be run after the data has been migrated to individual_activities

-- First, ensure all data has been migrated
DO $$
DECLARE
    unmigrated_count INTEGER;
BEGIN
    -- Check if there are any logbook entries with activities that haven't been migrated
    SELECT COUNT(*) INTO unmigrated_count
    FROM public.logbook_entries 
    WHERE activities IS NOT NULL AND array_length(activities, 1) > 0;
    
    IF unmigrated_count > 0 THEN
        RAISE EXCEPTION 'Cannot remove activities column. % logbook entries still have unmigrated activities. Run the migration script first.', unmigrated_count;
    END IF;
    
    RAISE NOTICE 'All activities have been migrated. Proceeding to remove activities column.';
END $$;

-- Drop the activities column
ALTER TABLE public.logbook_entries DROP COLUMN IF EXISTS activities;

-- Add a comment to document the change
COMMENT ON TABLE public.logbook_entries IS 'Logbook entries now use individual_activities table for activity tracking';
