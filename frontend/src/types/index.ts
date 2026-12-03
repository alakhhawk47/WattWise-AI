// Shared TypeScript types for WattWise AI

import type { InstitutionType, RoomType } from "./database";

export interface User {
  id: string;
  email: string;
  name: string;
  avatar_url?: string;
}

export interface NavItem {
  title: string;
  href: string;
  icon: string;
}

// Dashboard & Multi-Tenant Campus types

export type ClassroomStatus = "normal" | "warning" | "high-usage";

export interface CollegeFormInput {
  institution_name: string;
  institution_type: InstitutionType;
  campus_name: string;
  city: string;
  state: string;
  address: string;
  contact_email: string;
  contact_phone: string;
}

export interface ClassroomFormInput {
  name: string;
  building: string;
  floor: number;
  roomType: RoomType;
  capacity: number;
  lightsCount: number;
  fansCount: number;
  acCount: number;
  otherEquipment?: string;
  estimatedPowerCapacity?: number | null;
}

export interface Classroom {
  id: string;
  collegeId?: string;
  name: string;
  building: string;
  floor: number;
  roomType: RoomType;
  capacity: number;
  lightsCount: number;
  fansCount: number;
  acCount: number;
  otherEquipment?: string;
  estimatedPowerCapacity?: number | null;
  occupancy: number;
  temperature: number;
  humidity: number;
  lightsOn: boolean;
  fansOn: boolean;
  acOn: boolean;
  currentPower: number;
  expectedPower: number;
  riskScore: number;
  status: ClassroomStatus;
  isSimulated: boolean;
}

export interface Alert {
  id: string;
  collegeId?: string;
  roomId: string;
  roomName: string;
  message: string;
  severity: "info" | "warning" | "critical";
  timestamp: Date;
  isRead?: boolean;
}

export interface Recommendation {
  id: string;
  collegeId?: string;
  roomId?: string;
  message: string;
  type: "optimization" | "alert" | "positive";
  problem: string;
  reason: string;
  suggestedAction: string;
  estimatedSaving: string;
  priority: "Low" | "Medium" | "High" | "Critical";
  expectedImpact: string;
}

export interface SummaryCardData {
  title: string;
  value: string;
  change: string;
  changeLabel: string;
  changeType: "positive" | "negative" | "neutral";
  icon: string;
  color: string;
}

export interface EnergyDataPoint {
  hour: string;
  actual: number;
  predicted: number;
}

export interface PowerDistributionPoint {
  zone: string;
  power: number;
  fill: string;
}

export interface ConsumptionBreakdownPoint {
  name: string;
  value: number;
  fill: string;
}

export interface ChartData {
  dailyEnergy: EnergyDataPoint[];
  powerDistribution: PowerDistributionPoint[];
  consumptionBreakdown: ConsumptionBreakdownPoint[];
}

export interface ReportItem {
  id: string;
  collegeId?: string;
  title: string;
  description: string;
  generatedDate: string;
  category: "Weekly" | "Monthly" | "Carbon" | "Audit";
  fileSize: string;
  downloadUrl?: string | null;
}

export interface AppSettings {
  notificationsEnabled: boolean;
  autoRefreshEnabled: boolean;
  refreshInterval: number; // in seconds
  devMode: boolean;
}
