import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { formatLocalDateAndTime, getDisplayBuildingName } from "@/utils/demoBuildingNames";
import type { Recommendation, Classroom } from "@/types";
import type { StatisticalAnalysisResult } from "@/services/statisticalAnalyticsService";

/**
 * Generates explainable rule-based efficiency notes strictly from measured analysis
 * and logged occupancy overlaps. Never claims a trained ML model or invents numbers.
 */
export function buildStatisticalInsights(
  analysis: StatisticalAnalysisResult | null,
  collegeId?: string | null
): Recommendation[] {
  if (!analysis || analysis.totalReadings === 0) return [];

  const recs: Recommendation[] = [];
  const displayName = getDisplayBuildingName(analysis.buildingName);

  if (analysis.anomalies.length > 0) {
    const top = analysis.anomalies[0];
    const { date, time } = formatLocalDateAndTime(top.timestamp, top.timezone);
    const excess = Math.max(0, Math.round((top.measuredValue - top.historicalMedian) * 100) / 100);
    const pctAbove =
      top.historicalMedian > 0
        ? Math.round(((top.measuredValue - top.historicalMedian) / top.historicalMedian) * 100)
        : null;

    recs.push({
      id: `stat-rec-peak-${top.id}`,
      collegeId: collegeId ?? undefined,
      roomId: top.classroomId || undefined,
      message: `Inspect high usage in ${displayName} (${date} · ${time})`,
      type: "alert",
      problem: `${displayName} recorded ${top.measuredValue} ${top.unit} at ${time} on ${date}.`,
      reason:
        pctAbove !== null && pctAbove > 0
          ? `Usage was ${pctAbove}% higher than typical consumption for ${time} (${top.historicalMedian} ${top.unit} typical).`
          : `Consumption at ${time} on ${date} exceeded expected hourly levels.`,
      detailReason: top.explanation,
      suggestedAction: `Check HVAC and equipment schedules around ${time}.`,
      estimatedSaving:
        analysis.unit === "kWh"
          ? `${excess} kWh above typical level`
          : `${excess} kW above typical level`,
      priority: top.severity === "critical" ? "Critical" : "High",
      expectedImpact: `${analysis.anomalies.length} unusual consumption event(s) identified.`,
    });
  } else if (analysis.baselineByHour.some((b) => b.hasSufficientSamples)) {
    recs.push({
      id: `stat-rec-clean-${analysis.meterId}`,
      collegeId: collegeId ?? undefined,
      message: `${displayName} shows consistent usage across ${analysis.totalReadings.toLocaleString()} readings.`,
      type: "positive",
      problem: `No unusual spikes detected in ${displayName}.`,
      reason: `All recorded readings stayed within expected hourly ranges.`,
      detailReason: analysis.methodologyNote,
      suggestedAction: "Continue tracking periodic meter readings and occupancy schedules.",
      estimatedSaving: "Usage steady",
      priority: "Low",
      expectedImpact: "Consistent hourly consumption across recorded intervals.",
    });
  }

  if (analysis.idleReport.available && (analysis.idleReport.idleEnergyTotal ?? 0) > 0) {
    recs.push({
      id: `stat-rec-idle-${analysis.meterId}`,
      collegeId: collegeId ?? undefined,
      message: `${analysis.idleReport.idleEnergyTotal} ${analysis.idleReport.unit} used during ${analysis.idleReport.vacantIntervalsCount} unoccupied hours.`,
      type: "optimization",
      problem: `Energy usage recorded during unoccupied hours in ${displayName}.`,
      reason: `${analysis.idleReport.idleEnergyTotal} ${analysis.idleReport.unit} consumed while spaces were marked vacant.`,
      detailReason: analysis.idleReport.reason,
      suggestedAction: "Review base-load lighting, cooling, and equipment shutdown schedules outside class hours.",
      estimatedSaving: `Up to ${analysis.idleReport.idleEnergyTotal} ${analysis.idleReport.unit} unoccupied draw`,
      priority: "High",
      expectedImpact: "Calculated from recorded meter readings overlapping logged vacant intervals.",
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
