// Supabase Database TypeScript Definitions

export type InstitutionType =
  | "Engineering College"
  | "University"
  | "School"
  | "Other";

export type RoomType =
  | "Lecture Hall"
  | "Laboratory"
  | "Seminar Hall"
  | "Other";

export type MeasurementType = "hourly_kwh" | "power_kw" | "cumulative_kwh";
export type EnergyUnit = "kWh" | "kW";
export type DataSourceType =
  | "reference_dataset"
  | "manual_entry"
  | "csv_import"
  | "xlsx_import";
export type OccupancyStatus = "occupied" | "vacant" | "scheduled" | "holiday";
export type OccupancySourceType = "manual_log" | "timetable" | "csv_import";
export type CollegeMemberRole = "owner" | "admin" | "member" | "viewer";

export interface College {
  id: string;
  owner_id: string;
  institution_name: string;
  institution_type: InstitutionType;
  campus_name: string;
  city: string;
  state: string;
  address: string;
  contact_email: string;
  contact_phone: string | null;
  created_at: string;
  updated_at: string;
}

export type CollegeInsert = Omit<College, "id" | "created_at" | "updated_at"> & {
  id?: string;
  created_at?: string;
  updated_at?: string;
};

export type CollegeUpdate = Partial<Omit<College, "id" | "owner_id" | "created_at">>;

export interface DbCollegeMember {
  id: string;
  organization_id: string;
  user_id: string;
  role: CollegeMemberRole;
  created_at: string;
}

export interface Profile {
  id: string;
  full_name: string | null;
  email: string | null;
  avatar_url: string | null;
  college_id: string | null;
  onboarding_completed: boolean;
  created_at: string;
  updated_at: string;
}

export type ProfileInsert = Omit<
  Profile,
  "created_at" | "updated_at" | "college_id" | "onboarding_completed"
> & {
  college_id?: string | null;
  onboarding_completed?: boolean;
  created_at?: string;
  updated_at?: string;
};

export type ProfileUpdate = Partial<Omit<Profile, "id">>;

export interface DbClassroom {
  id: string;
  college_id: string | null;
  room_code: string;
  building: string;
  floor: number;
  room_type: RoomType;
  capacity: number;
  lights_count: number;
  fans_count: number;
  ac_count: number;
  other_equipment: string | null;
  estimated_power_capacity: number | null;
  status: "normal" | "warning" | "high-usage";
  created_at: string;
  updated_at: string;
}

export interface DbDatasetSource {
  id: string;
  organization_id: string | null;
  is_reference: boolean;
  source_type: DataSourceType;
  source_name: string;
  source_reference: string;
  license: string | null;
  measurement_unit: EnergyUnit;
  measurement_type: MeasurementType;
  period_start: string | null;
  period_end: string | null;
  rows_imported: number;
  notes: string | null;
  import_timestamp: string;
  created_by: string | null;
}

export interface DbMeterMetadata {
  id: string;
  organization_id: string | null;
  dataset_source_id: string | null;
  classroom_id: string | null;
  is_reference: boolean;
  original_building_id: string | null;
  meter_code: string;
  building_name: string;
  primary_space_use: string | null;
  timezone: string;
  measurement_type: MeasurementType;
  unit: EnergyUnit;
  area_sqm: number | null;
  floors_count: number | null;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface DbEnergyReading {
  id: string;
  organization_id: string | null;
  dataset_source_id: string | null;
  meter_id: string;
  classroom_id: string | null;
  original_building_id: string | null;
  source_type: DataSourceType;
  source_name: string;
  source_reference: string;
  is_historical: boolean;
  measurement_type: MeasurementType;
  timestamp: string;
  interval_start: string | null;
  interval_end: string | null;
  value: number;
  unit: EnergyUnit;
  import_timestamp: string;
  created_by: string | null;
}

export interface DbOccupancyLog {
  id: string;
  organization_id: string;
  classroom_id: string | null;
  building_name: string | null;
  interval_start: string;
  interval_end: string;
  occupants_count: number;
  capacity_snapshot: number | null;
  occupancy_status: OccupancyStatus;
  schedule_label: string | null;
  source_type: OccupancySourceType;
  source_reference: string | null;
  import_timestamp: string;
  created_by: string | null;
}

export interface DbAlert {
  id: string;
  college_id: string | null;
  classroom_id: string | null;
  severity: "info" | "warning" | "critical";
  title: string;
  description: string;
  resolved: boolean;
  created_at: string;
}

export interface DbRecommendation {
  id: string;
  college_id: string | null;
  classroom_id: string | null;
  priority: "Low" | "Medium" | "High" | "Critical";
  recommendation: string;
  estimated_savings: string;
  status: "pending" | "applied" | "dismissed";
  created_at: string;
}

export interface DbReport {
  id: string;
  college_id: string | null;
  created_by?: string | null;
  title: string;
  report_type: "Weekly" | "Monthly" | "Carbon" | "Audit";
  generated_at: string;
  download_url: string | null;
  created_at: string;
}

export interface DbSimulatedSensorReading {
  id: string;
  college_id: string;
  classroom_id: string;
  source: "simulated" | "esp32_hardware";
  is_simulated: boolean;
  occupancy: number;
  temperature: number;
  humidity: number;
  current_power_kw: number;
  expected_power_kw: number;
  lights_on: boolean;
  fans_on: boolean;
  ac_on: boolean;
  risk_score: number;
  recorded_at: string;
}

export interface Database {
  public: {
    Tables: {
      colleges: {
        Row: College;
        Insert: CollegeInsert;
        Update: CollegeUpdate;
      };
      college_members: {
        Row: DbCollegeMember;
        Insert: Omit<DbCollegeMember, "id" | "created_at">;
        Update: Partial<Omit<DbCollegeMember, "id">>;
      };
      profiles: {
        Row: Profile;
        Insert: ProfileInsert;
        Update: ProfileUpdate;
      };
      classrooms: {
        Row: DbClassroom;
        Insert: Omit<DbClassroom, "id" | "created_at" | "updated_at"> & {
          id?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Omit<DbClassroom, "id">>;
      };
      dataset_sources: {
        Row: DbDatasetSource;
        Insert: Omit<DbDatasetSource, "id" | "import_timestamp"> & {
          id?: string;
          import_timestamp?: string;
        };
        Update: Partial<Omit<DbDatasetSource, "id">>;
      };
      meter_metadata: {
        Row: DbMeterMetadata;
        Insert: Omit<DbMeterMetadata, "id" | "created_at" | "updated_at"> & {
          id?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Omit<DbMeterMetadata, "id">>;
      };
      energy_readings: {
        Row: DbEnergyReading;
        Insert: Omit<DbEnergyReading, "id" | "import_timestamp"> & {
          id?: string;
          import_timestamp?: string;
        };
        Update: Partial<Omit<DbEnergyReading, "id">>;
      };
      occupancy_logs: {
        Row: DbOccupancyLog;
        Insert: Omit<DbOccupancyLog, "id" | "import_timestamp"> & {
          id?: string;
          import_timestamp?: string;
        };
        Update: Partial<Omit<DbOccupancyLog, "id">>;
      };
      alerts: {
        Row: DbAlert;
        Insert: Omit<DbAlert, "id" | "created_at"> & {
          id?: string;
          created_at?: string;
        };
        Update: Partial<Omit<DbAlert, "id">>;
      };
      ai_recommendations: {
        Row: DbRecommendation;
        Insert: Omit<DbRecommendation, "id" | "created_at"> & {
          id?: string;
          created_at?: string;
        };
        Update: Partial<Omit<DbRecommendation, "id">>;
      };
      reports: {
        Row: DbReport;
        Insert: Omit<DbReport, "id" | "created_at"> & {
          id?: string;
          created_at?: string;
        };
        Update: Partial<Omit<DbReport, "id">>;
      };
      simulated_sensor_readings: {
        Row: DbSimulatedSensorReading;
        Insert: Omit<DbSimulatedSensorReading, "id" | "recorded_at"> & {
          id?: string;
          recorded_at?: string;
        };
        Update: Partial<Omit<DbSimulatedSensorReading, "id">>;
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
  };
}
