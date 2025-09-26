-- Temporarily disable RLS on checklist_assignments to test supervisor access
-- This will allow supervisors to access the table without RLS restrictions

ALTER TABLE public.checklist_assignments DISABLE ROW LEVEL SECURITY;

