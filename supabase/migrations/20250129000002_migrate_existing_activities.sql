-- Migration script to convert existing array-based activities to individual records
-- This script will:
-- 1. Extract activities from the TEXT[] array in logbook_entries
-- 2. Create individual records in the new individual_activities table
-- 3. Preserve the original timestamps by using the logbook_entry's created_at

DO $$
DECLARE
    logbook_record RECORD;
    activity_text TEXT;
    activity_type TEXT;
    activity_description TEXT;
    activity_index INTEGER;
BEGIN
    -- Loop through all logbook entries that have activities
    FOR logbook_record IN 
        SELECT id, activities, created_at 
        FROM public.logbook_entries 
        WHERE activities IS NOT NULL AND array_length(activities, 1) > 0
    LOOP
        -- Loop through each activity in the array
        activity_index := 0;
        FOREACH activity_text IN ARRAY logbook_record.activities
        LOOP
            -- Parse the activity string to extract type and description
            -- Format is typically "Activity Type: Description"
            IF position(': ' in activity_text) > 0 THEN
                activity_type := split_part(activity_text, ': ', 1);
                activity_description := substring(activity_text from position(': ' in activity_text) + 2);
            ELSE
                -- If no colon found, treat the whole string as description
                activity_type := 'Activity';
                activity_description := activity_text;
            END IF;
            
            -- Insert individual activity record
            INSERT INTO public.individual_activities (
                logbook_entry_id,
                activity_type,
                activity_description,
                created_at,
                updated_at
            ) VALUES (
                logbook_record.id,
                activity_type,
                activity_description,
                logbook_record.created_at + (activity_index * interval '1 minute'),
                logbook_record.created_at + (activity_index * interval '1 minute')
            );
            
            activity_index := activity_index + 1;
        END LOOP;
    END LOOP;
    
    RAISE NOTICE 'Migration completed. Converted activities from array format to individual records.';
END $$;
