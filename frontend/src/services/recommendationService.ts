import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import type { Recommendation, Classroom } from "@/types";
import type { StatisticalAnalysisResult } from "@/services/statisticalAnalyticsService";

/**
 * Generates explainable rule-based efficiency notes strictly from measured Median + IQR analysis
 * and logged occupancy overlaps. Never claims a trained ML model or invents numbers.
 */
export function buildStatisticalInsights(
  analysis: StatisticalAnalysisResult | null,
  collegeId?: string | null
): Recommendation[] {
  if (!analysis || analysis.totalReadings === 0) return [];

  const recs: Recommendation[] = [];

  if (analysis.anomalies.length > 0) {
    const top = analysis.anomalies[0];
    const excess = Math.max(0, Math.round((top.measuredValue - top.historicalMedian) * 100) / 100);
    recs.push({
      id: `stat-rec-peak-${top.id}`,
      collegeId: collegeId ?? undefined,
      roomId: top.classroomId || undefined,
      message: `Inspect high-deviation interval in ${analysis.buildingName} (${top.localDayLabel})`,
      type: "alert",
      problem: `${analysis.buildingName} recorded ${top.measuredValue} ${top.unit} during hour ${String(top.localHour).padStart(2, "0")}:00 (${top.timezone}).`,
      reason: top.explanation,
      suggestedAction: `Audit HVAC and equipment schedules around ${String(top.localHour).padStart(2, "0")}:00 local time (${analysis.timezone}).`,
      estimatedSaving:
        analysis.unit === "kWh" ? `${excess} kWh for flagged interval` : `${excess} kW above median`,
      priority: top.severity === "critical" ? "Critical" : "High",
      expectedImpact: `${analysis.anomalies.length} statistically anomalous interval(s) identified via Median + 1.5×IQR.`,
    });
  } else if (analysis.baselineByHour.some((b) => b.hasSufficientSamples)) {
    recs.push({
      id: `stat-rec-clean-${analysis.meterId}`,
      collegeId: collegeId ?? undefined,
      message: `${analysis.buildingName} has zero Median+IQR anomalies across ${analysis.totalReadings} readings.`,
      type: "positive",
      problem: `No readings exceeded Q3 + 1.5×IQR in ${analysis.buildingName}.`,
      reason: analysis.methodologyNote,
      suggestedAction: "Continue logging periodic intervals and occupancy schedules.",
      estimatedSaving: "Baseline stable",
      priority: "Low",
      expectedImpact: "Verified consistent consumption across sampled local hours.",
    });
  }

  if (analysis.idleReport.available && (analysis.idleReport.idleEnergyTotal ?? 0) > 0) {
    recs.push({
      id: `stat-rec-idle-${analysis.meterId}`,
      collegeId: collegeId ?? undefined,
      message: `${analysis.idleReport.idleEnergyTotal} ${analysis.idleReport.unit} consumed during ${analysis.idleReport.vacantIntervalsCount} logged vacant intervals.`,
      type: "optimization",
      problem: `Energy draw detected during periods confirmed vacant by occupancy logs.`,
      reason: analysis.idleReport.reason,
      suggestedAction: "Review base-load equipment shutdowns outside scheduled sessions.",
      estimatedSaving: `Up to ${analysis.idleReport.idleEnergyTotal} ${analysis.idleReport.unit} verified idle draw`,
      priority: "High",
      expectedImpact: "Derived directly from overlapping occupancy logs and interval kWh readings.",
    });
  }

  return recs;
}

export const recommendationService = {
  async getRecommendations(
    collegeId?: string | null,
    classrooms: Classroom[] = [],
    analysis: StatisticalAnalysisResult | null = null
  ): Promise<Recommendation[]> {
    const statistical = buildStatisticalInsights(analysis, collegeId);
    if (!isSupabaseConfigured || !collegeId) {
      return statistical;
    }

    const validRoomIds = new Set(classrooms.map((c) => c.id));

    try {
      const { data, error } = await supabase
        .from("ai_recommendations")
        .select("*, classrooms(room_code)")
        .eq("college_id", collegeId)
        .order("created_at", { ascending: false })
        .limit(15);

      const dbRecs: Recommendation[] =
        !error && data
          ? data
              .filter((row: any) => !row.classroom_id || validRoomIds.has(row.classroom_id))
              .map((row: any) => {
                const room = classrooms.find((c) => c.id === row.classroom_id);
                const roomName = row.classrooms?.room_code || room?.name || "Campus";
                return {
                  id: row.id,
                  collegeId,
                  roomId: row.classroom_id ?? undefined,
                  message: `${roomName}: ${row.recommendation}`,
                  type: row.status === "applied" ? "positive" : "optimization",
                  problem: `Recorded campus recommendation for ${roomName}`,
                  reason: "Saved institutional energy insight.",
                  suggestedAction: row.recommendation,
                  estimatedSaving: row.estimated_savings || "Tracked",
                  priority: (row.priority as "Low" | "Medium" | "High" | "Critical") || "Medium",
                  expectedImpact: `Applies to ${roomName}.`,
                };
              })
          : [];

      return [...statistical, ...dbRecs];
    } catch (err) {
      console.warn("⚠️ Recommendations fetch notice:", err);
      return statistical;
    }
  },
};
