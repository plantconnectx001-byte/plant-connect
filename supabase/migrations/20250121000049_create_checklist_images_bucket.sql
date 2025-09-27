-- Create storage bucket for checklist images
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'checklist-images',
  'checklist-images',
  true,
  52428800, -- 50MB limit
  ARRAY['image/jpeg', 'image/png', 'image/gif', 'image/webp']
);

-- Create policy to allow authenticated users to upload images
CREATE POLICY "Allow authenticated users to upload checklist images" ON storage.objects
FOR INSERT WITH CHECK (
  bucket_id = 'checklist-images' AND
  auth.role() = 'authenticated'
);

-- Create policy to allow authenticated users to view images
CREATE POLICY "Allow authenticated users to view checklist images" ON storage.objects
FOR SELECT USING (
  bucket_id = 'checklist-images' AND
  auth.role() = 'authenticated'
);

-- Create policy to allow users to update their own images
CREATE POLICY "Allow users to update their own checklist images" ON storage.objects
FOR UPDATE USING (
  bucket_id = 'checklist-images' AND
  auth.role() = 'authenticated'
);

-- Create policy to allow users to delete their own images
CREATE POLICY "Allow users to delete their own checklist images" ON storage.objects
FOR DELETE USING (
  bucket_id = 'checklist-images' AND
  auth.role() = 'authenticated'
);
