// Shared TypeScript types for WattWise AI

import type {
  InstitutionType,
  RoomType,
  MeasurementType,
  EnergyUnit,
  DataSourceType,
  OccupancyStatus,
  OccupancySourceType,
} from "./database";

export type DataMode = "reference" | "campus";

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
  // Real-data fields derived strictly from actual meters & occupancy logs (0 / null when missing)
  occupancy: number;
  hasOccupancyData: boolean;
  temperature: number | null;
  humidity: number | null;
  lightsOn: boolean;
  fansOn: boolean;
  acOn: boolean;
  currentPower: number;
  expectedPower: number;
  hasMeterData: boolean;
  latestReadingValue: number | null;
  latestReadingUnit: EnergyUnit | null;
  latestMeasurementType: MeasurementType | null;
  latestReadingAt: string | null;
  riskScore: number;
  status: ClassroomStatus;
  isSimulated: boolean;
}

export interface DatasetSourceSummary {
  id: string;
  isReference: boolean;
  sourceType: DataSourceType;
  sourceName: string;
  sourceReference: string;
  license: string | null;
  measurementUnit: EnergyUnit;
  measurementType: MeasurementType;
  periodStart: string | null;
  periodEnd: string | null;
  rowsImported: number;
  notes: string | null;
  importTimestamp: string;
}

export interface MeterMetadataSummary {
  id: string;
  organizationId: string | null;
  datasetSourceId: string | null;
  classroomId: string | null;
  isReference: boolean;
  originalBuildingId: string | null;
  meterCode: string;
  buildingName: string;
  primarySpaceUse: string | null;
  timezone: string;
  measurementType: MeasurementType;
  unit: EnergyUnit;
  areaSqm: number | null;
  floorsCount: number | null;
  metadata: Record<string, unknown>;
}

export interface EnergyReadingRecord {
  id: string;
  organizationId: string | null;
  datasetSourceId: string | null;
  meterId: string;
  classroomId: string | null;
  originalBuildingId: string | null;
  sourceType: DataSourceType;
  sourceName: string;
  sourceReference: string;
  isHistorical: boolean;
  measurementType: MeasurementType;
  timestamp: string;
  intervalStart: string | null;
  intervalEnd: string | null;
  value: number;
  unit: EnergyUnit;
  importTimestamp: string;
}

export interface OccupancyLogRecord {
  id: string;
  organizationId: string;
  classroomId: string | null;
  buildingName: string | null;
  intervalStart: string;
  intervalEnd: string;
  occupantsCount: number;
  capacitySnapshot: number | null;
  occupancyStatus: OccupancyStatus;
  scheduleLabel: string | null;
  sourceType: OccupancySourceType;
  sourceReference: string | null;
  importTimestamp: string;
}

export interface StatisticalAnomaly {
  id: string;
  meterId: string;
  buildingName: string;
  classroomId: string | null;
  timestamp: string;
  localHour: number;
  localDayLabel: string;
  timezone: string;
  measuredValue: number;
  unit: EnergyUnit;
  measurementType: MeasurementType;
  historicalMedian: number;
  q1: number;
  q3: number;
  iqr: number;
  upperFence: number;
  lowerFence: number;
  sampleCount: number;
  direction: "high" | "low";
  severity: "warning" | "critical";
  explanation: string;
  overlappingOccupancy: OccupancyLogRecord | null;
}

export interface Alert {
  id: string;
  collegeId?: string;
  roomId: string;
  roomName: string;
  message: string;
  shortReason?: string;
  dateLabel?: string;
  timeLabel?: string;
  measuredLabel?: string;
  severity: "info" | "warning" | "critical";
  timestamp: Date;
  isRead?: boolean;
  explanation?: string;
}

export interface Recommendation {
  id: string;
  collegeId?: string;
  roomId?: string;
  message: string;
  type: "optimization" | "alert" | "positive";
  problem: string;
  reason: string;
  detailReason?: string;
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
  refreshInterval: number;
  devMode: boolean;
}
