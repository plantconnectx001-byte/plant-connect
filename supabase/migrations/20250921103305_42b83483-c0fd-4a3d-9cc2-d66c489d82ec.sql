-- Create user profiles table
CREATE TABLE public.profiles (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('technician', 'supervisor', 'manager', 'admin')),
  plant TEXT NOT NULL,
  zone TEXT,
  avatar_url TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create plants table
CREATE TABLE public.plants (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  location TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create zones table
CREATE TABLE public.zones (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  plant_id UUID NOT NULL REFERENCES public.plants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  code TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create areas table
CREATE TABLE public.areas (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  zone_id UUID NOT NULL REFERENCES public.zones(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  code TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create equipment table
CREATE TABLE public.equipment (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  equipment_no TEXT NOT NULL UNIQUE,
  type TEXT NOT NULL,
  area_id UUID NOT NULL REFERENCES public.areas(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'maintenance')),
  specifications JSONB,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create checklists table
CREATE TABLE public.checklists (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  plant_id UUID NOT NULL REFERENCES public.plants(id) ON DELETE CASCADE,
  zone_id UUID REFERENCES public.zones(id) ON DELETE CASCADE,
  general_questions JSONB NOT NULL DEFAULT '[]',
  equipment_questions JSONB NOT NULL DEFAULT '[]',
  frequency TEXT NOT NULL DEFAULT 'daily' CHECK (frequency IN ('daily', 'weekly', 'monthly')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_by UUID NOT NULL REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create submissions table
CREATE TABLE public.submissions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  checklist_id UUID NOT NULL REFERENCES public.checklists(id) ON DELETE CASCADE,
  technician_id UUID NOT NULL REFERENCES auth.users(id),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'in_review')),
  responses JSONB NOT NULL DEFAULT '{}',
  submitted_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  reviewed_at TIMESTAMP WITH TIME ZONE,
  reviewed_by UUID REFERENCES auth.users(id),
  sync_status TEXT NOT NULL DEFAULT 'synced' CHECK (sync_status IN ('pending_sync', 'synced', 'failed')),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create issues table
CREATE TABLE public.issues (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  submission_id UUID REFERENCES public.submissions(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  equipment_no TEXT,
  area_id UUID REFERENCES public.areas(id),
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'critical')),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved', 'closed')),
  reported_by UUID NOT NULL REFERENCES auth.users(id),
  assigned_to UUID REFERENCES auth.users(id),
  photo_url TEXT,
  resolved_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create logbook entries table
CREATE TABLE public.logbook_entries (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  technician_id UUID NOT NULL REFERENCES auth.users(id),
  date DATE NOT NULL,
  attendance JSONB NOT NULL DEFAULT '{}',
  readings JSONB NOT NULL DEFAULT '{}',
  activities TEXT[],
  handover TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(technician_id, date)
);

-- Create notifications table
CREATE TABLE public.notifications (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  read BOOLEAN NOT NULL DEFAULT false,
  data JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create activity log table
CREATE TABLE public.activity_log (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id),
  action_type TEXT NOT NULL,
  description TEXT NOT NULL,
  details JSONB DEFAULT '{}',
  ip_address INET,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.plants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.zones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.areas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.equipment ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.checklists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.issues ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.logbook_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_log ENABLE ROW LEVEL SECURITY;

-- Create user roles function
CREATE OR REPLACE FUNCTION public.get_user_role(user_uuid UUID)
RETURNS TEXT
LANGUAGE SQL
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE user_id = user_uuid;
$$;

-- Create profiles RLS policies
CREATE POLICY "Users can view all profiles" ON public.profiles
  FOR SELECT USING (true);

CREATE POLICY "Users can update own profile" ON public.profiles
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Admins can insert profiles" ON public.profiles
  FOR INSERT WITH CHECK (public.get_user_role(auth.uid()) = 'admin');

-- Create plants RLS policies
CREATE POLICY "Users can view plants" ON public.plants
  FOR SELECT USING (true);

CREATE POLICY "Admins can manage plants" ON public.plants
  FOR ALL USING (public.get_user_role(auth.uid()) = 'admin');

-- Create zones RLS policies
CREATE POLICY "Users can view zones" ON public.zones
  FOR SELECT USING (true);

CREATE POLICY "Admins can manage zones" ON public.zones
  FOR ALL USING (public.get_user_role(auth.uid()) = 'admin');

-- Create areas RLS policies
CREATE POLICY "Users can view areas" ON public.areas
  FOR SELECT USING (true);

CREATE POLICY "Admins can manage areas" ON public.areas
  FOR ALL USING (public.get_user_role(auth.uid()) = 'admin');

-- Create equipment RLS policies
CREATE POLICY "Users can view equipment" ON public.equipment
  FOR SELECT USING (true);

CREATE POLICY "Admins can manage equipment" ON public.equipment
  FOR ALL USING (public.get_user_role(auth.uid()) = 'admin');

-- Create checklists RLS policies
CREATE POLICY "Users can view checklists" ON public.checklists
  FOR SELECT USING (true);

CREATE POLICY "Supervisors and above can manage checklists" ON public.checklists
  FOR ALL USING (public.get_user_role(auth.uid()) IN ('supervisor', 'manager', 'admin'));

-- Create submissions RLS policies
CREATE POLICY "Technicians can view own submissions" ON public.submissions
  FOR SELECT USING (
    technician_id = auth.uid() OR 
    public.get_user_role(auth.uid()) IN ('supervisor', 'manager', 'admin')
  );

CREATE POLICY "Technicians can create submissions" ON public.submissions
  FOR INSERT WITH CHECK (technician_id = auth.uid());

CREATE POLICY "Technicians can update own submissions" ON public.submissions
  FOR UPDATE USING (technician_id = auth.uid());

CREATE POLICY "Supervisors and above can update submissions" ON public.submissions
  FOR UPDATE USING (public.get_user_role(auth.uid()) IN ('supervisor', 'manager', 'admin'));

-- Create issues RLS policies
CREATE POLICY "Users can view relevant issues" ON public.issues
  FOR SELECT USING (
    reported_by = auth.uid() OR 
    assigned_to = auth.uid() OR
    public.get_user_role(auth.uid()) IN ('supervisor', 'manager', 'admin')
  );

CREATE POLICY "Users can create issues" ON public.issues
  FOR INSERT WITH CHECK (reported_by = auth.uid());

CREATE POLICY "Supervisors and above can manage issues" ON public.issues
  FOR ALL USING (public.get_user_role(auth.uid()) IN ('supervisor', 'manager', 'admin'));

-- Create logbook entries RLS policies
CREATE POLICY "Technicians can view own logbook entries" ON public.logbook_entries
  FOR SELECT USING (
    technician_id = auth.uid() OR 
    public.get_user_role(auth.uid()) IN ('supervisor', 'manager', 'admin')
  );

CREATE POLICY "Technicians can create own logbook entries" ON public.logbook_entries
  FOR INSERT WITH CHECK (technician_id = auth.uid());

CREATE POLICY "Technicians can update own logbook entries" ON public.logbook_entries
  FOR UPDATE USING (technician_id = auth.uid());

-- Create notifications RLS policies
CREATE POLICY "Users can view own notifications" ON public.notifications
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "Users can update own notifications" ON public.notifications
  FOR UPDATE USING (user_id = auth.uid());

CREATE POLICY "System can create notifications" ON public.notifications
  FOR INSERT WITH CHECK (true);

-- Create activity log RLS policies
CREATE POLICY "Admins can view activity log" ON public.activity_log
  FOR SELECT USING (public.get_user_role(auth.uid()) = 'admin');

CREATE POLICY "System can create activity log entries" ON public.activity_log
  FOR INSERT WITH CHECK (true);

-- Create function to handle new user registration
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (user_id, name, email, role, plant)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'name', 'New User'),
    NEW.email,
    COALESCE(NEW.raw_user_meta_data ->> 'role', 'technician'),
    COALESCE(NEW.raw_user_meta_data ->> 'plant', 'Plant A')
  );
  RETURN NEW;
END;
$$;

-- Create trigger for new user registration
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create triggers for updated_at
CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_plants_updated_at BEFORE UPDATE ON public.plants FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_zones_updated_at BEFORE UPDATE ON public.zones FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_areas_updated_at BEFORE UPDATE ON public.areas FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_equipment_updated_at BEFORE UPDATE ON public.equipment FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_checklists_updated_at BEFORE UPDATE ON public.checklists FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_submissions_updated_at BEFORE UPDATE ON public.submissions FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_issues_updated_at BEFORE UPDATE ON public.issues FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_logbook_entries_updated_at BEFORE UPDATE ON public.logbook_entries FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Insert sample data
INSERT INTO public.plants (name, code, location) VALUES
  ('Plant A', 'PA', 'North Industrial Zone'),
  ('Plant B', 'PB', 'South Industrial Zone'),
  ('Plant C', 'PC', 'East Industrial Zone');

INSERT INTO public.zones (plant_id, name, code) VALUES
  ((SELECT id FROM public.plants WHERE code = 'PA'), 'Production Zone 1', 'PZ1'),
  ((SELECT id FROM public.plants WHERE code = 'PA'), 'Production Zone 2', 'PZ2'),
  ((SELECT id FROM public.plants WHERE code = 'PB'), 'Manufacturing Zone', 'MZ1'),
  ((SELECT id FROM public.plants WHERE code = 'PC'), 'Processing Zone', 'PRZ1');

INSERT INTO public.areas (zone_id, name, code) VALUES
  ((SELECT id FROM public.zones WHERE code = 'PZ1'), 'Assembly Line A', 'ALA'),
  ((SELECT id FROM public.zones WHERE code = 'PZ1'), 'Quality Control', 'QC1'),
  ((SELECT id FROM public.zones WHERE code = 'PZ2'), 'Packaging Area', 'PKG1'),
  ((SELECT id FROM public.zones WHERE code = 'MZ1'), 'Welding Station', 'WS1');

INSERT INTO public.equipment (name, equipment_no, type, area_id) VALUES
  ('Conveyor Belt A1', 'CB-001', 'Conveyor', (SELECT id FROM public.areas WHERE code = 'ALA')),
  ('Quality Scanner', 'QS-001', 'Scanner', (SELECT id FROM public.areas WHERE code = 'QC1')),
  ('Packaging Machine', 'PM-001', 'Packaging', (SELECT id FROM public.areas WHERE code = 'PKG1')),
  ('Welding Robot', 'WR-001', 'Robot', (SELECT id FROM public.areas WHERE code = 'WS1'));