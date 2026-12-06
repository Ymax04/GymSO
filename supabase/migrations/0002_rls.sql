-- GymSO Row Level Security (RLS) & Security-Definer RPCs
-- Strictly enforces multi-tenant isolation and role-based access control.

-- =========================================================
-- 1. RLS Helper Functions (SECURITY DEFINER to avoid recursion)
-- =========================================================

CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid() AND is_active = true;
$$;

CREATE OR REPLACE FUNCTION public.get_my_gym_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT gym_id FROM public.profiles WHERE id = auth.uid() AND is_active = true;
$$;

CREATE OR REPLACE FUNCTION public.get_my_member_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT m.id
  FROM public.members m
  JOIN public.profiles p ON p.id = auth.uid()
  WHERE m.user_id = auth.uid()
    AND m.gym_id = p.gym_id
    AND p.is_active = true
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(public.get_my_role() = 'super_admin', false);
$$;

CREATE OR REPLACE FUNCTION public.is_gym_owner(p_gym_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    public.get_my_role() = 'gym_owner' AND public.get_my_gym_id() = p_gym_id,
    false
  );
$$;

CREATE OR REPLACE FUNCTION public.is_gym_staff(p_gym_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    public.get_my_role() IN ('gym_owner', 'trainer') AND public.get_my_gym_id() = p_gym_id,
    false
  );
$$;

-- =========================================================
-- 2. Integrity Triggers (Prevent Privilege Escalation & Cross-Tenant Writes)
-- =========================================================

CREATE OR REPLACE FUNCTION public.guard_gym_updates()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_super_admin() THEN
    NEW.subscription_plan = OLD.subscription_plan;
    NEW.subscription_status = OLD.subscription_status;
    NEW.is_active = OLD.is_active;
    NEW.owner_id = OLD.owner_id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_gym_updates ON public.gyms;
CREATE TRIGGER trg_guard_gym_updates
  BEFORE UPDATE ON public.gyms
  FOR EACH ROW EXECUTE FUNCTION public.guard_gym_updates();

CREATE OR REPLACE FUNCTION public.guard_profile_updates()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_super_admin() THEN
    -- Prevent any non-super-admin from changing gym_id or escalating to super_admin
    NEW.gym_id = OLD.gym_id;
    IF OLD.id = auth.uid() THEN
      NEW.role = OLD.role;
      NEW.is_active = OLD.is_active;
    ELSIF public.is_gym_owner(OLD.gym_id) THEN
      IF NEW.role NOT IN ('trainer', 'member', 'gym_owner') THEN
        RAISE EXCEPTION 'Unauthorized role change';
      END IF;
    ELSE
      RAISE EXCEPTION 'Unauthorized profile modification';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_profile_updates ON public.profiles;
CREATE TRIGGER trg_guard_profile_updates
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_profile_updates();

-- =========================================================
-- 3. Enable RLS on Every Table
-- =========================================================

ALTER TABLE public.gyms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.membership_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.member_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workout_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workout_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workout_logs ENABLE ROW LEVEL SECURITY;

-- =========================================================
-- 4. RLS Policies
-- =========================================================

-- GYMS
DROP POLICY IF EXISTS gyms_select ON public.gyms;
CREATE POLICY gyms_select ON public.gyms
  FOR SELECT TO authenticated
  USING (public.is_super_admin() OR id = public.get_my_gym_id());

DROP POLICY IF EXISTS gyms_insert ON public.gyms;
CREATE POLICY gyms_insert ON public.gyms
  FOR INSERT TO authenticated
  WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS gyms_update ON public.gyms;
CREATE POLICY gyms_update ON public.gyms
  FOR UPDATE TO authenticated
  USING (public.is_super_admin() OR public.is_gym_owner(id))
  WITH CHECK (public.is_super_admin() OR public.is_gym_owner(id));

DROP POLICY IF EXISTS gyms_delete ON public.gyms;
CREATE POLICY gyms_delete ON public.gyms
  FOR DELETE TO authenticated
  USING (public.is_super_admin());

-- PROFILES
DROP POLICY IF EXISTS profiles_select ON public.profiles;
CREATE POLICY profiles_select ON public.profiles
  FOR SELECT TO authenticated
  USING (
    id = auth.uid()
    OR public.is_super_admin()
    OR (gym_id IS NOT NULL AND public.is_gym_staff(gym_id))
  );

DROP POLICY IF EXISTS profiles_update ON public.profiles;
CREATE POLICY profiles_update ON public.profiles
  FOR UPDATE TO authenticated
  USING (
    id = auth.uid()
    OR public.is_super_admin()
    OR (gym_id IS NOT NULL AND public.is_gym_owner(gym_id))
  )
  WITH CHECK (
    id = auth.uid()
    OR public.is_super_admin()
    OR (gym_id IS NOT NULL AND public.is_gym_owner(gym_id))
  );

-- MEMBERSHIP PLANS
DROP POLICY IF EXISTS membership_plans_select ON public.membership_plans;
CREATE POLICY membership_plans_select ON public.membership_plans
  FOR SELECT TO authenticated
  USING (gym_id = public.get_my_gym_id());

DROP POLICY IF EXISTS membership_plans_insert ON public.membership_plans;
CREATE POLICY membership_plans_insert ON public.membership_plans
  FOR INSERT TO authenticated
  WITH CHECK (public.is_gym_owner(gym_id));

DROP POLICY IF EXISTS membership_plans_update ON public.membership_plans;
CREATE POLICY membership_plans_update ON public.membership_plans
  FOR UPDATE TO authenticated
  USING (public.is_gym_owner(gym_id))
  WITH CHECK (public.is_gym_owner(gym_id));

DROP POLICY IF EXISTS membership_plans_delete ON public.membership_plans;
CREATE POLICY membership_plans_delete ON public.membership_plans
  FOR DELETE TO authenticated
  USING (public.is_gym_owner(gym_id));

-- MEMBERS
DROP POLICY IF EXISTS members_select ON public.members;
CREATE POLICY members_select ON public.members
  FOR SELECT TO authenticated
  USING (
    public.is_gym_staff(gym_id)
    OR (gym_id = public.get_my_gym_id() AND user_id = auth.uid())
  );

DROP POLICY IF EXISTS members_insert ON public.members;
CREATE POLICY members_insert ON public.members
  FOR INSERT TO authenticated
  WITH CHECK (public.is_gym_staff(gym_id));

DROP POLICY IF EXISTS members_update ON public.members;
CREATE POLICY members_update ON public.members
  FOR UPDATE TO authenticated
  USING (public.is_gym_staff(gym_id))
  WITH CHECK (public.is_gym_staff(gym_id));

DROP POLICY IF EXISTS members_delete ON public.members;
CREATE POLICY members_delete ON public.members
  FOR DELETE TO authenticated
  USING (public.is_gym_owner(gym_id));

-- MEMBER INVITATIONS
DROP POLICY IF EXISTS invitations_select ON public.member_invitations;
CREATE POLICY invitations_select ON public.member_invitations
  FOR SELECT TO authenticated
  USING (public.is_gym_staff(gym_id));

DROP POLICY IF EXISTS invitations_insert ON public.member_invitations;
CREATE POLICY invitations_insert ON public.member_invitations
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_gym_owner(gym_id)
    OR (public.is_gym_staff(gym_id) AND role = 'member')
  );

DROP POLICY IF EXISTS invitations_update ON public.member_invitations;
CREATE POLICY invitations_update ON public.member_invitations
  FOR UPDATE TO authenticated
  USING (
    public.is_gym_owner(gym_id)
    OR (public.is_gym_staff(gym_id) AND role = 'member')
  )
  WITH CHECK (
    public.is_gym_owner(gym_id)
    OR (public.is_gym_staff(gym_id) AND role = 'member')
  );

DROP POLICY IF EXISTS invitations_delete ON public.member_invitations;
CREATE POLICY invitations_delete ON public.member_invitations
  FOR DELETE TO authenticated
  USING (public.is_gym_owner(gym_id));

-- ATTENDANCE
DROP POLICY IF EXISTS attendance_select ON public.attendance;
CREATE POLICY attendance_select ON public.attendance
  FOR SELECT TO authenticated
  USING (
    public.is_gym_staff(gym_id)
    OR (gym_id = public.get_my_gym_id() AND member_id = public.get_my_member_id())
  );

DROP POLICY IF EXISTS attendance_insert ON public.attendance;
CREATE POLICY attendance_insert ON public.attendance
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_gym_staff(gym_id)
    AND EXISTS (
      SELECT 1 FROM public.members m
      WHERE m.id = member_id AND m.gym_id = attendance.gym_id
    )
  );

DROP POLICY IF EXISTS attendance_update ON public.attendance;
CREATE POLICY attendance_update ON public.attendance
  FOR UPDATE TO authenticated
  USING (public.is_gym_staff(gym_id))
  WITH CHECK (public.is_gym_staff(gym_id));

DROP POLICY IF EXISTS attendance_delete ON public.attendance;
CREATE POLICY attendance_delete ON public.attendance
  FOR DELETE TO authenticated
  USING (public.is_gym_staff(gym_id));

-- PAYMENTS (gym_owner writes; members can read only their own)
DROP POLICY IF EXISTS payments_select ON public.payments;
CREATE POLICY payments_select ON public.payments
  FOR SELECT TO authenticated
  USING (
    public.is_gym_owner(gym_id)
    OR (gym_id = public.get_my_gym_id() AND member_id = public.get_my_member_id())
  );

DROP POLICY IF EXISTS payments_insert ON public.payments;
CREATE POLICY payments_insert ON public.payments
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_gym_owner(gym_id)
    AND EXISTS (
      SELECT 1 FROM public.members m
      WHERE m.id = member_id AND m.gym_id = payments.gym_id
    )
  );

DROP POLICY IF EXISTS payments_update ON public.payments;
CREATE POLICY payments_update ON public.payments
  FOR UPDATE TO authenticated
  USING (public.is_gym_owner(gym_id))
  WITH CHECK (public.is_gym_owner(gym_id));

DROP POLICY IF EXISTS payments_delete ON public.payments;
CREATE POLICY payments_delete ON public.payments
  FOR DELETE TO authenticated
  USING (public.is_gym_owner(gym_id));

-- WORKOUT PLANS
DROP POLICY IF EXISTS workout_plans_select ON public.workout_plans;
CREATE POLICY workout_plans_select ON public.workout_plans
  FOR SELECT TO authenticated
  USING (
    public.is_gym_staff(gym_id)
    OR (
      gym_id = public.get_my_gym_id()
      AND EXISTS (
        SELECT 1 FROM public.workout_assignments wa
        WHERE wa.workout_plan_id = workout_plans.id
          AND wa.gym_id = workout_plans.gym_id
          AND wa.member_id = public.get_my_member_id()
      )
    )
  );

DROP POLICY IF EXISTS workout_plans_insert ON public.workout_plans;
CREATE POLICY workout_plans_insert ON public.workout_plans
  FOR INSERT TO authenticated
  WITH CHECK (public.is_gym_staff(gym_id));

DROP POLICY IF EXISTS workout_plans_update ON public.workout_plans;
CREATE POLICY workout_plans_update ON public.workout_plans
  FOR UPDATE TO authenticated
  USING (public.is_gym_staff(gym_id))
  WITH CHECK (public.is_gym_staff(gym_id));

DROP POLICY IF EXISTS workout_plans_delete ON public.workout_plans;
CREATE POLICY workout_plans_delete ON public.workout_plans
  FOR DELETE TO authenticated
  USING (public.is_gym_staff(gym_id));

-- WORKOUT ASSIGNMENTS
DROP POLICY IF EXISTS workout_assignments_select ON public.workout_assignments;
CREATE POLICY workout_assignments_select ON public.workout_assignments
  FOR SELECT TO authenticated
  USING (
    public.is_gym_staff(gym_id)
    OR (gym_id = public.get_my_gym_id() AND member_id = public.get_my_member_id())
  );

DROP POLICY IF EXISTS workout_assignments_insert ON public.workout_assignments;
CREATE POLICY workout_assignments_insert ON public.workout_assignments
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_gym_staff(gym_id)
    AND EXISTS (
      SELECT 1 FROM public.members m
      WHERE m.id = member_id AND m.gym_id = workout_assignments.gym_id
    )
    AND EXISTS (
      SELECT 1 FROM public.workout_plans wp
      WHERE wp.id = workout_plan_id AND wp.gym_id = workout_assignments.gym_id
    )
  );

DROP POLICY IF EXISTS workout_assignments_update ON public.workout_assignments;
CREATE POLICY workout_assignments_update ON public.workout_assignments
  FOR UPDATE TO authenticated
  USING (public.is_gym_staff(gym_id))
  WITH CHECK (public.is_gym_staff(gym_id));

DROP POLICY IF EXISTS workout_assignments_delete ON public.workout_assignments;
CREATE POLICY workout_assignments_delete ON public.workout_assignments
  FOR DELETE TO authenticated
  USING (public.is_gym_staff(gym_id));

-- WORKOUT LOGS
DROP POLICY IF EXISTS workout_logs_select ON public.workout_logs;
CREATE POLICY workout_logs_select ON public.workout_logs
  FOR SELECT TO authenticated
  USING (
    public.is_gym_staff(gym_id)
    OR (gym_id = public.get_my_gym_id() AND member_id = public.get_my_member_id())
  );

DROP POLICY IF EXISTS workout_logs_insert ON public.workout_logs;
CREATE POLICY workout_logs_insert ON public.workout_logs
  FOR INSERT TO authenticated
  WITH CHECK (
    (
      public.is_gym_staff(gym_id)
      AND EXISTS (
        SELECT 1 FROM public.workout_assignments wa
        WHERE wa.id = workout_assignment_id
          AND wa.gym_id = workout_logs.gym_id
          AND wa.member_id = workout_logs.member_id
          AND wa.workout_plan_id = workout_logs.workout_plan_id
      )
    )
    OR (
      gym_id = public.get_my_gym_id()
      AND member_id = public.get_my_member_id()
      AND EXISTS (
        SELECT 1 FROM public.workout_assignments wa
        WHERE wa.id = workout_assignment_id
          AND wa.gym_id = workout_logs.gym_id
          AND wa.member_id = public.get_my_member_id()
          AND wa.workout_plan_id = workout_logs.workout_plan_id
      )
    )
  );

DROP POLICY IF EXISTS workout_logs_update ON public.workout_logs;
CREATE POLICY workout_logs_update ON public.workout_logs
  FOR UPDATE TO authenticated
  USING (
    public.is_gym_staff(gym_id)
    OR (gym_id = public.get_my_gym_id() AND member_id = public.get_my_member_id())
  )
  WITH CHECK (
    public.is_gym_staff(gym_id)
    OR (gym_id = public.get_my_gym_id() AND member_id = public.get_my_member_id())
  );

DROP POLICY IF EXISTS workout_logs_delete ON public.workout_logs;
CREATE POLICY workout_logs_delete ON public.workout_logs
  FOR DELETE TO authenticated
  USING (
    public.is_gym_staff(gym_id)
    OR (gym_id = public.get_my_gym_id() AND member_id = public.get_my_member_id())
  );

-- =========================================================
-- 5. Safe Public & Onboarding SECURITY DEFINER RPCs
-- =========================================================

-- Public branding lookup for /g/[slug] without exposing private gym rows
CREATE OR REPLACE FUNCTION public.get_public_gym_branding(p_slug text)
RETURNS TABLE (
  id uuid,
  name text,
  slug text,
  logo_url text,
  primary_color text,
  secondary_color text,
  accent_color text,
  is_active boolean
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT g.id, g.name, g.slug, g.logo_url, g.primary_color, g.secondary_color, g.accent_color, g.is_active
  FROM public.gyms g
  WHERE g.slug = lower(trim(p_slug))
  LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION public.get_public_gym_branding(text) TO anon, authenticated;

-- Public invitation preview (non-sensitive preview for registration page)
CREATE OR REPLACE FUNCTION public.get_invitation_preview(p_token text)
RETURNS TABLE (
  invitation_id uuid,
  gym_id uuid,
  gym_name text,
  gym_slug text,
  logo_url text,
  primary_color text,
  secondary_color text,
  accent_color text,
  email text,
  full_name text,
  role text,
  status text,
  expires_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    i.id,
    g.id,
    g.name,
    g.slug,
    g.logo_url,
    g.primary_color,
    g.secondary_color,
    g.accent_color,
    i.email,
    COALESCE(m.full_name, i.full_name),
    i.role,
    CASE
      WHEN i.status = 'pending' AND i.expires_at < now() THEN 'expired'
      ELSE i.status
    END AS status,
    i.expires_at
  FROM public.member_invitations i
  JOIN public.gyms g ON g.id = i.gym_id
  LEFT JOIN public.members m ON m.id = i.member_id
  WHERE i.token = trim(p_token)
  LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION public.get_invitation_preview(text) TO anon, authenticated;

-- Atomic gym creation for authenticated gym owner onboarding
CREATE OR REPLACE FUNCTION public.create_gym_for_owner(
  p_gym_name text,
  p_gym_slug text,
  p_owner_name text,
  p_phone text DEFAULT NULL
)
RETURNS TABLE (
  gym_id uuid,
  gym_slug text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_user_email text;
  v_existing_profile public.profiles%ROWTYPE;
  v_clean_slug text;
  v_new_gym_id uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT email INTO v_user_email FROM auth.users WHERE id = v_user_id;
  IF v_user_email IS NULL THEN
    RAISE EXCEPTION 'User account not found';
  END IF;

  SELECT * INTO v_existing_profile FROM public.profiles WHERE id = v_user_id;
  IF FOUND AND v_existing_profile.gym_id IS NOT NULL THEN
    RAISE EXCEPTION 'User already belongs to a gym';
  END IF;
  IF FOUND AND v_existing_profile.role <> 'gym_owner' THEN
    RAISE EXCEPTION 'Existing account role cannot create a gym';
  END IF;

  v_clean_slug := lower(regexp_replace(trim(p_gym_slug), '[^a-zA-Z0-9-]+', '-', 'g'));
  v_clean_slug := trim(both '-' from v_clean_slug);

  IF char_length(v_clean_slug) < 2 THEN
    RAISE EXCEPTION 'Gym URL slug must be at least 2 characters';
  END IF;

  INSERT INTO public.gyms (name, slug, email, phone, owner_id)
  VALUES (trim(p_gym_name), v_clean_slug, v_user_email, NULLIF(trim(COALESCE(p_phone, '')), ''), v_user_id)
  RETURNING id INTO v_new_gym_id;

  IF FOUND AND v_existing_profile.id IS NOT NULL THEN
    UPDATE public.profiles
    SET gym_id = v_new_gym_id,
        full_name = COALESCE(NULLIF(trim(p_owner_name), ''), full_name),
        phone = COALESCE(NULLIF(trim(COALESCE(p_phone, '')), ''), phone)
    WHERE id = v_user_id;
  ELSE
    INSERT INTO public.profiles (id, gym_id, role, full_name, email, phone)
    VALUES (
      v_user_id,
      v_new_gym_id,
      'gym_owner',
      COALESCE(NULLIF(trim(p_owner_name), ''), split_part(v_user_email, '@', 1)),
      v_user_email,
      NULLIF(trim(COALESCE(p_phone, '')), '')
    );
  END IF;

  RETURN QUERY SELECT v_new_gym_id, v_clean_slug;
END;
$$;

GRANT EXECUTE ON FUNCTION public.create_gym_for_owner(text, text, text, text) TO authenticated;

-- Atomic invitation acceptance for members & trainers
CREATE OR REPLACE FUNCTION public.accept_invitation(
  p_token text,
  p_full_name text DEFAULT NULL,
  p_phone text DEFAULT NULL
)
RETURNS TABLE (
  gym_id uuid,
  gym_slug text,
  role text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_user_email text;
  v_invite public.member_invitations%ROWTYPE;
  v_gym public.gyms%ROWTYPE;
  v_existing_profile public.profiles%ROWTYPE;
  v_resolved_name text;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT email INTO v_user_email FROM auth.users WHERE id = v_user_id;
  IF v_user_email IS NULL THEN
    RAISE EXCEPTION 'Authenticated user not found';
  END IF;

  SELECT * INTO v_invite
  FROM public.member_invitations
  WHERE token = trim(p_token)
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invitation not found';
  END IF;

  IF v_invite.status <> 'pending' THEN
    RAISE EXCEPTION 'Invitation has already been %', v_invite.status;
  END IF;

  IF v_invite.expires_at < now() THEN
    UPDATE public.member_invitations SET status = 'expired' WHERE id = v_invite.id;
    RAISE EXCEPTION 'Invitation has expired';
  END IF;

  IF lower(trim(v_user_email)) <> lower(trim(v_invite.email)) THEN
    RAISE EXCEPTION 'Please sign in with the invited email address (%)', v_invite.email;
  END IF;

  SELECT * INTO v_gym FROM public.gyms WHERE id = v_invite.gym_id;
  IF NOT FOUND OR NOT v_gym.is_active THEN
    RAISE EXCEPTION 'Gym is inactive or unavailable';
  END IF;

  SELECT * INTO v_existing_profile FROM public.profiles WHERE id = v_user_id;
  IF FOUND AND v_existing_profile.gym_id IS NOT NULL AND v_existing_profile.gym_id <> v_invite.gym_id THEN
    RAISE EXCEPTION 'This account is already registered to a different gym';
  END IF;

  v_resolved_name := COALESCE(
    NULLIF(trim(COALESCE(p_full_name, '')), ''),
    NULLIF(trim(COALESCE(v_invite.full_name, '')), ''),
    split_part(v_user_email, '@', 1)
  );

  IF FOUND THEN
    UPDATE public.profiles
    SET gym_id = v_invite.gym_id,
        role = v_invite.role,
        full_name = v_resolved_name,
        phone = COALESCE(NULLIF(trim(COALESCE(p_phone, '')), ''), phone)
    WHERE id = v_user_id;
  ELSE
    INSERT INTO public.profiles (id, gym_id, role, full_name, email, phone)
    VALUES (
      v_user_id,
      v_invite.gym_id,
      v_invite.role,
      v_resolved_name,
      lower(trim(v_user_email)),
      NULLIF(trim(COALESCE(p_phone, '')), '')
    );
  END IF;

  IF v_invite.role = 'member' THEN
    IF v_invite.member_id IS NOT NULL THEN
      UPDATE public.members
      SET user_id = v_user_id,
          full_name = COALESCE(NULLIF(trim(COALESCE(p_full_name, '')), ''), full_name),
          phone = COALESCE(NULLIF(trim(COALESCE(p_phone, '')), ''), phone)
      WHERE id = v_invite.member_id AND gym_id = v_invite.gym_id;
    ELSE
      INSERT INTO public.members (gym_id, user_id, full_name, email, phone, status)
      VALUES (
        v_invite.gym_id,
        v_user_id,
        v_resolved_name,
        lower(trim(v_user_email)),
        NULLIF(trim(COALESCE(p_phone, '')), ''),
        'active'
      )
      ON CONFLICT (gym_id, email) DO UPDATE
      SET user_id = v_user_id,
          full_name = COALESCE(NULLIF(trim(COALESCE(p_full_name, '')), ''), public.members.full_name),
          phone = COALESCE(NULLIF(trim(COALESCE(p_phone, '')), ''), public.members.phone);
    END IF;
  END IF;

  UPDATE public.member_invitations
  SET status = 'accepted',
      accepted_at = now()
  WHERE id = v_invite.id;

  RETURN QUERY SELECT v_invite.gym_id, v_gym.slug, v_invite.role;
END;
$$;

GRANT EXECUTE ON FUNCTION public.accept_invitation(text, text, text) TO authenticated;

-- Super Admin Gym Overview RPC (returns gyms + aggregate counts without leaking private member logs)
CREATE OR REPLACE FUNCTION public.admin_get_gyms_summary()
RETURNS TABLE (
  id uuid,
  name text,
  slug text,
  email text,
  phone text,
  subscription_plan text,
  subscription_status text,
  is_active boolean,
  created_at timestamptz,
  member_count bigint,
  active_member_count bigint,
  staff_count bigint
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Forbidden: super_admin access required';
  END IF;

  RETURN QUERY
  SELECT
    g.id,
    g.name,
    g.slug,
    g.email,
    g.phone,
    g.subscription_plan,
    g.subscription_status,
    g.is_active,
    g.created_at,
    (SELECT count(*) FROM public.members m WHERE m.gym_id = g.id) AS member_count,
    (SELECT count(*) FROM public.members m WHERE m.gym_id = g.id AND m.status = 'active' AND (m.expiry_date IS NULL OR m.expiry_date >= CURRENT_DATE)) AS active_member_count,
    (SELECT count(*) FROM public.profiles p WHERE p.gym_id = g.id AND p.role IN ('gym_owner', 'trainer')) AS staff_count
  FROM public.gyms g
  ORDER BY g.created_at DESC;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_get_gyms_summary() TO authenticated;
