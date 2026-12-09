-- Migration: Data Provenance, Reference Dataset Mode, My Campus Meter/Occupancy Schema & Membership RLS
-- Description:
--   1. Adds college_members table + helper functions supporting owner and authorized college members.
--   2. Adds dataset_sources, meter_metadata, energy_readings, and occupancy_logs tables.
--   3. Preserves all existing colleges, profiles, classrooms, alerts, ai_recommendations, reports, and records.
--   4. Enforces strict RLS: reference datasets are read-only to authenticated clients; campus records are strictly isolated per college/organization.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. COLLEGE MEMBERSHIP (MULTI-USER AUTHORIZATION PER INSTITUTION)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.college_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.colleges(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'owner' CHECK (role IN ('owner', 'admin', 'member', 'viewer')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS college_members_org_user_unique
  ON public.college_members(organization_id, user_id);

CREATE INDEX IF NOT EXISTS college_members_user_id_idx
  ON public.college_members(user_id);

-- Backfill existing college owners cleanly
INSERT INTO public.college_members (organization_id, user_id, role)
SELECT c.id, c.owner_id, 'owner'
FROM public.colleges c
ON CONFLICT (organization_id, user_id) DO NOTHING;

-- Backfill any profile already linked to a college
INSERT INTO public.college_members (organization_id, user_id, role)
SELECT p.college_id, p.id, 'member'
FROM public.profiles p
WHERE p.college_id IS NOT NULL
ON CONFLICT (organization_id, user_id) DO NOTHING;

-- Auto-enroll college owner on insert/update
CREATE OR REPLACE FUNCTION public.sync_college_owner_membership()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.college_members (organization_id, user_id, role)
  VALUES (NEW.id, NEW.owner_id, 'owner')
  ON CONFLICT (organization_id, user_id) DO UPDATE SET role = 'owner';
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_college_owner_membership ON public.colleges;
CREATE TRIGGER trg_sync_college_owner_membership
  AFTER INSERT OR UPDATE OF owner_id ON public.colleges
  FOR EACH ROW EXECUTE FUNCTION public.sync_college_owner_membership();

-- RLS membership helpers (avoid recursive policy evaluation)
CREATE OR REPLACE FUNCTION public.is_college_member(p_org_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL AND (
    EXISTS (
      SELECT 1 FROM public.colleges c
      WHERE c.id = p_org_id AND c.owner_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1 FROM public.college_members m
      WHERE m.organization_id = p_org_id AND m.user_id = auth.uid()
    )
  );
$$;

CREATE OR REPLACE FUNCTION public.is_college_writer(p_org_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL AND (
    EXISTS (
      SELECT 1 FROM public.colleges c
      WHERE c.id = p_org_id AND c.owner_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1 FROM public.college_members m
      WHERE m.organization_id = p_org_id
        AND m.user_id = auth.uid()
        AND m.role IN ('owner', 'admin', 'member')
    )
  );
$$;

CREATE OR REPLACE FUNCTION public.is_college_admin(p_org_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL AND (
    EXISTS (
      SELECT 1 FROM public.colleges c
      WHERE c.id = p_org_id AND c.owner_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1 FROM public.college_members m
      WHERE m.organization_id = p_org_id
        AND m.user_id = auth.uid()
        AND m.role IN ('owner', 'admin')
    )
  );
$$;

-- ============================================================================
-- 2. DATASET SOURCES (PROVENANCE CATALOG)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.dataset_sources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID REFERENCES public.colleges(id) ON DELETE CASCADE,
  is_reference BOOLEAN NOT NULL DEFAULT false,
  source_type TEXT NOT NULL CHECK (source_type IN ('reference_dataset', 'manual_entry', 'csv_import', 'xlsx_import')),
  source_name TEXT NOT NULL,
  source_reference TEXT NOT NULL,
  license TEXT,
  measurement_unit TEXT NOT NULL DEFAULT 'kWh' CHECK (measurement_unit IN ('kWh', 'kW')),
  measurement_type TEXT NOT NULL DEFAULT 'hourly_kwh' CHECK (measurement_type IN ('hourly_kwh', 'power_kw', 'cumulative_kwh')),
  period_start TIMESTAMPTZ,
  period_end TIMESTAMPTZ,
  rows_imported INT NOT NULL DEFAULT 0 CHECK (rows_imported >= 0),
  notes TEXT,
  import_timestamp TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  CONSTRAINT dataset_sources_scope_check CHECK (
    (is_reference = true AND organization_id IS NULL AND source_type = 'reference_dataset')
    OR (is_reference = false AND organization_id IS NOT NULL AND source_type <> 'reference_dataset')
  )
);

CREATE INDEX IF NOT EXISTS dataset_sources_org_idx
  ON public.dataset_sources(organization_id, import_timestamp DESC);

CREATE UNIQUE INDEX IF NOT EXISTS dataset_sources_reference_name_unique
  ON public.dataset_sources(lower(source_name))
  WHERE is_reference = true;

-- ============================================================================
-- 3. METER METADATA (SEPARATES REFERENCE BUILDINGS FROM USER CAMPUS METERS)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.meter_metadata (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID REFERENCES public.colleges(id) ON DELETE CASCADE,
  dataset_source_id UUID REFERENCES public.dataset_sources(id) ON DELETE SET NULL,
  classroom_id UUID REFERENCES public.classrooms(id) ON DELETE SET NULL,
  is_reference BOOLEAN NOT NULL DEFAULT false,
  original_building_id TEXT,
  meter_code TEXT NOT NULL,
  building_name TEXT NOT NULL,
  primary_space_use TEXT,
  timezone TEXT NOT NULL DEFAULT 'UTC',
  measurement_type TEXT NOT NULL DEFAULT 'hourly_kwh' CHECK (measurement_type IN ('hourly_kwh', 'power_kw', 'cumulative_kwh')),
  unit TEXT NOT NULL DEFAULT 'kWh' CHECK (unit IN ('kWh', 'kW')),
  area_sqm NUMERIC(12, 2),
  floors_count INT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT meter_metadata_scope_check CHECK (
    (is_reference = true AND organization_id IS NULL AND classroom_id IS NULL AND original_building_id IS NOT NULL)
    OR (is_reference = false AND organization_id IS NOT NULL)
  ),
  CONSTRAINT meter_metadata_unit_type_check CHECK (
    (measurement_type = 'power_kw' AND unit = 'kW')
    OR (measurement_type IN ('hourly_kwh', 'cumulative_kwh') AND unit = 'kWh')
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS meter_metadata_ref_building_unique
  ON public.meter_metadata(dataset_source_id, original_building_id)
  WHERE is_reference = true;

CREATE UNIQUE INDEX IF NOT EXISTS meter_metadata_org_code_unique
  ON public.meter_metadata(organization_id, lower(meter_code))
  WHERE is_reference = false;

CREATE INDEX IF NOT EXISTS meter_metadata_org_idx
  ON public.meter_metadata(organization_id);

DROP TRIGGER IF EXISTS set_meter_metadata_updated_at ON public.meter_metadata;
CREATE TRIGGER set_meter_metadata_updated_at
  BEFORE UPDATE ON public.meter_metadata
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ============================================================================
-- 4. ENERGY READINGS (PROVENANCE-TAGGED MEASUREMENTS)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.energy_readings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID REFERENCES public.colleges(id) ON DELETE CASCADE,
  dataset_source_id UUID REFERENCES public.dataset_sources(id) ON DELETE CASCADE,
  meter_id UUID NOT NULL REFERENCES public.meter_metadata(id) ON DELETE CASCADE,
  classroom_id UUID REFERENCES public.classrooms(id) ON DELETE SET NULL,
  original_building_id TEXT,
  source_type TEXT NOT NULL CHECK (source_type IN ('reference_dataset', 'manual_entry', 'csv_import', 'xlsx_import')),
  source_name TEXT NOT NULL,
  source_reference TEXT NOT NULL,
  is_historical BOOLEAN NOT NULL DEFAULT true,
  measurement_type TEXT NOT NULL CHECK (measurement_type IN ('hourly_kwh', 'power_kw', 'cumulative_kwh')),
  timestamp TIMESTAMPTZ NOT NULL,
  interval_start TIMESTAMPTZ,
  interval_end TIMESTAMPTZ,
  value NUMERIC(14, 4) NOT NULL CHECK (value >= 0),
  unit TEXT NOT NULL CHECK (unit IN ('kWh', 'kW')),
  import_timestamp TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  CONSTRAINT energy_readings_scope_check CHECK (
    (source_type = 'reference_dataset' AND organization_id IS NULL AND classroom_id IS NULL AND is_historical = true)
    OR (source_type <> 'reference_dataset' AND organization_id IS NOT NULL)
  ),
  CONSTRAINT energy_readings_unit_type_check CHECK (
    (measurement_type = 'power_kw' AND unit = 'kW')
    OR (measurement_type IN ('hourly_kwh', 'cumulative_kwh') AND unit = 'kWh')
  ),
  CONSTRAINT energy_readings_interval_check CHECK (
    interval_start IS NULL OR interval_end IS NULL OR interval_end >= interval_start
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS energy_readings_dedup_unique
  ON public.energy_readings(meter_id, measurement_type, timestamp);

CREATE INDEX IF NOT EXISTS energy_readings_meter_ts_idx
  ON public.energy_readings(meter_id, timestamp ASC);

CREATE INDEX IF NOT EXISTS energy_readings_org_ts_idx
  ON public.energy_readings(organization_id, timestamp DESC);

CREATE INDEX IF NOT EXISTS energy_readings_classroom_ts_idx
  ON public.energy_readings(classroom_id, timestamp DESC);

-- ============================================================================
-- 5. OCCUPANCY LOGS (INDEPENDENT FROM ELECTRICITY READINGS)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.occupancy_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.colleges(id) ON DELETE CASCADE,
  classroom_id UUID REFERENCES public.classrooms(id) ON DELETE CASCADE,
  building_name TEXT,
  interval_start TIMESTAMPTZ NOT NULL,
  interval_end TIMESTAMPTZ NOT NULL,
  occupants_count INT NOT NULL CHECK (occupants_count >= 0),
  capacity_snapshot INT CHECK (capacity_snapshot IS NULL OR capacity_snapshot > 0),
  occupancy_status TEXT NOT NULL DEFAULT 'scheduled' CHECK (occupancy_status IN ('occupied', 'vacant', 'scheduled', 'holiday')),
  schedule_label TEXT,
  source_type TEXT NOT NULL DEFAULT 'manual_log' CHECK (source_type IN ('manual_log', 'timetable', 'csv_import')),
  source_reference TEXT,
  import_timestamp TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  CONSTRAINT occupancy_logs_interval_check CHECK (interval_end > interval_start)
);

CREATE INDEX IF NOT EXISTS occupancy_logs_org_room_interval_idx
  ON public.occupancy_logs(organization_id, classroom_id, interval_start, interval_end);

-- ============================================================================
-- 6. ROW LEVEL SECURITY POLICIES
-- ============================================================================

ALTER TABLE public.college_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dataset_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meter_metadata ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.energy_readings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.occupancy_logs ENABLE ROW LEVEL SECURITY;

-- Update colleges/classrooms/alerts/recommendations/reports SELECT policies to support college_members
DROP POLICY IF EXISTS "Users can view own college" ON public.colleges;
CREATE POLICY "Users can view own or member college"
  ON public.colleges FOR SELECT
  USING (public.is_college_member(id));

DROP POLICY IF EXISTS "Users can view own college classrooms" ON public.classrooms;
CREATE POLICY "Users can view own or member college classrooms"
  ON public.classrooms FOR SELECT
  USING (public.is_college_member(college_id));

DROP POLICY IF EXISTS "Users can view own college alerts" ON public.alerts;
CREATE POLICY "Users can view own or member college alerts"
  ON public.alerts FOR SELECT
  USING (public.is_college_member(college_id));

DROP POLICY IF EXISTS "Users can view own college recommendations" ON public.ai_recommendations;
CREATE POLICY "Users can view own or member college recommendations"
  ON public.ai_recommendations FOR SELECT
  USING (public.is_college_member(college_id));

DROP POLICY IF EXISTS "Users can view own college reports" ON public.reports;
CREATE POLICY "Users can view own or member college reports"
  ON public.reports FOR SELECT
  USING (public.is_college_member(college_id));

-- 6.1 COLLEGE_MEMBERS policies
DROP POLICY IF EXISTS "Members can view membership" ON public.college_members;
CREATE POLICY "Members can view membership"
  ON public.college_members FOR SELECT
  USING (user_id = auth.uid() OR public.is_college_admin(organization_id));

DROP POLICY IF EXISTS "Admins can manage membership" ON public.college_members;
CREATE POLICY "Admins can manage membership"
  ON public.college_members FOR ALL
  USING (public.is_college_admin(organization_id))
  WITH CHECK (public.is_college_admin(organization_id));

-- 6.2 DATASET_SOURCES policies (Reference = Read-Only for authenticated users; Campus = Isolated)
DROP POLICY IF EXISTS "Read reference or own campus dataset sources" ON public.dataset_sources;
CREATE POLICY "Read reference or own campus dataset sources"
  ON public.dataset_sources FOR SELECT
  USING (
    (auth.role() = 'authenticated' AND is_reference = true AND organization_id IS NULL)
    OR (is_reference = false AND public.is_college_member(organization_id))
  );

DROP POLICY IF EXISTS "Write own campus dataset sources" ON public.dataset_sources;
CREATE POLICY "Write own campus dataset sources"
  ON public.dataset_sources FOR INSERT
  WITH CHECK (is_reference = false AND public.is_college_writer(organization_id));

DROP POLICY IF EXISTS "Update own campus dataset sources" ON public.dataset_sources;
CREATE POLICY "Update own campus dataset sources"
  ON public.dataset_sources FOR UPDATE
  USING (is_reference = false AND public.is_college_writer(organization_id))
  WITH CHECK (is_reference = false AND public.is_college_writer(organization_id));

DROP POLICY IF EXISTS "Delete own campus dataset sources" ON public.dataset_sources;
CREATE POLICY "Delete own campus dataset sources"
  ON public.dataset_sources FOR DELETE
  USING (is_reference = false AND public.is_college_writer(organization_id));

-- 6.3 METER_METADATA policies
DROP POLICY IF EXISTS "Read reference or own campus meters" ON public.meter_metadata;
CREATE POLICY "Read reference or own campus meters"
  ON public.meter_metadata FOR SELECT
  USING (
    (auth.role() = 'authenticated' AND is_reference = true AND organization_id IS NULL)
    OR (is_reference = false AND public.is_college_member(organization_id))
  );

DROP POLICY IF EXISTS "Insert own campus meters" ON public.meter_metadata;
CREATE POLICY "Insert own campus meters"
  ON public.meter_metadata FOR INSERT
  WITH CHECK (
    is_reference = false
    AND public.is_college_writer(organization_id)
    AND (
      classroom_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.classrooms r
        WHERE r.id = meter_metadata.classroom_id AND r.college_id = meter_metadata.organization_id
      )
    )
  );

DROP POLICY IF EXISTS "Update own campus meters" ON public.meter_metadata;
CREATE POLICY "Update own campus meters"
  ON public.meter_metadata FOR UPDATE
  USING (is_reference = false AND public.is_college_writer(organization_id))
  WITH CHECK (
    is_reference = false
    AND public.is_college_writer(organization_id)
    AND (
      classroom_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.classrooms r
        WHERE r.id = meter_metadata.classroom_id AND r.college_id = meter_metadata.organization_id
      )
    )
  );

DROP POLICY IF EXISTS "Delete own campus meters" ON public.meter_metadata;
CREATE POLICY "Delete own campus meters"
  ON public.meter_metadata FOR DELETE
  USING (is_reference = false AND public.is_college_writer(organization_id));

-- 6.4 ENERGY_READINGS policies
DROP POLICY IF EXISTS "Read reference or own campus energy readings" ON public.energy_readings;
CREATE POLICY "Read reference or own campus energy readings"
  ON public.energy_readings FOR SELECT
  USING (
    (auth.role() = 'authenticated' AND source_type = 'reference_dataset' AND organization_id IS NULL)
    OR (source_type <> 'reference_dataset' AND public.is_college_member(organization_id))
  );

DROP POLICY IF EXISTS "Insert own campus energy readings" ON public.energy_readings;
CREATE POLICY "Insert own campus energy readings"
  ON public.energy_readings FOR INSERT
  WITH CHECK (
    source_type <> 'reference_dataset'
    AND public.is_college_writer(organization_id)
    AND EXISTS (
      SELECT 1 FROM public.meter_metadata m
      WHERE m.id = energy_readings.meter_id
        AND m.is_reference = false
        AND m.organization_id = energy_readings.organization_id
    )
    AND (
      classroom_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.classrooms r
        WHERE r.id = energy_readings.classroom_id AND r.college_id = energy_readings.organization_id
      )
    )
  );

DROP POLICY IF EXISTS "Update own campus energy readings" ON public.energy_readings;
CREATE POLICY "Update own campus energy readings"
  ON public.energy_readings FOR UPDATE
  USING (source_type <> 'reference_dataset' AND public.is_college_writer(organization_id))
  WITH CHECK (
    source_type <> 'reference_dataset'
    AND public.is_college_writer(organization_id)
    AND EXISTS (
      SELECT 1 FROM public.meter_metadata m
      WHERE m.id = energy_readings.meter_id
        AND m.is_reference = false
        AND m.organization_id = energy_readings.organization_id
    )
  );

DROP POLICY IF EXISTS "Delete own campus energy readings" ON public.energy_readings;
CREATE POLICY "Delete own campus energy readings"
  ON public.energy_readings FOR DELETE
  USING (source_type <> 'reference_dataset' AND public.is_college_writer(organization_id));

-- 6.5 OCCUPANCY_LOGS policies
DROP POLICY IF EXISTS "Read own campus occupancy logs" ON public.occupancy_logs;
CREATE POLICY "Read own campus occupancy logs"
  ON public.occupancy_logs FOR SELECT
  USING (public.is_college_member(organization_id));

DROP POLICY IF EXISTS "Insert own campus occupancy logs" ON public.occupancy_logs;
CREATE POLICY "Insert own campus occupancy logs"
  ON public.occupancy_logs FOR INSERT
  WITH CHECK (
    public.is_college_writer(organization_id)
    AND (
      classroom_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.classrooms r
        WHERE r.id = occupancy_logs.classroom_id AND r.college_id = occupancy_logs.organization_id
      )
    )
  );

DROP POLICY IF EXISTS "Update own campus occupancy logs" ON public.occupancy_logs;
CREATE POLICY "Update own campus occupancy logs"
  ON public.occupancy_logs FOR UPDATE
  USING (public.is_college_writer(organization_id))
  WITH CHECK (
    public.is_college_writer(organization_id)
    AND (
      classroom_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.classrooms r
        WHERE r.id = occupancy_logs.classroom_id AND r.college_id = occupancy_logs.organization_id
      )
    )
  );

DROP POLICY IF EXISTS "Delete own campus occupancy logs" ON public.occupancy_logs;
CREATE POLICY "Delete own campus occupancy logs"
  ON public.occupancy_logs FOR DELETE
  USING (public.is_college_writer(organization_id));
