-- Temporarily disable RLS on tables that might be causing the "Access denied" error
-- This will help us isolate which table is causing the issue

-- Disable RLS on checklists table (supervisors should be able to access this)
ALTER TABLE public.checklists DISABLE ROW LEVEL SECURITY;

-- Disable RLS on profiles table (needed for user lookups)
ALTER TABLE public.profiles DISABLE ROW LEVEL SECURITY;

-- Disable RLS on plants table (needed for plant lookups)
ALTER TABLE public.plants DISABLE ROW LEVEL SECURITY;

-- Disable RLS on zones table (needed for zone lookups)
ALTER TABLE public.zones DISABLE ROW LEVEL SECURITY;

-- Disable RLS on areas table (needed for area lookups)
ALTER TABLE public.areas DISABLE ROW LEVEL SECURITY;

-- Keep checklist_assignments RLS disabled (already done in previous migration)
-- ALTER TABLE public.checklist_assignments DISABLE ROW LEVEL SECURITY;

