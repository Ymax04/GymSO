-- GymSO Supabase Storage Setup (Free Tier)
-- Creates public bucket for gym white-label logos with tenant-scoped owner upload policies.

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'gym-logos',
  'gym-logos',
  true,
  2097152, -- 2 MB limit
  ARRAY['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']
)
ON CONFLICT (id) DO UPDATE
SET public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS gym_logos_public_read ON storage.objects;
CREATE POLICY gym_logos_public_read ON storage.objects
  FOR SELECT TO public
  USING (bucket_id = 'gym-logos');

DROP POLICY IF EXISTS gym_logos_owner_insert ON storage.objects;
CREATE POLICY gym_logos_owner_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'gym-logos'
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    AND public.is_gym_owner(((storage.foldername(name))[1])::uuid)
  );

DROP POLICY IF EXISTS gym_logos_owner_update ON storage.objects;
CREATE POLICY gym_logos_owner_update ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'gym-logos'
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    AND public.is_gym_owner(((storage.foldername(name))[1])::uuid)
  )
  WITH CHECK (
    bucket_id = 'gym-logos'
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    AND public.is_gym_owner(((storage.foldername(name))[1])::uuid)
  );

DROP POLICY IF EXISTS gym_logos_owner_delete ON storage.objects;
CREATE POLICY gym_logos_owner_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'gym-logos'
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    AND public.is_gym_owner(((storage.foldername(name))[1])::uuid)
  );
