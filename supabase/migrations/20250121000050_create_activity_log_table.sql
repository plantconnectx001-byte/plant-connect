-- Create activity_logbook table
CREATE TABLE public.activity_logbook (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  activity_type TEXT NOT NULL,
  activity_description TEXT NOT NULL,
  plant_id UUID REFERENCES public.plants(id) ON DELETE CASCADE,
  zone_id UUID REFERENCES public.zones(id) ON DELETE CASCADE,
  area_id UUID REFERENCES public.areas(id) ON DELETE CASCADE,
  shift TEXT NOT NULL DEFAULT 'All Shifts',
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Add RLS policies
ALTER TABLE public.activity_logbook ENABLE ROW LEVEL SECURITY;

-- Policy for users to view activities in their plant/zone
CREATE POLICY "Users can view activities in their plant and zone" ON public.activity_logbook
  FOR SELECT USING (
    plant_id IN (
      SELECT plant_id FROM public.profiles WHERE user_id = auth.uid()
    ) AND
    zone_id IN (
      SELECT zone_id FROM public.profiles WHERE user_id = auth.uid()
    )
  );

-- Policy for users to insert activities
CREATE POLICY "Users can insert activities" ON public.activity_logbook
  FOR INSERT WITH CHECK (auth.uid() = created_by);

-- Policy for users to update their own activities
CREATE POLICY "Users can update their own activities" ON public.activity_logbook
  FOR UPDATE USING (auth.uid() = created_by);

-- Policy for users to delete their own activities
CREATE POLICY "Users can delete their own activities" ON public.activity_logbook
  FOR DELETE USING (auth.uid() = created_by);

-- Policy for supervisors to manage all activities in their zone
CREATE POLICY "Supervisors can manage all activities in their zone" ON public.activity_logbook
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE user_id = auth.uid() 
      AND role = 'supervisor' 
      AND zone_id = activity_logbook.zone_id
    )
  );

-- Policy for admins to manage all activities
CREATE POLICY "Admins can manage all activities" ON public.activity_logbook
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE user_id = auth.uid() 
      AND role = 'admin'
    )
  );
