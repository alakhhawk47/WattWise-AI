-- Migration: Multi-User College Onboarding, Dynamic Classrooms, Simulated IoT Separation, & Strict RLS
-- Description: Adds colleges table, extends profiles/classrooms/alerts/ai_recommendations/reports with college ownership,
--              removes global room_code uniqueness in favor of per-college uniqueness, preserves legacy rows safely,
--              and enforces strict Row Level Security (RLS) across all user-owned tables.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. COLLEGES TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.colleges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  institution_name TEXT NOT NULL,
  institution_type TEXT NOT NULL DEFAULT 'Engineering College'
    CHECK (institution_type IN ('Engineering College', 'University', 'School', 'Other')),
  campus_name TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  state TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  contact_email TEXT NOT NULL DEFAULT '',
  contact_phone TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- MVP: One college per authenticated user owner (extensible later via a college_members junction table)
CREATE UNIQUE INDEX IF NOT EXISTS colleges_owner_id_unique ON public.colleges(owner_id);

DROP TRIGGER IF EXISTS set_colleges_updated_at ON public.colleges;
CREATE TRIGGER set_colleges_updated_at
  BEFORE UPDATE ON public.colleges
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ============================================================================
-- 2. EXTEND PROFILES TABLE
-- ============================================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS college_id UUID REFERENCES public.colleges(id) ON DELETE SET NULL;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS onboarding_completed BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS profiles_college_id_idx ON public.profiles(college_id);

-- ============================================================================
-- 3. EXTEND CLASSROOMS TABLE (ADAPT EXISTING SCHEMA WITHOUT DUPLICATE COLUMNS)
-- ============================================================================

-- Remove global unique constraint on room_code so different colleges can use the same room numbers (e.g. "Room 101")
ALTER TABLE public.classrooms DROP CONSTRAINT IF EXISTS classrooms_room_code_key;
DROP INDEX IF EXISTS public.classrooms_room_code_key;

ALTER TABLE public.classrooms
  ADD COLUMN IF NOT EXISTS college_id UUID REFERENCES public.colleges(id) ON DELETE CASCADE;

ALTER TABLE public.classrooms
  ADD COLUMN IF NOT EXISTS room_type TEXT NOT NULL DEFAULT 'Lecture Hall';

ALTER TABLE public.classrooms
  DROP CONSTRAINT IF EXISTS classrooms_room_type_check;
ALTER TABLE public.classrooms
  ADD CONSTRAINT classrooms_room_type_check
  CHECK (room_type IN ('Lecture Hall', 'Laboratory', 'Seminar Hall', 'Other'));

ALTER TABLE public.classrooms
  ADD COLUMN IF NOT EXISTS lights_count INT NOT NULL DEFAULT 4;

ALTER TABLE public.classrooms
  DROP CONSTRAINT IF EXISTS classrooms_lights_count_check;
ALTER TABLE public.classrooms
  ADD CONSTRAINT classrooms_lights_count_check CHECK (lights_count >= 0);

ALTER TABLE public.classrooms
  ADD COLUMN IF NOT EXISTS fans_count INT NOT NULL DEFAULT 4;

ALTER TABLE public.classrooms
  DROP CONSTRAINT IF EXISTS classrooms_fans_count_check;
ALTER TABLE public.classrooms
  ADD CONSTRAINT classrooms_fans_count_check CHECK (fans_count >= 0);

ALTER TABLE public.classrooms
  ADD COLUMN IF NOT EXISTS ac_count INT NOT NULL DEFAULT 0;

ALTER TABLE public.classrooms
  DROP CONSTRAINT IF EXISTS classrooms_ac_count_check;
ALTER TABLE public.classrooms
  ADD CONSTRAINT classrooms_ac_count_check CHECK (ac_count >= 0);

ALTER TABLE public.classrooms
  ADD COLUMN IF NOT EXISTS other_equipment TEXT DEFAULT '';

ALTER TABLE public.classrooms
  ADD COLUMN IF NOT EXISTS estimated_power_capacity NUMERIC(8, 2);

ALTER TABLE public.classrooms
  DROP CONSTRAINT IF EXISTS classrooms_estimated_power_capacity_check;
ALTER TABLE public.classrooms
  ADD CONSTRAINT classrooms_estimated_power_capacity_check
  CHECK (estimated_power_capacity IS NULL OR estimated_power_capacity > 0);

-- Unique room_code scoped per college (legacy unowned rows with college_id IS NULL are preserved safely)
CREATE UNIQUE INDEX IF NOT EXISTS classrooms_college_room_code_unique
  ON public.classrooms(college_id, lower(room_code))
  WHERE college_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS classrooms_college_id_idx ON public.classrooms(college_id);

DROP TRIGGER IF EXISTS set_classrooms_updated_at ON public.classrooms;
CREATE TRIGGER set_classrooms_updated_at
  BEFORE UPDATE ON public.classrooms
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ============================================================================
-- 4. EXTEND ALERTS, AI_RECOMMENDATIONS, AND REPORTS TABLES
-- ============================================================================

ALTER TABLE public.alerts
  ADD COLUMN IF NOT EXISTS college_id UUID REFERENCES public.colleges(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS alerts_college_id_idx ON public.alerts(college_id);
CREATE INDEX IF NOT EXISTS alerts_classroom_id_idx ON public.alerts(classroom_id);

ALTER TABLE public.ai_recommendations
  ADD COLUMN IF NOT EXISTS college_id UUID REFERENCES public.colleges(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS ai_recommendations_college_id_idx ON public.ai_recommendations(college_id);
CREATE INDEX IF NOT EXISTS ai_recommendations_classroom_id_idx ON public.ai_recommendations(classroom_id);

ALTER TABLE public.reports
  ADD COLUMN IF NOT EXISTS college_id UUID REFERENCES public.colleges(id) ON DELETE CASCADE;

ALTER TABLE public.reports
  ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS reports_college_id_idx ON public.reports(college_id);

-- ============================================================================
-- 5. SIMULATED SENSOR READINGS TABLE (SEPARATED FROM FUTURE ESP32 HARDWARE)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.simulated_sensor_readings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id UUID NOT NULL REFERENCES public.colleges(id) ON DELETE CASCADE,
  classroom_id UUID NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  source TEXT NOT NULL DEFAULT 'simulated' CHECK (source IN ('simulated', 'esp32_hardware')),
  is_simulated BOOLEAN NOT NULL DEFAULT true,
  occupancy INT NOT NULL DEFAULT 0,
  temperature NUMERIC(5, 2) NOT NULL DEFAULT 24.5,
  humidity NUMERIC(5, 2) NOT NULL DEFAULT 50.0,
  current_power_kw NUMERIC(7, 2) NOT NULL DEFAULT 0,
  expected_power_kw NUMERIC(7, 2) NOT NULL DEFAULT 0,
  lights_on BOOLEAN NOT NULL DEFAULT true,
  fans_on BOOLEAN NOT NULL DEFAULT true,
  ac_on BOOLEAN NOT NULL DEFAULT false,
  risk_score INT NOT NULL DEFAULT 15,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS simulated_sensor_readings_classroom_idx
  ON public.simulated_sensor_readings(college_id, classroom_id, recorded_at DESC);

-- ============================================================================
-- 6. ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================

ALTER TABLE public.colleges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classrooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_recommendations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.simulated_sensor_readings ENABLE ROW LEVEL SECURITY;

-- Drop legacy overly-permissive public/shared policies
DROP POLICY IF EXISTS "Allow public read access to classrooms" ON public.classrooms;
DROP POLICY IF EXISTS "Allow public read access to alerts" ON public.alerts;
DROP POLICY IF EXISTS "Allow public read access to recommendations" ON public.ai_recommendations;
DROP POLICY IF EXISTS "Allow public read access to reports" ON public.reports;
DROP POLICY IF EXISTS "Allow authenticated users to update alerts" ON public.alerts;
DROP POLICY IF EXISTS "Allow authenticated users to update recommendations" ON public.ai_recommendations;

-- 6.1 COLLEGES policies
DROP POLICY IF EXISTS "Users can view own college" ON public.colleges;
CREATE POLICY "Users can view own college"
  ON public.colleges FOR SELECT
  USING (auth.uid() = owner_id);

DROP POLICY IF EXISTS "Users can create own college" ON public.colleges;
CREATE POLICY "Users can create own college"
  ON public.colleges FOR INSERT
  WITH CHECK (auth.uid() = owner_id);

DROP POLICY IF EXISTS "Users can update own college" ON public.colleges;
CREATE POLICY "Users can update own college"
  ON public.colleges FOR UPDATE
  USING (auth.uid() = owner_id)
  WITH CHECK (auth.uid() = owner_id);

DROP POLICY IF EXISTS "Users can delete own college" ON public.colleges;
CREATE POLICY "Users can delete own college"
  ON public.colleges FOR DELETE
  USING (auth.uid() = owner_id);

-- 6.2 PROFILES policies (prevent pointing college_id to another user's college)
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (
    auth.uid() = id
    AND (
      college_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.colleges c
        WHERE c.id = profiles.college_id AND c.owner_id = auth.uid()
      )
    )
  );

-- 6.3 CLASSROOMS policies
DROP POLICY IF EXISTS "Users can view own college classrooms" ON public.classrooms;
CREATE POLICY "Users can view own college classrooms"
  ON public.classrooms FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.colleges c
      WHERE c.id = classrooms.college_id AND c.owner_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Users can create classrooms in own college" ON public.classrooms;
CREATE POLICY "Users can create classrooms in own college"
  ON public.classrooms FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.colleges c
      WHERE c.id = classrooms.college_id AND c.owner_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Users can update own college classrooms" ON public.classrooms;
CREATE POLICY "Users can update own college classrooms"
  ON public.classrooms FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.colleges c
      WHERE c.id = classrooms.college_id AND c.owner_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.colleges c
      WHERE c.id = classrooms.college_id AND c.owner_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Users can delete own college classrooms" ON public.classrooms;
CREATE POLICY "Users can delete own college classrooms"
  ON public.classrooms FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.colleges c
      WHERE c.id = classrooms.college_id AND c.owner_id = auth.uid()
    )
  );

-- 6.4 ALERTS policies
DROP POLICY IF EXISTS "Users can view own college alerts" ON public.alerts;
CREATE POLICY "Users can view own college alerts"
  ON public.alerts FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.colleges c
      WHERE c.id = alerts.college_id AND c.owner_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Users can insert own college alerts" ON public.alerts;
CREATE POLICY "Users can insert own college alerts"
  ON public.alerts FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.colleges c
      WHERE c.id = alerts.college_id AND c.owner_id = auth.uid()
    )
    AND (
      classroom_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.classrooms r
        WHERE r.id = alerts.classroom_id AND r.college_id = alerts.college_id
      )
    )
  );

DROP POLICY IF EXISTS "Users can update own college alerts" ON public.alerts;
CREATE POLICY "Users can update own college alerts"
  ON public.alerts FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.colleges c
      WHERE c.id = alerts.college_id AND c.owner_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.colleges c
      WHERE c.id = alerts.college_id AND c.owner_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Users can delete own college alerts" ON public.alerts;
CREATE POLICY "Users can delete own college alerts"
  ON public.alerts FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.colleges c
      WHERE c.id = alerts.college_id AND c.owner_id = auth.uid()
    )
  );

-- 6.5 AI RECOMMENDATIONS policies
DROP POLICY IF EXISTS "Users can view own college recommendations" ON public.ai_recommendations;
CREATE POLICY "Users can view own college recommendations"
  ON public.ai_recommendations FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.colleges c
      WHERE c.id = ai_recommendations.college_id AND c.owner_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Users can insert own college recommendations" ON public.ai_recommendations;
CREATE POLICY "Users can insert own college recommendations"
  ON public.ai_recommendations FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.colleges c
      WHERE c.id = ai_recommendations.college_id AND c.owner_id = auth.uid()
    )
    AND (
      classroom_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.classrooms r
        WHERE r.id = ai_recommendations.classroom_id AND r.college_id = ai_recommendations.college_id
      )
    )
  );

DROP POLICY IF EXISTS "Users can update own college recommendations" ON public.ai_recommendations;
CREATE POLICY "Users can update own college recommendations"
  ON public.ai_recommendations FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.colleges c
      WHERE c.id = ai_recommendations.college_id AND c.owner_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.colleges c
      WHERE c.id = ai_recommendations.college_id AND c.owner_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Users can delete own college recommendations" ON public.ai_recommendations;
CREATE POLICY "Users can delete own college recommendations"
  ON public.ai_recommendations FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.colleges c
      WHERE c.id = ai_recommendations.college_id AND c.owner_id = auth.uid()
    )
  );

-- 6.6 REPORTS policies
DROP POLICY IF EXISTS "Users can view own college reports" ON public.reports;
CREATE POLICY "Users can view own college reports"
  ON public.reports FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.colleges c
      WHERE c.id = reports.college_id AND c.owner_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Users can insert own college reports" ON public.reports;
CREATE POLICY "Users can insert own college reports"
  ON public.reports FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.colleges c
      WHERE c.id = reports.college_id AND c.owner_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Users can update own college reports" ON public.reports;
CREATE POLICY "Users can update own college reports"
  ON public.reports FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.colleges c
      WHERE c.id = reports.college_id AND c.owner_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.colleges c
      WHERE c.id = reports.college_id AND c.owner_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Users can delete own college reports" ON public.reports;
CREATE POLICY "Users can delete own college reports"
  ON public.reports FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.colleges c
      WHERE c.id = reports.college_id AND c.owner_id = auth.uid()
    )
  );

-- 6.7 SIMULATED SENSOR READINGS policies
DROP POLICY IF EXISTS "Users can view own simulated sensor readings" ON public.simulated_sensor_readings;
CREATE POLICY "Users can view own simulated sensor readings"
  ON public.simulated_sensor_readings FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.colleges c
      WHERE c.id = simulated_sensor_readings.college_id AND c.owner_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Users can insert own simulated sensor readings" ON public.simulated_sensor_readings;
CREATE POLICY "Users can insert own simulated sensor readings"
  ON public.simulated_sensor_readings FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.colleges c
      WHERE c.id = simulated_sensor_readings.college_id AND c.owner_id = auth.uid()
    )
    AND EXISTS (
      SELECT 1 FROM public.classrooms r
      WHERE r.id = simulated_sensor_readings.classroom_id
        AND r.college_id = simulated_sensor_readings.college_id
    )
  );

DROP POLICY IF EXISTS "Users can delete own simulated sensor readings" ON public.simulated_sensor_readings;
CREATE POLICY "Users can delete own simulated sensor readings"
  ON public.simulated_sensor_readings FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.colleges c
      WHERE c.id = simulated_sensor_readings.college_id AND c.owner_id = auth.uid()
    )
  );

-- ============================================================================
-- 7. CONTROLLED LEGACY DATA MIGRATION HELPER (PRESERVES UNOWNED SEED RECORDS)
-- ============================================================================
-- Legacy rows from initial seeding (college_id IS NULL) are intentionally NOT deleted
-- and NOT assigned to arbitrary users. An authorized operator or admin can explicitly
-- associate legacy records to a specific verified college using this controlled helper.

CREATE OR REPLACE FUNCTION public.claim_legacy_campus_data(p_college_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
DECLARE
  v_owner UUID;
  v_rooms INT := 0;
  v_alerts INT := 0;
  v_recs INT := 0;
  v_reports INT := 0;
BEGIN
  SELECT owner_id INTO v_owner
  FROM public.colleges
  WHERE id = p_college_id;

  IF v_owner IS NULL OR v_owner <> auth.uid() THEN
    RAISE EXCEPTION 'Unauthorized: target college not owned by current user';
  END IF;

  UPDATE public.classrooms
  SET college_id = p_college_id
  WHERE college_id IS NULL;
  GET DIAGNOSTICS v_rooms = ROW_COUNT;

  UPDATE public.alerts a
  SET college_id = p_college_id
  WHERE a.college_id IS NULL
    AND (a.classroom_id IS NULL OR EXISTS (
      SELECT 1 FROM public.classrooms r WHERE r.id = a.classroom_id AND r.college_id = p_college_id
    ));
  GET DIAGNOSTICS v_alerts = ROW_COUNT;

  UPDATE public.ai_recommendations rec
  SET college_id = p_college_id
  WHERE rec.college_id IS NULL
    AND (rec.classroom_id IS NULL OR EXISTS (
      SELECT 1 FROM public.classrooms r WHERE r.id = rec.classroom_id AND r.college_id = p_college_id
    ));
  GET DIAGNOSTICS v_recs = ROW_COUNT;

  UPDATE public.reports
  SET college_id = p_college_id
  WHERE college_id IS NULL;
  GET DIAGNOSTICS v_reports = ROW_COUNT;

  RETURN jsonb_build_object(
    'classrooms_migrated', v_rooms,
    'alerts_migrated', v_alerts,
    'recommendations_migrated', v_recs,
    'reports_migrated', v_reports
  );
END;
$$;
