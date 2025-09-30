-- Create individual_activities table for better activity management
CREATE TABLE public.individual_activities (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  logbook_entry_id UUID NOT NULL REFERENCES public.logbook_entries(id) ON DELETE CASCADE,
  activity_type TEXT NOT NULL,
  activity_description TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Add indexes for better performance
CREATE INDEX idx_individual_activities_logbook_entry_id ON public.individual_activities(logbook_entry_id);
CREATE INDEX idx_individual_activities_created_at ON public.individual_activities(created_at);
CREATE INDEX idx_individual_activities_activity_type ON public.individual_activities(activity_type);

-- Enable RLS
ALTER TABLE public.individual_activities ENABLE ROW LEVEL SECURITY;

-- Policy for users to view their own activities
CREATE POLICY "Users can view their own activities" ON public.individual_activities
  FOR SELECT USING (
    logbook_entry_id IN (
      SELECT id FROM public.logbook_entries WHERE technician_id = auth.uid()
    )
  );

-- Policy for users to insert their own activities
CREATE POLICY "Users can insert their own activities" ON public.individual_activities
  FOR INSERT WITH CHECK (
    logbook_entry_id IN (
      SELECT id FROM public.logbook_entries WHERE technician_id = auth.uid()
    )
  );

-- Policy for users to update their own activities
CREATE POLICY "Users can update their own activities" ON public.individual_activities
  FOR UPDATE USING (
    logbook_entry_id IN (
      SELECT id FROM public.logbook_entries WHERE technician_id = auth.uid()
    )
  );

-- Policy for users to delete their own activities
CREATE POLICY "Users can delete their own activities" ON public.individual_activities
  FOR DELETE USING (
    logbook_entry_id IN (
      SELECT id FROM public.logbook_entries WHERE technician_id = auth.uid()
    )
  );

-- Policy for supervisors to manage all activities in their zone
CREATE POLICY "Supervisors can manage all activities in their zone" ON public.individual_activities
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.logbook_entries le
      JOIN public.profiles p ON le.technician_id = p.user_id
      WHERE le.id = individual_activities.logbook_entry_id
      AND p.role = 'supervisor'
      AND p.zone_id IN (
        SELECT zone_id FROM public.profiles WHERE user_id = auth.uid()
      )
    )
  );

-- Policy for admins to manage all activities
CREATE POLICY "Admins can manage all activities" ON public.individual_activities
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE user_id = auth.uid() 
      AND role = 'admin'
    )
  );
