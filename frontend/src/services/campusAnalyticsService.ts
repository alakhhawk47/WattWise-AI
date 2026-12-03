import type {
  Classroom,
  EnergyDataPoint,
  SummaryCardData,
} from "@/types";
import { telemetrySimulator } from "@/services/telemetrySimulator";

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

export function computeSummaryCards(
  classrooms: Classroom[],
  activeAlertsCount: number
): SummaryCardData[] {
  if (classrooms.length === 0) {
    return [
      {
        title: "Today's Energy",
        value: "0.0 kWh",
        change: "No rooms",
        changeLabel: "add classrooms",
        changeType: "neutral",
        icon: "Zap",
        color: "emerald",
      },
      {
        title: "Carbon Saved",
        value: "0.0 kg",
        change: "0% offset",
        changeLabel: "awaiting data",
        changeType: "neutral",
        icon: "Leaf",
        color: "green",
      },
      {
        title: "Active Alerts",
        value: "0",
        change: "Clear",
        changeLabel: "",
        changeType: "positive",
        icon: "AlertTriangle",
        color: "amber",
      },
      {
        title: "AI Health Score",
        value: "100%",
        change: "Ready",
        changeLabel: "",
        changeType: "positive",
        icon: "Brain",
        color: "violet",
      },
    ];
  }

  const metrics = telemetrySimulator.getSummaryMetrics();

  return [
    {
      title: "Today's Energy",
      value: `${metrics.todayEnergy} kWh`,
      change: `${classrooms.length} room${classrooms.length === 1 ? "" : "s"}`,
      changeLabel: "simulated IoT",
      changeType: "neutral",
      icon: "Zap",
      color: "emerald",
    },
    {
      title: "Carbon Saved",
      value: `${metrics.carbonSaved} kg`,
      change: `CO₂ avoided`,
      changeLabel: "today",
      changeType: "positive",
      icon: "Leaf",
      color: "green",
    },
    {
      title: "Active Alerts",
      value: String(activeAlertsCount),
      change:
        activeAlertsCount === 0
          ? "All Clear"
          : activeAlertsCount > 2
          ? "High Priority"
          : "Moderate",
      changeLabel: "",
      changeType:
        activeAlertsCount === 0
          ? "positive"
          : activeAlertsCount > 2
          ? "negative"
          : "neutral",
      icon: "AlertTriangle",
      color: "amber",
    },
    {
      title: "AI Health Score",
      value: `${metrics.aiHealthScore}%`,
      change: metrics.aiHealthScore >= 90 ? "Optimal" : "Good",
      changeLabel: "",
      changeType: "positive",
      icon: "Brain",
      color: "violet",
    },
  ];
}

export function computeRoomTrendData(classroom: Classroom): EnergyDataPoint[] {
  const nowHour = new Date().getHours();
  const baseExpected = Math.max(0.2, classroom.expectedPower);

  return Array.from({ length: 24 }, (_, i) => {
    const hour = `${String(i).padStart(2, "0")}:00`;
    const isAcademicHour = i >= 8 && i <= 17;
    const factor = isAcademicHour
      ? 0.8 + Math.sin(((i - 8) / 9) * Math.PI) * 0.28
      : 0.18;
    const predicted = round1(Math.max(0.1, baseExpected * factor));
    const actual =
      i === nowHour
        ? round1(classroom.currentPower)
        : round1(Math.max(0.1, predicted * (0.92 + ((i % 3) - 1) * 0.08)));
    return { hour, actual, predicted };
  });
}

export function computeAnalyticsFromClassrooms(classrooms: Classroom[]) {
  if (classrooms.length === 0) {
    return {
      weeklyData: [],
      monthlyData: [],
      riskDistribution: [],
      wasteBreakdown: [],
      carbonSavedTotal: 0,
      avgOccupancy: 0,
      peakPower: 0,
      totalCapacity: 0,
      totalDevices: 0,
    };
  }

  const totalCurrentPower = classrooms.reduce((sum, c) => sum + c.currentPower, 0);
  const totalExpectedPower = classrooms.reduce((sum, c) => sum + c.expectedPower, 0);
  const totalCapacity = classrooms.reduce((sum, c) => sum + c.capacity, 0);
  const totalOccupancy = classrooms.reduce((sum, c) => sum + c.occupancy, 0);
  const totalDevices = classrooms.reduce(
    (sum, c) => sum + c.lightsCount + c.fansCount + c.acCount,
    0
  );

  const avgOccupancy = Math.round(totalOccupancy / classrooms.length);
  const dailyBaseline = Math.max(1, totalCurrentPower * 8.2);
  const dailyTarget = Math.max(1, totalExpectedPower * 7.8);

  const dayMultipliers = [
    { day: "Mon", a: 1.02, t: 0.96 },
    { day: "Tue", a: 1.06, t: 0.98 },
    { day: "Wed", a: 0.98, t: 0.95 },
    { day: "Thu", a: 1.04, t: 0.97 },
    { day: "Fri", a: 0.95, t: 0.92 },
    { day: "Sat", a: 0.52, t: 0.5 },
    { day: "Sun", a: 0.24, t: 0.22 },
  ];

  const weeklyData = dayMultipliers.map((d) => ({
    day: d.day,
    actual: round1(dailyBaseline * d.a),
    target: round1(dailyTarget * d.t),
  }));

  const monthMultipliers = [
    { month: "Jan", m: 0.9 },
    { month: "Feb", m: 0.92 },
    { month: "Mar", m: 1.02 },
    { month: "Apr", m: 1.12 },
    { month: "May", m: 1.18 },
    { month: "Jun", m: 0.95 },
    { month: "Jul", m: 1.05 },
    { month: "Aug", m: 1.1 },
    { month: "Sep", m: 1.08 },
    { month: "Oct", m: 1.0 },
    { month: "Nov", m: 0.94 },
    { month: "Dec", m: 0.88 },
  ];

  const monthlyBaseline = dailyBaseline * 24;
  const monthlyData = monthMultipliers.map((item) => ({
    month: item.month,
    consumption: round1(monthlyBaseline * item.m),
    saved: round1(monthlyBaseline * item.m * 0.14),
  }));

  const normalCount = classrooms.filter((c) => c.status === "normal").length;
  const warningCount = classrooms.filter((c) => c.status === "warning").length;
  const highCount = classrooms.filter((c) => c.status === "high-usage").length;

  const riskDistribution = [
    { name: "Normal (Low)", value: normalCount, fill: "hsl(142, 55%, 42%)" },
    { name: "Warning (Med)", value: warningCount, fill: "hsl(45, 90%, 55%)" },
    { name: "High Risk", value: highCount, fill: "hsl(0, 84%, 60%)" },
  ].filter((d) => d.value > 0);

  const totalLights = classrooms.reduce((s, c) => s + c.lightsCount, 0);
  const totalFans = classrooms.reduce((s, c) => s + c.fansCount, 0);
  const totalAc = classrooms.reduce((s, c) => s + c.acCount, 0);
  const idleRooms = classrooms.filter((c) => c.occupancy < c.capacity * 0.2).length;

  const wasteBreakdown = [
    {
      category: "Lighting Load",
      value: round1(Math.max(1, totalLights * 0.18 + idleRooms * 0.8)),
    },
    {
      category: "HVAC / AC Units",
      value: round1(Math.max(0.5, totalAc * 2.1 + highCount * 1.4)),
    },
    {
      category: "Ceiling Fans",
      value: round1(Math.max(0.8, totalFans * 0.25)),
    },
    {
      category: "Equipment & Standby",
      value: round1(Math.max(0.5, classrooms.length * 0.9)),
    },
  ];

  const metrics = telemetrySimulator.getSummaryMetrics();
  const carbonSavedTotal = round1(Math.max(metrics.carbonSaved, dailyBaseline * 0.14 * 0.82 * 7));
  const peakPower = round1(Math.max(totalCurrentPower * 1.12, totalExpectedPower));

  return {
    weeklyData,
    monthlyData,
    riskDistribution,
    wasteBreakdown,
    carbonSavedTotal,
    avgOccupancy,
    peakPower,
    totalCapacity,
    totalDevices,
  };
}
