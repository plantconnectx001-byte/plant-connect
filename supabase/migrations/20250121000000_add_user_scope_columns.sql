-- Add area column to profiles table
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS area TEXT;

-- Add team hierarchy columns to profiles table
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS manager_id UUID REFERENCES profiles(user_id);
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS supervisor_id UUID REFERENCES profiles(user_id);

-- Create checklist_assignments table
CREATE TABLE IF NOT EXISTS checklist_assignments (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  checklist_id UUID NOT NULL REFERENCES checklists(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(user_id) ON DELETE CASCADE,
  assigned_by UUID NOT NULL REFERENCES profiles(user_id),
  assigned_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  due_date DATE NOT NULL,
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'completed', 'overdue')),
  completed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_checklist_assignments_checklist_id ON checklist_assignments(checklist_id);
CREATE INDEX IF NOT EXISTS idx_checklist_assignments_user_id ON checklist_assignments(user_id);
CREATE INDEX IF NOT EXISTS idx_checklist_assignments_status ON checklist_assignments(status);
CREATE INDEX IF NOT EXISTS idx_checklist_assignments_due_date ON checklist_assignments(due_date);

-- Add RLS policies
ALTER TABLE checklist_assignments ENABLE ROW LEVEL SECURITY;

-- Policy for admins to manage all assignments
CREATE POLICY "Admins can manage all assignments" ON checklist_assignments
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE user_id = auth.uid() 
      AND role = 'admin'
    )
  );

-- Policy for users to view their own assignments
CREATE POLICY "Users can view their own assignments" ON checklist_assignments
  FOR SELECT USING (user_id = auth.uid());

-- Policy for users to update their own assignment status
CREATE POLICY "Users can update their assignment status" ON checklist_assignments
  FOR UPDATE USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Add area_id column to checklists table if it doesn't exist
ALTER TABLE checklists ADD COLUMN IF NOT EXISTS area_id UUID REFERENCES areas(id);

-- Update existing checklists to have null area_id (they can be assigned later)
UPDATE checklists SET area_id = NULL WHERE area_id IS NULL;
