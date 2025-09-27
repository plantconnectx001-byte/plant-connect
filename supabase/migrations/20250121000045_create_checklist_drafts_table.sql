-- Create checklist_drafts table for storing draft submissions
CREATE TABLE IF NOT EXISTS public.checklist_drafts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  checklist_id UUID NOT NULL REFERENCES public.checklists(id) ON DELETE CASCADE,
  technician_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  responses JSONB NOT NULL DEFAULT '{}',
  current_page INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  
  -- Ensure unique drafts per user-checklist
  UNIQUE(checklist_id, technician_id)
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_checklist_drafts_checklist_id ON public.checklist_drafts(checklist_id);
CREATE INDEX IF NOT EXISTS idx_checklist_drafts_technician_id ON public.checklist_drafts(technician_id);
CREATE INDEX IF NOT EXISTS idx_checklist_drafts_updated_at ON public.checklist_drafts(updated_at);

-- Enable RLS
ALTER TABLE public.checklist_drafts ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
CREATE POLICY "Users can view their own drafts" ON public.checklist_drafts
  FOR SELECT USING (technician_id = auth.uid());

CREATE POLICY "Users can create their own drafts" ON public.checklist_drafts
  FOR INSERT WITH CHECK (technician_id = auth.uid());

CREATE POLICY "Users can update their own drafts" ON public.checklist_drafts
  FOR UPDATE USING (technician_id = auth.uid());

CREATE POLICY "Users can delete their own drafts" ON public.checklist_drafts
  FOR DELETE USING (technician_id = auth.uid());

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_checklist_drafts_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for updated_at
CREATE TRIGGER update_checklist_drafts_updated_at
  BEFORE UPDATE ON public.checklist_drafts
  FOR EACH ROW
  EXECUTE FUNCTION update_checklist_drafts_updated_at();
