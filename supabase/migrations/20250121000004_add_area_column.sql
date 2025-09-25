-- Add area column to profiles table if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'profiles' 
        AND column_name = 'area'
    ) THEN
        ALTER TABLE profiles ADD COLUMN area TEXT;
    END IF;
END $$;
