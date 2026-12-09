import type {
  Classroom,
  EnergyDataPoint,
  SummaryCardData,
  EnergyReadingRecord,
} from "@/types";
import type { StatisticalAnalysisResult } from "@/services/statisticalAnalyticsService";

function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

/**
 * Derives transparent summary cards strictly from verified measured readings & statistical analysis.
 * Never fabricates telemetry, savings, or AI health scores.
 */
export function computeSummaryCards(
  classrooms: Classroom[],
  activeAlertsCount: number,
  analysis?: StatisticalAnalysisResult | null
): SummaryCardData[] {
  if (!analysis || analysis.totalReadings === 0) {
    return [
      {
        title: "Measured Energy",
        value: "No data",
        change: `${classrooms.length} room${classrooms.length === 1 ? "" : "s"} configured`,
        changeLabel: "awaiting meter readings",
        changeType: "neutral",
        icon: "Zap",
        color: "emerald",
      },
      {
        title: "Median Baseline",
        value: "No data",
        change: "Min 7 samples/hr",
        changeLabel: "required for IQR",
        changeType: "neutral",
        icon: "BarChart3",
        color: "green",
      },
      {
        title: "Statistical Flags",
        value: String(activeAlertsCount),
        change: activeAlertsCount === 0 ? "None" : "Review",
        changeLabel: "",
        changeType: activeAlertsCount === 0 ? "positive" : "negative",
        icon: "AlertTriangle",
        color: "amber",
      },
      {
        title: "Idle Energy",
        value: "Unavailable",
        change: "Needs occupancy logs",
        changeLabel: "",
        changeType: "neutral",
        icon: "Clock",
        color: "violet",
      },
    ];
  }

  return [
    {
      title: analysis.totalConsumption !== null ? "Measured Energy" : "Mean Reading",
      value:
        analysis.totalConsumption !== null
          ? `${analysis.totalConsumption.toLocaleString()} ${analysis.unit}`
          : `${analysis.averageValue ?? 0} ${analysis.unit}`,
      change: `${analysis.totalReadings.toLocaleString()} readings`,
      changeLabel: analysis.measurementType || "hourly_kwh",
      changeType: "neutral",
      icon: "Zap",
      color: "emerald",
    },
    {
      title: "Median Hourly Load",
      value: `${analysis.medianValue ?? 0} ${analysis.unit}`,
      change: `Peak: ${analysis.peakValue ?? 0} ${analysis.unit}`,
      changeLabel: analysis.timezone,
      changeType: "neutral",
      icon: "BarChart3",
      color: "green",
    },
    {
      title: "IQR Anomaly Flags",
      value: String(analysis.anomalies.length),
      change: analysis.anomalies.length === 0 ? "Within bounds" : "Q3 + 1.5×IQR exceeded",
      changeLabel: "",
      changeType: analysis.anomalies.length === 0 ? "positive" : "negative",
      icon: "AlertTriangle",
      color: "amber",
    },
    {
      title: "Idle Energy (Logged)",
      value: analysis.idleReport.available
        ? `${analysis.idleReport.idleEnergyTotal ?? 0} ${analysis.idleReport.unit || "kWh"}`
        : "Not Available",
      change: analysis.idleReport.available
        ? `${analysis.idleReport.vacantIntervalsCount} vacant hrs`
        : "No occupancy overlap",
      changeLabel: "",
      changeType: "neutral",
      icon: "Clock",
      color: "violet",
    },
  ];
}

export interface RoomAnalyticsSummary {
  totalCapacity: number;
  totalDevices: number;
  peakPower: number;
  averageOccupancy: number | null;
  statusDistribution: Array<{ name: string; value: number; color: string }>;
  hourlyTrend: EnergyDataPoint[];
}

export function computeAnalyticsFromClassrooms(
  classrooms: Classroom[],
  readings: EnergyReadingRecord[] = []
): RoomAnalyticsSummary {
  const totalCapacity = classrooms.reduce((sum, c) => sum + c.capacity, 0);
  const totalDevices = classrooms.reduce(
    (sum, c) => sum + c.lightsCount + c.fansCount + c.acCount,
    0
  );

  const measuredVals = readings.map((r) => r.value).filter((v) => Number.isFinite(v));
  const peakPower = measuredVals.length > 0 ? round2(Math.max(...measuredVals)) : 0;

  const roomsWithOcc = classrooms.filter((c) => c.hasOccupancyData && c.capacity > 0);
  const averageOccupancy =
    roomsWithOcc.length > 0
      ? Math.round(
          roomsWithOcc.reduce((sum, c) => sum + (c.occupancy / c.capacity) * 100, 0) /
            roomsWithOcc.length
        )
      : null;

  const statusDistribution = [
    {
      name: "Normal",
      value: classrooms.filter((c) => c.status === "normal").length,
      color: "#2E6F56",
    },
    {
      name: "Warning / Flagged",
      value: classrooms.filter((c) => c.status === "warning").length,
      color: "#C98A2C",
    },
    {
      name: "Critical Anomaly",
      value: classrooms.filter((c) => c.status === "high-usage").length,
      color: "#B94A48",
    },
  ];

  return {
    totalCapacity,
    totalDevices,
    peakPower,
    averageOccupancy,
    statusDistribution,
    hourlyTrend: [],
  };
}

export function computeRoomTrendData(
  classroom: Classroom,
  roomReadings: EnergyReadingRecord[] = []
): Array<{ hour: string; power: number; expected: number }> {
  const sorted = [...roomReadings]
    .sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp))
    .slice(-24);

  return sorted.map((r) => ({
    hour: new Date(r.timestamp).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    }),
    power: round2(r.value),
    expected: round2(classroom.expectedPower),
  }));
}
