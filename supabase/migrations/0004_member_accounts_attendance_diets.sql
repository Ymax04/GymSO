-- Member credentials, live attendance, assigned diet plans, and profile photos.

ALTER TABLE public.members
  ADD COLUMN IF NOT EXISTS username text;

ALTER TABLE public.members
  ADD COLUMN IF NOT EXISTS assigned_trainer_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL;

DROP POLICY IF EXISTS profiles_select ON public.profiles;
CREATE POLICY profiles_select ON public.profiles
  FOR SELECT TO authenticated
  USING (
    id = auth.uid()
    OR public.is_super_admin()
    OR (gym_id IS NOT NULL AND public.is_gym_staff(gym_id))
    OR EXISTS (
      SELECT 1
      FROM public.members m
      WHERE m.assigned_trainer_id = profiles.id
        AND m.user_id = auth.uid()
        AND m.gym_id = profiles.gym_id
    )
  );

CREATE UNIQUE INDEX IF NOT EXISTS idx_members_gym_username
  ON public.members (gym_id, lower(username))
  WHERE username IS NOT NULL;

ALTER TABLE public.attendance
  ADD COLUMN IF NOT EXISTS checked_out_at timestamptz;

UPDATE public.attendance
SET checked_out_at = LEAST(now(), checked_in_at + interval '2 hours')
WHERE checked_out_at IS NULL;

ALTER TABLE public.attendance
  ADD CONSTRAINT attendance_checkout_after_checkin
  CHECK (checked_out_at IS NULL OR checked_out_at >= checked_in_at);

CREATE UNIQUE INDEX IF NOT EXISTS idx_attendance_one_open_visit_per_member
  ON public.attendance (member_id)
  WHERE checked_out_at IS NULL;

CREATE OR REPLACE FUNCTION public.validate_member_trainer_assignment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.membership_plan_id IS NOT NULL AND NOT EXISTS (
    SELECT 1
    FROM public.membership_plans mp
    WHERE mp.id = NEW.membership_plan_id
      AND mp.gym_id = NEW.gym_id
  ) THEN
    RAISE EXCEPTION 'Membership plan must belong to the same gym';
  END IF;

  IF NEW.assigned_trainer_id IS NOT NULL AND NOT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = NEW.assigned_trainer_id
      AND p.gym_id = NEW.gym_id
      AND p.role IN ('gym_owner', 'trainer')
      AND p.is_active
  ) THEN
    RAISE EXCEPTION 'Assigned trainer must be an active owner or trainer in the same gym';
  END IF;

  IF NEW.user_id IS NOT NULL AND NOT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = NEW.user_id
      AND p.gym_id = NEW.gym_id
      AND p.role = 'member'
  ) THEN
    RAISE EXCEPTION 'Member account must have a member profile in the same gym';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validate_member_trainer_assignment ON public.members;
CREATE TRIGGER trg_validate_member_trainer_assignment
  BEFORE INSERT OR UPDATE OF assigned_trainer_id, gym_id ON public.members
  FOR EACH ROW EXECUTE FUNCTION public.validate_member_trainer_assignment();

CREATE TABLE IF NOT EXISTS public.diet_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id uuid NOT NULL REFERENCES public.gyms(id) ON DELETE CASCADE,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 2 AND 100),
  description text,
  chart jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_diet_plans_gym_id
  ON public.diet_plans(gym_id);

DROP TRIGGER IF EXISTS trg_diet_plans_updated_at ON public.diet_plans;
CREATE TRIGGER trg_diet_plans_updated_at
  BEFORE UPDATE ON public.diet_plans
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.diet_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id uuid NOT NULL REFERENCES public.gyms(id) ON DELETE CASCADE,
  member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  diet_plan_id uuid NOT NULL REFERENCES public.diet_plans(id) ON DELETE CASCADE,
  assigned_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  start_date date NOT NULL DEFAULT CURRENT_DATE,
  end_date date,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'archived')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_diet_assignments_member
  ON public.diet_assignments(gym_id, member_id, status);

ALTER TABLE public.diet_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.diet_assignments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS diet_plans_select ON public.diet_plans;
CREATE POLICY diet_plans_select ON public.diet_plans
  FOR SELECT TO authenticated
  USING (
    public.is_gym_staff(gym_id)
    OR (
      gym_id = public.get_my_gym_id()
      AND EXISTS (
        SELECT 1 FROM public.diet_assignments da
        WHERE da.diet_plan_id = diet_plans.id
          AND da.gym_id = diet_plans.gym_id
          AND da.member_id = public.get_my_member_id()
          AND da.status = 'active'
      )
    )
  );

DROP POLICY IF EXISTS diet_plans_insert ON public.diet_plans;
CREATE POLICY diet_plans_insert ON public.diet_plans
  FOR INSERT TO authenticated
  WITH CHECK (public.is_gym_staff(gym_id));

DROP POLICY IF EXISTS diet_plans_update ON public.diet_plans;
CREATE POLICY diet_plans_update ON public.diet_plans
  FOR UPDATE TO authenticated
  USING (public.is_gym_staff(gym_id))
  WITH CHECK (public.is_gym_staff(gym_id));

DROP POLICY IF EXISTS diet_plans_delete ON public.diet_plans;
CREATE POLICY diet_plans_delete ON public.diet_plans
  FOR DELETE TO authenticated
  USING (public.is_gym_staff(gym_id));

DROP POLICY IF EXISTS diet_assignments_select ON public.diet_assignments;
CREATE POLICY diet_assignments_select ON public.diet_assignments
  FOR SELECT TO authenticated
  USING (
    public.is_gym_staff(gym_id)
    OR (gym_id = public.get_my_gym_id() AND member_id = public.get_my_member_id())
  );

DROP POLICY IF EXISTS diet_assignments_insert ON public.diet_assignments;
CREATE POLICY diet_assignments_insert ON public.diet_assignments
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_gym_staff(gym_id)
    AND EXISTS (
      SELECT 1 FROM public.members m
      WHERE m.id = member_id AND m.gym_id = diet_assignments.gym_id
    )
    AND EXISTS (
      SELECT 1 FROM public.diet_plans dp
      WHERE dp.id = diet_plan_id AND dp.gym_id = diet_assignments.gym_id
    )
  );

DROP POLICY IF EXISTS diet_assignments_update ON public.diet_assignments;
CREATE POLICY diet_assignments_update ON public.diet_assignments
  FOR UPDATE TO authenticated
  USING (public.is_gym_staff(gym_id))
  WITH CHECK (
    public.is_gym_staff(gym_id)
    AND EXISTS (
      SELECT 1 FROM public.members m
      WHERE m.id = member_id AND m.gym_id = diet_assignments.gym_id
    )
    AND EXISTS (
      SELECT 1 FROM public.diet_plans dp
      WHERE dp.id = diet_plan_id AND dp.gym_id = diet_assignments.gym_id
    )
  );

DROP POLICY IF EXISTS diet_assignments_delete ON public.diet_assignments;
CREATE POLICY diet_assignments_delete ON public.diet_assignments
  FOR DELETE TO authenticated
  USING (public.is_gym_staff(gym_id));

-- Called with the authenticated staff session after the Auth Admin API creates a user.
CREATE OR REPLACE FUNCTION public.link_member_auth_account(
  p_member_id uuid,
  p_user_id uuid,
  p_username text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_member public.members%ROWTYPE;
  v_email text;
  v_auth_email text;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_gym_staff(public.get_my_gym_id()) THEN
    RAISE EXCEPTION 'Gym staff access required';
  END IF;

  SELECT * INTO v_member
  FROM public.members
  WHERE id = p_member_id
    AND gym_id = public.get_my_gym_id()
    AND user_id IS NULL
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Member not found or already has a portal account';
  END IF;

  IF lower(trim(p_username)) !~ '^[a-z0-9][a-z0-9._-]{2,31}$' THEN
    RAISE EXCEPTION 'Username must be 3-32 characters using letters, numbers, dots, underscores or hyphens';
  END IF;

  v_email := lower(trim(v_member.email));
  SELECT lower(email) INTO v_auth_email
  FROM auth.users
  WHERE id = p_user_id
    AND email_confirmed_at IS NOT NULL;
  IF v_auth_email IS DISTINCT FROM
    'member.' || v_member.gym_id::text || '.' || lower(trim(p_username)) || '@accounts.gymso.app' THEN
    RAISE EXCEPTION 'Member Auth account does not match the gym username';
  END IF;

  INSERT INTO public.profiles (id, gym_id, role, full_name, email, phone)
  VALUES (p_user_id, v_member.gym_id, 'member', v_member.full_name, v_email, v_member.phone);

  UPDATE public.members
  SET user_id = p_user_id, username = lower(trim(p_username))
  WHERE id = v_member.id AND gym_id = v_member.gym_id;
END;
$$;

REVOKE ALL ON FUNCTION public.link_member_auth_account(uuid, uuid, text)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.link_member_auth_account(uuid, uuid, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.accept_member_invitation_as_admin(
  p_token text,
  p_user_id uuid,
  p_full_name text DEFAULT NULL,
  p_phone text DEFAULT NULL
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_invite public.member_invitations%ROWTYPE;
  v_gym public.gyms%ROWTYPE;
  v_member public.members%ROWTYPE;
  v_email text;
  v_name text;
BEGIN
  IF auth.role() <> 'service_role' THEN
    RAISE EXCEPTION 'Service role required';
  END IF;

  SELECT email INTO v_email FROM auth.users WHERE id = p_user_id;
  IF v_email IS NULL THEN
    RAISE EXCEPTION 'New member account not found';
  END IF;

  SELECT * INTO v_invite
  FROM public.member_invitations
  WHERE token = trim(p_token)
  FOR UPDATE;

  IF NOT FOUND OR v_invite.role NOT IN ('member', 'trainer') OR v_invite.status <> 'pending' THEN
    RAISE EXCEPTION 'Pending staff or member invitation not found';
  END IF;
  IF v_invite.expires_at < now() THEN
    UPDATE public.member_invitations SET status = 'expired' WHERE id = v_invite.id;
    RAISE EXCEPTION 'Invitation has expired';
  END IF;
  IF lower(trim(v_email)) <> lower(trim(v_invite.email)) THEN
    RAISE EXCEPTION 'Account email does not match the member invitation';
  END IF;

  SELECT * INTO v_gym FROM public.gyms
  WHERE id = v_invite.gym_id AND is_active;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Gym is inactive or unavailable';
  END IF;

  v_name := COALESCE(
    NULLIF(trim(COALESCE(p_full_name, '')), ''),
    NULLIF(trim(COALESCE(v_invite.full_name, '')), ''),
    split_part(v_email, '@', 1)
  );

  INSERT INTO public.profiles (id, gym_id, role, full_name, email, phone)
  VALUES (
    p_user_id,
    v_invite.gym_id,
    v_invite.role,
    v_name,
    lower(trim(v_email)),
    NULLIF(trim(COALESCE(p_phone, '')), '')
  );

  IF v_invite.role = 'member' THEN
    IF v_invite.member_id IS NOT NULL THEN
      UPDATE public.members
      SET user_id = p_user_id,
          full_name = v_name,
          phone = COALESCE(NULLIF(trim(COALESCE(p_phone, '')), ''), phone)
      WHERE id = v_invite.member_id
        AND gym_id = v_invite.gym_id
        AND user_id IS NULL
      RETURNING * INTO v_member;

      IF NOT FOUND THEN
        RAISE EXCEPTION 'Invitation member is already linked or unavailable';
      END IF;
    ELSE
      INSERT INTO public.members (gym_id, user_id, full_name, email, phone, status)
      VALUES (
        v_invite.gym_id,
        p_user_id,
        v_name,
        lower(trim(v_email)),
        NULLIF(trim(COALESCE(p_phone, '')), ''),
        'active'
      );
    END IF;
  END IF;

  UPDATE public.member_invitations
  SET status = 'accepted', accepted_at = now()
  WHERE id = v_invite.id;

  RETURN v_gym.slug;
END;
$$;

REVOKE ALL ON FUNCTION public.accept_member_invitation_as_admin(text, uuid, text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.accept_member_invitation_as_admin(text, uuid, text, text)
  TO service_role;

CREATE OR REPLACE FUNCTION public.member_check_in(p_gym_slug text)
RETURNS public.attendance
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_member public.members%ROWTYPE;
  v_visit public.attendance%ROWTYPE;
BEGIN
  SELECT m.* INTO v_member
  FROM public.members m
  JOIN public.gyms g ON g.id = m.gym_id
  JOIN public.profiles p ON p.id = m.user_id AND p.gym_id = m.gym_id
  WHERE m.user_id = auth.uid()
    AND lower(g.slug) = lower(trim(p_gym_slug))
    AND m.status = 'active'
    AND p.is_active
    AND g.is_active
    AND g.subscription_status <> 'suspended'
  FOR UPDATE OF m;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Active member account not found for this gym';
  END IF;

  UPDATE public.attendance
  SET checked_out_at = checked_in_at + interval '2 hours'
  WHERE member_id = v_member.id
    AND checked_out_at IS NULL
    AND checked_in_at <= now() - interval '2 hours';

  SELECT * INTO v_visit
  FROM public.attendance
  WHERE member_id = v_member.id AND checked_out_at IS NULL
  LIMIT 1;

  IF FOUND THEN
    RETURN v_visit;
  END IF;

  INSERT INTO public.attendance (gym_id, member_id, recorded_by)
  VALUES (v_member.gym_id, v_member.id, auth.uid())
  RETURNING * INTO v_visit;

  RETURN v_visit;
END;
$$;

CREATE OR REPLACE FUNCTION public.member_check_out(p_gym_slug text)
RETURNS public.attendance
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_member_id uuid;
  v_visit public.attendance%ROWTYPE;
BEGIN
  SELECT m.id INTO v_member_id
  FROM public.members m
  JOIN public.gyms g ON g.id = m.gym_id
  JOIN public.profiles p ON p.id = m.user_id AND p.gym_id = m.gym_id
  WHERE m.user_id = auth.uid()
    AND lower(g.slug) = lower(trim(p_gym_slug))
    AND p.is_active
    AND g.is_active
    AND g.subscription_status <> 'suspended';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Member account not found for this gym';
  END IF;

  UPDATE public.attendance
  SET checked_out_at = now()
  WHERE member_id = v_member_id
    AND checked_out_at IS NULL
  RETURNING * INTO v_visit;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No active gym visit found';
  END IF;

  RETURN v_visit;
END;
$$;

REVOKE ALL ON FUNCTION public.member_check_in(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.member_check_out(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.member_check_in(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.member_check_out(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.auto_check_out_overdue_visits()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_updated integer;
BEGIN
  UPDATE public.attendance
  SET checked_out_at = checked_in_at + interval '2 hours'
  WHERE checked_out_at IS NULL
    AND checked_in_at <= now() - interval '2 hours';
  GET DIAGNOSTICS v_updated = ROW_COUNT;
  RETURN v_updated;
END;
$$;

REVOKE ALL ON FUNCTION public.auto_check_out_overdue_visits() FROM PUBLIC, anon, authenticated;

CREATE EXTENSION IF NOT EXISTS pg_cron;

DO $$
BEGIN
  PERFORM cron.unschedule(jobid)
  FROM cron.job
  WHERE jobname = 'gymso-auto-checkout';

  PERFORM cron.schedule(
    'gymso-auto-checkout',
    '* * * * *',
    'SELECT public.auto_check_out_overdue_visits()'
  );
END;
$$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
    AND NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = 'attendance'
    ) THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.attendance';
  END IF;
EXCEPTION
  WHEN insufficient_privilege THEN
    RAISE NOTICE 'Could not add attendance to supabase_realtime; enable it for live dashboard updates';
END;
$$;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'member-avatars',
  'member-avatars',
  false,
  2097152,
  ARRAY['image/png', 'image/jpeg', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS member_avatars_public_read ON storage.objects;
DROP POLICY IF EXISTS member_avatars_select ON storage.objects;
CREATE POLICY member_avatars_select ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'member-avatars'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id::text = (storage.foldername(name))[1]
          AND p.gym_id = public.get_my_gym_id()
          AND public.is_gym_staff(p.gym_id)
      )
    )
  );

DROP POLICY IF EXISTS member_avatars_owner_insert ON storage.objects;
CREATE POLICY member_avatars_owner_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'member-avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS member_avatars_owner_update ON storage.objects;
CREATE POLICY member_avatars_owner_update ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'member-avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  )
  WITH CHECK (
    bucket_id = 'member-avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS member_avatars_owner_delete ON storage.objects;
CREATE POLICY member_avatars_owner_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'member-avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
