import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import type { Recommendation, Classroom } from "@/types";

export function buildDynamicRecommendationsFromClassrooms(
  collegeId: string,
  classrooms: Classroom[]
): Recommendation[] {
  if (classrooms.length === 0) return [];

  const recs: Recommendation[] = [];

  classrooms.forEach((room) => {
    const equipmentParts: string[] = [];
    if (room.lightsCount > 0) equipmentParts.push(`${room.lightsCount} lights`);
    if (room.fansCount > 0) equipmentParts.push(`${room.fansCount} fans`);
    if (room.acCount > 0) equipmentParts.push(`${room.acCount} AC unit${room.acCount > 1 ? "s" : ""}`);
    const equipSummary = equipmentParts.join(", ") || "configured devices";

    if (room.acCount > 0 && (room.status === "high-usage" || room.currentPower > room.expectedPower * 1.25)) {
      const estSave = Math.max(0.8, Math.round(room.acCount * 1.3 * 10) / 10);
      recs.push({
        id: `sim-rec-ac-${room.id}`,
        collegeId,
        roomId: room.id,
        message: `Optimize ${room.acCount} AC unit${room.acCount > 1 ? "s" : ""} in ${room.name} (${room.building}) — current load ${room.currentPower} kW exceeds ${room.expectedPower} kW baseline.`,
        type: "alert",
        problem: `${room.name} (${room.roomType}) is drawing ${room.currentPower} kW with ${room.occupancy}/${room.capacity} occupancy.`,
        reason: `Cooling and ${equipSummary} running above expected efficiency curve.`,
        suggestedAction: `Set AC thermostat to 24°C eco-schedule and enable occupancy-linked shutoff in ${room.name}.`,
        estimatedSaving: `${estSave} kWh/day`,
        priority: room.status === "high-usage" ? "Critical" : "High",
        expectedImpact: `Reduce ${room.name} HVAC energy waste by 22–32% during partial occupancy.`,
      });
    } else if (room.occupancy < Math.max(5, Math.round(room.capacity * 0.2)) && (room.lightsOn || room.fansOn)) {
      const estSave = Math.max(0.4, Math.round((room.lightsCount * 0.08 + room.fansCount * 0.12) * 10) / 10);
      recs.push({
        id: `sim-rec-occ-${room.id}`,
        collegeId,
        roomId: room.id,
        message: `Low occupancy (${room.occupancy}/${room.capacity}) in ${room.name} — dim ${room.lightsCount} lights or reduce fan zones.`,
        type: "optimization",
        problem: `${room.name} has active ${equipSummary} while occupancy is below 20% of capacity.`,
        reason: `Full-room lighting/fan circuit active despite low student presence.`,
        suggestedAction: `Switch ${room.name} to zoned lighting/fan control when occupancy is under 20%.`,
        estimatedSaving: `${estSave} kWh/day`,
        priority: "Medium",
        expectedImpact: `Cut idle classroom consumption in ${room.building} by 15–25%.`,
      });
    } else if (room.status === "normal") {
      recs.push({
        id: `sim-rec-ok-${room.id}`,
        collegeId,
        roomId: room.id,
        message: `${room.name} (${room.building}) is operating efficiently at ${room.currentPower} kW.`,
        type: "positive",
        problem: `No anomaly — ${room.name} is operating within expected ${room.expectedPower} kW threshold.`,
        reason: `Balanced load across ${equipSummary} for ${room.occupancy}/${room.capacity} occupancy.`,
        suggestedAction: `Keep ${room.name} schedule as benchmark for other ${room.roomType.toLowerCase()} spaces.`,
        estimatedSaving: "Already optimal",
        priority: "Low",
        expectedImpact: `Maintains peak sustainability score across ${room.building}.`,
      });
    }
  });

  // Sort high priority first
  const order: Record<string, number> = { Critical: 0, High: 1, Medium: 2, Low: 3 };
  return recs.sort((a, b) => order[a.priority] - order[b.priority]).slice(0, 8);
}

export const recommendationService = {
  /**
   * Fetch AI recommendations scoped strictly to the user's college,
   * enriched with dynamic classroom-specific recommendations.
   */
  async getRecommendations(
    collegeId?: string | null,
    classrooms: Classroom[] = []
  ): Promise<Recommendation[]> {
    if (!isSupabaseConfigured || !collegeId || classrooms.length === 0) {
      return [];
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
                const roomName = row.classrooms?.room_code || room?.name || "Classroom";
                const priority = row.priority as "Low" | "Medium" | "High" | "Critical";
                const recType =
                  priority === "Critical" || priority === "High"
                    ? "alert"
                    : priority === "Low"
                    ? "positive"
                    : "optimization";

                let estimatedSaving = row.estimated_savings || "1.5 kWh/day";
                if (room && room.currentPower > 0) {
                  const calculatedKwh = Math.round(room.currentPower * 0.35 * 10) / 10;
                  estimatedSaving = `${calculatedKwh > 0 ? calculatedKwh : 0.8} kWh/day`;
                }

                return {
                  id: row.id,
                  collegeId,
                  roomId: row.classroom_id || undefined,
                  message: row.recommendation,
                  type: recType,
                  problem: `Identified efficiency opportunity in ${roomName}.`,
                  reason: `Energy draw relative to ${room?.capacity ?? 40}-seat capacity and live simulated occupancy.`,
                  suggestedAction: row.recommendation,
                  estimatedSaving,
                  priority,
                  expectedImpact: `Reduce energy waste and optimize operations for ${roomName}.`,
                };
              })
          : [];

      const dynamicRecs = buildDynamicRecommendationsFromClassrooms(collegeId, classrooms);
      if (dbRecs.length === 0) return dynamicRecs;

      const merged = [...dbRecs, ...dynamicRecs];
      return merged.slice(0, 8);
    } catch (err) {
      console.warn("⚠️ Exception fetching recommendations:", err);
      return buildDynamicRecommendationsFromClassrooms(collegeId, classrooms);
    }
  },
};
