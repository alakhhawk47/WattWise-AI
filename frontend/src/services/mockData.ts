// Legacy mockData module — retained only for backwards-compatible exports if referenced externally.
// Production pages now derive all campus, classroom, analytics, and report data dynamically
// from Supabase via collegeService, classroomService, and campusAnalyticsService.

import type { Classroom } from "@/types";
import {
  computeSummaryCards,
  computeAnalyticsFromClassrooms,
  computeRoomTrendData,
} from "@/services/campusAnalyticsService";
import { telemetrySimulator } from "@/services/telemetrySimulator";

export { computeSummaryCards, computeAnalyticsFromClassrooms, computeRoomTrendData };

export function getSummaryCards(activeAlertsCountOverride = 0) {
  return computeSummaryCards([], activeAlertsCountOverride);
}

export function generateChartData() {
  return telemetrySimulator.getChartTelemetry();
}

export function generateClassrooms(): Classroom[] {
  return [];
}
