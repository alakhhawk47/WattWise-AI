import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { formatLocalDateAndTime, getDisplayBuildingName } from "@/utils/demoBuildingNames";
import type { Alert, StatisticalAnomaly } from "@/types";

export function mapStatisticalAnomaliesToAlerts(
  anomalies: StatisticalAnomaly[],
  collegeId?: string | null
): Alert[] {
  return anomalies.slice(0, 50).map((anom) => {
    const displayName = getDisplayBuildingName(anom.buildingName);
    const { date, time } = formatLocalDateAndTime(anom.timestamp, anom.timezone);
    const pctDiff =
      anom.historicalMedian > 0
        ? Math.round(((anom.measuredValue - anom.historicalMedian) / anom.historicalMedian) * 100)
        : null;
    const measuredLabel = `${anom.measuredValue} ${anom.unit}`;
    const shortReason =
      anom.direction === "high"
        ? pctDiff !== null && pctDiff > 0
          ? `${pctDiff}% above typical ${time} usage (${anom.historicalMedian} ${anom.unit} typical)`
          : `Higher than typical usage for ${time}`
        : `Unusually low usage compared to typical ${time} baseline`;

    return {
      id: anom.id,
      collegeId: collegeId ?? undefined,
      roomId: anom.classroomId || anom.meterId,
      roomName: displayName,
      message: `${measuredLabel} recorded at ${time}`,
      shortReason,
      dateLabel: date,
      timeLabel: time,
      measuredLabel,
      severity: anom.severity,
      timestamp: new Date(anom.timestamp),
      isRead: false,
      explanation: anom.explanation,
    };
  });
}

export const alertService = {
  /**
   * Fetch persisted alerts belonging to the user's college (never generates fake alerts).
   */
  async getAlerts(collegeId?: string | null): Promise<Alert[]> {
    if (!isSupabaseConfigured || !collegeId) {
      return [];
    }

    try {
      const { data, error } = await supabase
        .from("alerts")
        .select("*, classrooms(room_code)")
        .eq("college_id", collegeId)
        .order("created_at", { ascending: false })
        .limit(30);

      if (error) {
        console.warn("⚠️ Alert fetch notice:", error.message);
        return [];
      }

      return (data || []).map((row: any) => ({
        id: row.id,
        collegeId,
        roomId: row.classroom_id || "",
        roomName: row.classrooms?.room_code || "Campus",
        message: `${row.title}: ${row.description}`,
        severity: (row.severity as "info" | "warning" | "critical") || "info",
        timestamp: new Date(row.created_at),
        isRead: Boolean(row.resolved),
      }));
    } catch (err) {
      console.warn("⚠️ Exception fetching alerts:", err);
      return [];
    }
  },

  async markAllResolved(collegeId: string): Promise<void> {
    if (!isSupabaseConfigured || !collegeId) return;
    const { error } = await supabase
      .from("alerts")
      .update({ resolved: true })
      .eq("college_id", collegeId)
      .eq("resolved", false);

    if (error) {
      console.warn("⚠️ Could not mark alerts resolved in DB:", error.message);
    }
  },

  async markAlertResolved(alertId: string, collegeId: string): Promise<void> {
    if (!isSupabaseConfigured || !collegeId || alertId.startsWith("anom-")) return;
    const { error } = await supabase
      .from("alerts")
      .update({ resolved: true })
      .eq("id", alertId)
      .eq("college_id", collegeId);

    if (error) {
      console.warn("⚠️ Could not mark alert resolved in DB:", error.message);
    }
  },
};
