-- Add scheduling fields to checklists table
ALTER TABLE checklists ADD COLUMN IF NOT EXISTS scheduled_date DATE;
ALTER TABLE checklists ADD COLUMN IF NOT EXISTS scheduled_time TIME;
ALTER TABLE checklists ADD COLUMN IF NOT EXISTS schedule_description TEXT;

-- Update existing checklists to have null values for new fields
UPDATE checklists SET scheduled_date = NULL WHERE scheduled_date IS NULL;
UPDATE checklists SET scheduled_time = NULL WHERE scheduled_time IS NULL;
UPDATE checklists SET schedule_description = NULL WHERE schedule_description IS NULL;
