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

export type ProfileInsert = Omit<Profile, "created_at" | "updated_at" | "college_id" | "onboarding_completed"> & {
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
