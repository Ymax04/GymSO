-- Gym-local statement periods, private PDF metadata, and durable workout completion state.

ALTER TABLE public.gyms
  ADD COLUMN IF NOT EXISTS time_zone text;

UPDATE public.gyms g
SET time_zone = 'UTC'
WHERE btrim(COALESCE(g.time_zone, '')) = ''
   OR NOT EXISTS (
     SELECT 1
     FROM pg_catalog.pg_timezone_names p
     WHERE p.name = btrim(g.time_zone)
   );

UPDATE public.gyms g
SET time_zone = btrim(g.time_zone)
WHERE g.time_zone IS DISTINCT FROM btrim(g.time_zone);

ALTER TABLE public.gyms
  ALTER COLUMN time_zone SET DEFAULT 'UTC',
  ALTER COLUMN time_zone SET NOT NULL;

CREATE TABLE IF NOT EXISTS public.gym_statements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id uuid NOT NULL REFERENCES public.gyms(id) ON DELETE RESTRICT,
  period_start date NOT NULL,
  period_end date NOT NULL,
  report_type text NOT NULL CHECK (report_type IN ('weekly', 'custom')),
  storage_path text NOT NULL UNIQUE,
  generated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  generated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (period_end >= period_start)
);

CREATE INDEX IF NOT EXISTS idx_gym_statements_gym_period
  ON public.gym_statements(gym_id, period_start DESC, period_end DESC);

CREATE UNIQUE INDEX IF NOT EXISTS idx_gym_statements_one_weekly_period
  ON public.gym_statements(gym_id, period_start, period_end)
  WHERE report_type = 'weekly';

ALTER TABLE public.gym_statements ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.gym_statements FROM anon, authenticated;
GRANT SELECT, INSERT ON TABLE public.gym_statements TO authenticated;

DROP POLICY IF EXISTS gym_statements_owner_select ON public.gym_statements;
CREATE POLICY gym_statements_owner_select ON public.gym_statements
  FOR SELECT TO authenticated
  USING (public.is_super_admin() OR public.is_gym_owner(gym_id));

DROP POLICY IF EXISTS gym_statements_owner_insert ON public.gym_statements;
CREATE POLICY gym_statements_owner_insert ON public.gym_statements
  FOR INSERT TO authenticated
  WITH CHECK (public.is_super_admin() OR public.is_gym_owner(gym_id));

CREATE TABLE IF NOT EXISTS public.workout_completions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id uuid NOT NULL REFERENCES public.gyms(id) ON DELETE RESTRICT,
  member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE RESTRICT,
  workout_assignment_id uuid NOT NULL REFERENCES public.workout_assignments(id) ON DELETE RESTRICT,
  completed_date date NOT NULL,
  weekday text NOT NULL CHECK (
    weekday IN ('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday')
  ),
  completed_exercise_indices integer[] NOT NULL DEFAULT '{}'::integer[],
  is_workout_completed boolean NOT NULL DEFAULT false,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workout_assignment_id, completed_date),
  CHECK (array_position(completed_exercise_indices, NULL) IS NULL),
  CHECK (
    (is_workout_completed AND completed_at IS NOT NULL)
    OR (NOT is_workout_completed AND completed_at IS NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_workout_completions_member_date
  ON public.workout_completions(gym_id, member_id, completed_date DESC);

DROP TRIGGER IF EXISTS trg_workout_completions_updated_at ON public.workout_completions;
CREATE TRIGGER trg_workout_completions_updated_at
  BEFORE UPDATE ON public.workout_completions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.workout_completions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS workout_completions_select ON public.workout_completions;
CREATE POLICY workout_completions_select ON public.workout_completions
  FOR SELECT TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_gym_staff(gym_id)
    OR (gym_id = public.get_my_gym_id() AND member_id = public.get_my_member_id())
  );

REVOKE ALL ON TABLE public.workout_completions FROM anon, authenticated;
GRANT SELECT ON TABLE public.workout_completions TO authenticated;

CREATE OR REPLACE FUNCTION public.get_my_gym_crowd_count()
RETURNS integer
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_gym_id uuid;
  v_member_id uuid;
BEGIN
  SELECT p.gym_id, m.id
  INTO v_gym_id, v_member_id
  FROM public.profiles p
  JOIN public.members m ON m.user_id = p.id AND m.gym_id = p.gym_id
  JOIN public.gyms g ON g.id = p.gym_id
  WHERE p.id = auth.uid()
    AND p.role = 'member'
    AND p.is_active
    AND m.status = 'active'
    AND g.is_active
    AND g.subscription_status <> 'suspended';

  IF v_gym_id IS NULL OR v_member_id IS NULL THEN
    RAISE EXCEPTION 'Active member account required';
  END IF;

  RETURN (
    SELECT count(*)::integer
    FROM public.attendance a
    JOIN public.members m ON m.id = a.member_id AND m.gym_id = a.gym_id
    WHERE a.gym_id = v_gym_id
      AND a.member_id <> v_member_id
      AND a.checked_out_at IS NULL
      AND a.checked_in_at > now() - interval '2 hours'
      AND m.status = 'active'
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_my_gym_crowd_count() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_gym_crowd_count() TO authenticated;

CREATE OR REPLACE FUNCTION public.mark_workout_completion(
  p_assignment_id uuid,
  p_completed_date date,
  p_weekday text,
  p_time_zone text,
  p_exercise_index integer DEFAULT NULL,
  p_complete_workout boolean DEFAULT false
)
RETURNS public.workout_completions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_member_id uuid;
  v_gym_id uuid;
  v_plan_id uuid;
  v_schedule jsonb;
  v_exercises jsonb;
  v_exercise_count integer;
  v_newly_completed boolean;
  v_weekdays text[] := ARRAY[
    'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'
  ];
  v_completion public.workout_completions%ROWTYPE;
BEGIN
  SELECT m.id, m.gym_id
  INTO v_member_id, v_gym_id
  FROM public.members m
  JOIN public.profiles p ON p.id = m.user_id AND p.gym_id = m.gym_id
  JOIN public.gyms g ON g.id = m.gym_id
  WHERE p.id = auth.uid()
    AND p.role = 'member'
    AND p.is_active
    AND m.status = 'active'
    AND g.is_active
    AND g.subscription_status <> 'suspended';

  IF v_member_id IS NULL THEN
    RAISE EXCEPTION 'Active member account required';
  END IF;

  IF p_time_zone IS NULL OR NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_timezone_names WHERE name = p_time_zone
  ) THEN
    RAISE EXCEPTION 'Valid member timezone required';
  END IF;

  IF p_completed_date <> (now() AT TIME ZONE p_time_zone)::date THEN
    RAISE EXCEPTION 'Workout completions can only be recorded for the member local date';
  END IF;

  IF p_weekday <> v_weekdays[extract(isodow FROM p_completed_date)::integer] THEN
    RAISE EXCEPTION 'Workout weekday does not match the member local date';
  END IF;

  SELECT wa.workout_plan_id, wp.schedule
  INTO v_plan_id, v_schedule
  FROM public.workout_assignments wa
  JOIN public.workout_plans wp ON wp.id = wa.workout_plan_id AND wp.gym_id = wa.gym_id
  WHERE wa.id = p_assignment_id
    AND wa.gym_id = v_gym_id
    AND wa.member_id = v_member_id
    AND wa.status = 'active'
    AND wa.start_date <= p_completed_date
    AND (wa.end_date IS NULL OR wa.end_date >= p_completed_date);

  IF v_plan_id IS NULL THEN
    RAISE EXCEPTION 'Active workout assignment not found';
  END IF;

  SELECT day->'exercises'
  INTO v_exercises
  FROM jsonb_array_elements(COALESCE(v_schedule, '[]'::jsonb)) AS day
  WHERE day->>'day' = p_weekday
  LIMIT 1;

  IF v_exercises IS NULL OR jsonb_typeof(v_exercises) <> 'array' THEN
    RAISE EXCEPTION 'No workout is assigned for this weekday';
  END IF;

  v_exercise_count := jsonb_array_length(v_exercises);

  IF p_complete_workout THEN
    INSERT INTO public.workout_completions (
      gym_id, member_id, workout_assignment_id, completed_date, weekday,
      completed_exercise_indices, is_workout_completed, completed_at
    )
    VALUES (
      v_gym_id, v_member_id, p_assignment_id, p_completed_date, p_weekday,
      CASE
        WHEN v_exercise_count = 0 THEN '{}'::integer[]
        ELSE ARRAY(SELECT generate_series(0, v_exercise_count - 1))
      END,
      true,
      now()
    )
    ON CONFLICT (workout_assignment_id, completed_date)
    DO UPDATE SET
      completed_exercise_indices = EXCLUDED.completed_exercise_indices,
      is_workout_completed = true,
      completed_at = COALESCE(public.workout_completions.completed_at, now())
    WHERE NOT public.workout_completions.is_workout_completed
    RETURNING * INTO v_completion;
    v_newly_completed := FOUND;
    IF v_newly_completed THEN
      INSERT INTO public.workout_logs (
        gym_id, member_id, workout_assignment_id, workout_plan_id,
        day_label, completed_date, completed_at
      )
      SELECT
        v_gym_id, v_member_id, p_assignment_id, v_plan_id,
        p_weekday, p_completed_date, now()
      WHERE NOT EXISTS (
        SELECT 1
        FROM public.workout_logs wl
        WHERE wl.gym_id = v_gym_id
          AND wl.workout_assignment_id = p_assignment_id
          AND wl.completed_date = p_completed_date
      );
    ELSE
      SELECT * INTO v_completion
      FROM public.workout_completions
      WHERE workout_assignment_id = p_assignment_id
        AND completed_date = p_completed_date;
    END IF;
  ELSE
    IF p_exercise_index IS NULL
      OR p_exercise_index < 0
      OR p_exercise_index >= v_exercise_count THEN
      RAISE EXCEPTION 'Exercise index is outside the assigned weekday workout';
    END IF;

    INSERT INTO public.workout_completions (
      gym_id, member_id, workout_assignment_id, completed_date, weekday,
      completed_exercise_indices
    )
    VALUES (
      v_gym_id, v_member_id, p_assignment_id, p_completed_date, p_weekday,
      ARRAY[p_exercise_index]
    )
    ON CONFLICT (workout_assignment_id, completed_date)
    DO UPDATE SET
      completed_exercise_indices =
        CASE
          WHEN p_exercise_index = ANY(public.workout_completions.completed_exercise_indices)
            THEN public.workout_completions.completed_exercise_indices
          ELSE array_append(public.workout_completions.completed_exercise_indices, p_exercise_index)
        END
    RETURNING * INTO v_completion;
  END IF;

  RETURN v_completion;
END;
$$;

REVOKE ALL ON FUNCTION public.mark_workout_completion(uuid, date, text, text, integer, boolean)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_workout_completion(uuid, date, text, text, integer, boolean)
  TO authenticated;

-- Preserve every tenant business row; deactivation/revocation replaces hard deletion.
DROP POLICY IF EXISTS gyms_delete ON public.gyms;
DROP POLICY IF EXISTS membership_plans_delete ON public.membership_plans;
DROP POLICY IF EXISTS members_delete ON public.members;
DROP POLICY IF EXISTS invitations_delete ON public.member_invitations;
DROP POLICY IF EXISTS attendance_delete ON public.attendance;
DROP POLICY IF EXISTS payments_delete ON public.payments;
DROP POLICY IF EXISTS workout_plans_delete ON public.workout_plans;
DROP POLICY IF EXISTS workout_assignments_delete ON public.workout_assignments;
DROP POLICY IF EXISTS workout_logs_delete ON public.workout_logs;

-- Retain existing workout contents while mapping legacy "Day N" entries to weekdays.
UPDATE public.workout_plans wp
SET schedule = (
  WITH normalized AS (
    SELECT
      jsonb_set(
        entry.item,
        '{day}',
        to_jsonb(
          CASE lower(trim(COALESCE(entry.item->>'day', '')))
            WHEN 'monday' THEN 'Monday'
            WHEN 'tuesday' THEN 'Tuesday'
            WHEN 'wednesday' THEN 'Wednesday'
            WHEN 'thursday' THEN 'Thursday'
            WHEN 'friday' THEN 'Friday'
            WHEN 'saturday' THEN 'Saturday'
            WHEN 'sunday' THEN 'Sunday'
            ELSE (ARRAY[
              'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'
            ])[((entry.ordinality - 1) % 7) + 1]
          END
        )
      ) AS item,
      entry.ordinality AS source_ordinality
    FROM jsonb_array_elements(wp.schedule) WITH ORDINALITY AS entry(item, ordinality)
  )
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'day', weekday.day,
        'focus', COALESCE((
          SELECT normalized.item->>'focus'
          FROM normalized
          WHERE normalized.item->>'day' = weekday.day
          ORDER BY normalized.source_ordinality
          LIMIT 1
        ), 'Rest day'),
        'exercises', COALESCE((
          SELECT jsonb_agg(
            exercise.item
            ORDER BY normalized.source_ordinality, exercise.exercise_ordinality
          )
          FROM normalized
          CROSS JOIN LATERAL jsonb_array_elements(
            CASE
              WHEN jsonb_typeof(normalized.item->'exercises') = 'array'
                THEN normalized.item->'exercises'
              ELSE '[]'::jsonb
            END
          ) WITH ORDINALITY AS exercise(item, exercise_ordinality)
          WHERE normalized.item->>'day' = weekday.day
        ), '[]'::jsonb)
      )
      ORDER BY weekday.ordinality
    ),
    '[]'::jsonb
  )
  FROM unnest(ARRAY[
    'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'
  ]) WITH ORDINALITY AS weekday(day, ordinality)
)
WHERE jsonb_typeof(wp.schedule) = 'array'
  AND jsonb_array_length(wp.schedule) > 0;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'gym-statements',
  'gym-statements',
  false,
  52428800,
  ARRAY['application/pdf']
)
ON CONFLICT (id) DO UPDATE
SET public = false,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS gym_statements_owner_select ON storage.objects;
CREATE POLICY gym_statements_owner_select ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'gym-statements'
    AND (
      public.is_super_admin()
      OR (
        (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
        AND EXISTS (
          SELECT 1
          FROM public.gyms g
          WHERE g.id::text = (storage.foldername(name))[1]
            AND public.is_gym_owner(g.id)
        )
      )
    )
  );

DROP POLICY IF EXISTS gym_statements_owner_insert ON storage.objects;
CREATE POLICY gym_statements_owner_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'gym-statements'
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    AND EXISTS (
      SELECT 1
      FROM public.gyms g
      WHERE g.id::text = (storage.foldername(name))[1]
        AND public.is_gym_owner(g.id)
    )
  );

DROP POLICY IF EXISTS gym_statements_owner_delete_orphan ON storage.objects;
CREATE POLICY gym_statements_owner_delete_orphan ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'gym-statements'
    AND (
      public.is_super_admin()
      OR EXISTS (
        SELECT 1
        FROM public.gyms g
        WHERE g.id::text = (storage.foldername(name))[1]
          AND public.is_gym_owner(g.id)
      )
    )
    AND NOT EXISTS (
      SELECT 1 FROM public.gym_statements s
      WHERE s.gym_id::text = (storage.foldername(name))[1]
        AND s.storage_path = storage.objects.name
    )
  );
