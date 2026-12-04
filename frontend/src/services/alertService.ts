import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import type { Alert, Classroom } from "@/types";

export function buildDynamicAlertsFromClassrooms(
  collegeId: string,
  classrooms: Classroom[]
): Alert[] {
  const alerts: Alert[] = [];
  const now = Date.now();

  classrooms.forEach((room, index) => {
    if (room.status === "high-usage") {
      alerts.push({
        id: `sim-alert-high-${room.id}`,
        collegeId,
        roomId: room.id,
        roomName: room.name,
        message: `High power usage detected (${room.currentPower} kW vs ${room.expectedPower} kW expected)`,
        severity: "critical",
        timestamp: new Date(now - (index + 1) * 4 * 60 * 1000),
        isRead: false,
      });
    } else if (room.status === "warning") {
      if (room.occupancy === 0 && (room.lightsOn || room.acOn)) {
        alerts.push({
          id: `sim-alert-empty-${room.id}`,
          collegeId,
          roomId: room.id,
          roomName: room.name,
          message: `Devices running in empty room (0 / ${room.capacity} occupancy)`,
          severity: "warning",
          timestamp: new Date(now - (index + 1) * 6 * 60 * 1000),
          isRead: false,
        });
      } else if (room.temperature > 27.5) {
        alerts.push({
          id: `sim-alert-temp-${room.id}`,
          collegeId,
          roomId: room.id,
          roomName: room.name,
          message: `Elevated room temperature (${room.temperature}°C) — check cooling load`,
          severity: "warning",
          timestamp: new Date(now - (index + 1) * 8 * 60 * 1000),
          isRead: false,
        });
      } else {
        alerts.push({
          id: `sim-alert-warn-${room.id}`,
          collegeId,
          roomId: room.id,
          roomName: room.name,
          message: `Power consumption trending above baseline (${room.currentPower} kW)`,
          severity: "warning",
          timestamp: new Date(now - (index + 1) * 9 * 60 * 1000),
          isRead: false,
        });
      }
    }
  });

  return alerts.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
}

export const alertService = {
  /**
   * Fetch alerts strictly scoped to the user's college from Supabase,
   * merged with live simulated telemetry alerts for the college's classrooms.
   */
  async getAlerts(collegeId?: string | null, classrooms: Classroom[] = []): Promise<Alert[]> {
    if (!isSupabaseConfigured || !collegeId || classrooms.length === 0) {
      return [];
    }

    const validRoomIds = new Set(classrooms.map((c) => c.id));

    try {
      const { data, error } = await supabase
        .from("alerts")
        .select("*, classrooms(room_code)")
        .eq("college_id", collegeId)
        .order("created_at", { ascending: false })
        .limit(30);

      if (error) {
        console.warn("⚠️ Alert fetch notice:", error.message);
        return buildDynamicAlertsFromClassrooms(collegeId, classrooms);
      }

      const dbAlerts: Alert[] = (data || [])
        .filter((row: any) => !row.classroom_id || validRoomIds.has(row.classroom_id))
        .map((row: any) => {
          const room = classrooms.find((c) => c.id === row.classroom_id);
          const roomName = row.classrooms?.room_code || room?.name || "Classroom";

          let severity = row.severity as "info" | "warning" | "critical";
          if (room) {
            if (room.riskScore > 75 || room.currentPower > room.expectedPower * 1.35) {
              severity = "critical";
            } else if (room.riskScore > 45 && severity === "info") {
              severity = "warning";
            }
          }

          return {
            id: row.id,
            collegeId,
            roomId: row.classroom_id || "",
            roomName,
            message: `${row.title}: ${row.description}`,
            severity,
            timestamp: new Date(row.created_at),
            isRead: Boolean(row.resolved),
          };
        });

      const liveSimAlerts = buildDynamicAlertsFromClassrooms(collegeId, classrooms);
      // Merge DB alerts with any live room alerts not already represented
      const existingRoomIds = new Set(dbAlerts.map((a) => a.roomId));
      const merged = [
        ...dbAlerts,
        ...liveSimAlerts.filter((a) => !existingRoomIds.has(a.roomId)),
      ];

      return merged.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime()).slice(0, 20);
    } catch (err) {
      console.warn("⚠️ Exception fetching alerts:", err);
      return buildDynamicAlertsFromClassrooms(collegeId, classrooms);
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
    if (!isSupabaseConfigured || !collegeId || alertId.startsWith("sim-alert-")) return;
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
