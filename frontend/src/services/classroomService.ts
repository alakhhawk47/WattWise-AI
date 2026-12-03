import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import type { DbClassroom } from "@/types/database";
import type { Classroom, ClassroomFormInput, ClassroomStatus } from "@/types";
import { telemetrySimulator } from "@/services/telemetrySimulator";

function mapDbClassroomToUI(dbRoom: DbClassroom): Classroom {
  const telemetry = telemetrySimulator.getRoomTelemetry(dbRoom.id, {
    id: dbRoom.id,
    building: dbRoom.building,
    roomType: dbRoom.room_type,
    capacity: dbRoom.capacity,
    lightsCount: dbRoom.lights_count,
    fansCount: dbRoom.fans_count,
    acCount: dbRoom.ac_count,
    otherEquipment: dbRoom.other_equipment,
    estimatedPowerCapacity: dbRoom.estimated_power_capacity,
    status: dbRoom.status,
  });

  let derivedStatus: ClassroomStatus = (dbRoom.status as ClassroomStatus) || "normal";
  if (telemetry.riskScore > 75 || telemetry.currentPower > telemetry.expectedPower * 1.35) {
    derivedStatus = "high-usage";
  } else if (telemetry.riskScore > 40 || telemetry.currentPower > telemetry.expectedPower * 1.12) {
    derivedStatus = "warning";
  } else {
    derivedStatus = "normal";
  }

  return {
    id: dbRoom.id,
    collegeId: dbRoom.college_id ?? undefined,
    name: dbRoom.room_code,
    building: dbRoom.building,
    floor: dbRoom.floor,
    roomType: dbRoom.room_type || "Lecture Hall",
    capacity: dbRoom.capacity,
    lightsCount: dbRoom.lights_count ?? 4,
    fansCount: dbRoom.fans_count ?? 4,
    acCount: dbRoom.ac_count ?? 0,
    otherEquipment: dbRoom.other_equipment ?? "",
    estimatedPowerCapacity: dbRoom.estimated_power_capacity,
    occupancy: telemetry.occupancy,
    temperature: telemetry.temperature,
    humidity: telemetry.humidity,
    lightsOn: telemetry.lightsOn,
    fansOn: telemetry.fansOn,
    acOn: telemetry.acOn,
    currentPower: telemetry.currentPower,
    expectedPower: telemetry.expectedPower,
    riskScore: telemetry.riskScore,
    status: derivedStatus,
    isSimulated: true,
  };
}

export const classroomService = {
  /**
   * Fetch all classrooms belonging to a specific college, joined with simulated IoT telemetry.
   * Returns an empty array if the college has no classrooms yet (never falls back to fake rooms).
   */
  async getClassrooms(collegeId?: string | null): Promise<Classroom[]> {
    if (!isSupabaseConfigured || !collegeId) {
      return [];
    }

    const { data, error } = await supabase
      .from("classrooms")
      .select("*")
      .eq("college_id", collegeId)
      .order("building", { ascending: true })
      .order("room_code", { ascending: true });

    if (error) {
      console.error("❌ Failed to fetch classrooms:", error.message);
      throw new Error(error.message);
    }

    const dbRooms = (data || []) as DbClassroom[];
    const mapped = dbRooms.map(mapDbClassroomToUI);

    // Sync simulator's active room list so deleted rooms or previous user rooms are cleared
    telemetrySimulator.getAllTelemetry(
      dbRooms.map((r) => ({
        id: r.id,
        building: r.building,
        roomType: r.room_type,
        capacity: r.capacity,
        lightsCount: r.lights_count,
        fansCount: r.fans_count,
        acCount: r.ac_count,
        otherEquipment: r.other_equipment,
        estimatedPowerCapacity: r.estimated_power_capacity,
        status: r.status,
      }))
    );

    return mapped;
  },

  /**
   * Create a new classroom inside the authenticated user's college.
   */
  async createClassroom(collegeId: string, input: ClassroomFormInput): Promise<Classroom> {
    if (!isSupabaseConfigured || !collegeId) {
      throw new Error("Cannot create classroom: missing college context or Supabase configuration.");
    }

    const payload = {
      college_id: collegeId,
      room_code: input.name.trim(),
      building: input.building.trim(),
      floor: Number(input.floor),
      room_type: input.roomType,
      capacity: Number(input.capacity),
      lights_count: Number(input.lightsCount),
      fans_count: Number(input.fansCount),
      ac_count: Number(input.acCount),
      other_equipment: input.otherEquipment?.trim() || "",
      estimated_power_capacity:
        input.estimatedPowerCapacity !== undefined &&
        input.estimatedPowerCapacity !== null &&
        Number(input.estimatedPowerCapacity) > 0
          ? Number(input.estimatedPowerCapacity)
          : null,
      status: "normal" as const,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from("classrooms")
      .insert(payload)
      .select("*")
      .single();

    if (error || !data) {
      if (error?.code === "23505") {
        throw new Error(`Classroom "${payload.room_code}" already exists in your college.`);
      }
      throw new Error(error?.message || "Failed to create classroom.");
    }

    const mapped = mapDbClassroomToUI(data as DbClassroom);

    // Non-blocking initial simulated sensor reading snapshot for ESP32-ready audit trail
    supabase
      .from("simulated_sensor_readings")
      .insert({
        college_id: collegeId,
        classroom_id: mapped.id,
        source: "simulated",
        is_simulated: true,
        occupancy: mapped.occupancy,
        temperature: mapped.temperature,
        humidity: mapped.humidity,
        current_power_kw: mapped.currentPower,
        expected_power_kw: mapped.expectedPower,
        lights_on: mapped.lightsOn,
        fans_on: mapped.fansOn,
        ac_on: mapped.acOn,
        risk_score: mapped.riskScore,
      })
      .then(({ error: simErr }) => {
        if (simErr) {
          console.warn("⚠️ Non-blocking simulated sensor snapshot notice:", simErr.message);
        }
      });

    return mapped;
  },

  /**
   * Update an existing classroom scoped to the user's college.
   */
  async updateClassroom(
    classroomId: string,
    collegeId: string,
    input: ClassroomFormInput
  ): Promise<Classroom> {
    if (!isSupabaseConfigured || !classroomId || !collegeId) {
      throw new Error("Invalid classroom or college ID.");
    }

    const payload = {
      room_code: input.name.trim(),
      building: input.building.trim(),
      floor: Number(input.floor),
      room_type: input.roomType,
      capacity: Number(input.capacity),
      lights_count: Number(input.lightsCount),
      fans_count: Number(input.fansCount),
      ac_count: Number(input.acCount),
      other_equipment: input.otherEquipment?.trim() || "",
      estimated_power_capacity:
        input.estimatedPowerCapacity !== undefined &&
        input.estimatedPowerCapacity !== null &&
        Number(input.estimatedPowerCapacity) > 0
          ? Number(input.estimatedPowerCapacity)
          : null,
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from("classrooms")
      .update(payload)
      .eq("id", classroomId)
      .eq("college_id", collegeId)
      .select("*")
      .single();

    if (error || !data) {
      if (error?.code === "23505") {
        throw new Error(`Classroom "${payload.room_code}" already exists in your college.`);
      }
      throw new Error(error?.message || "Failed to update classroom.");
    }

    const dbRoom = data as DbClassroom;
    telemetrySimulator.syncRoomMeta({
      id: dbRoom.id,
      building: dbRoom.building,
      roomType: dbRoom.room_type,
      capacity: dbRoom.capacity,
      lightsCount: dbRoom.lights_count,
      fansCount: dbRoom.fans_count,
      acCount: dbRoom.ac_count,
      otherEquipment: dbRoom.other_equipment,
      estimatedPowerCapacity: dbRoom.estimated_power_capacity,
      status: dbRoom.status,
    });

    return mapDbClassroomToUI(dbRoom);
  },

  /**
   * Safely delete a classroom and its dependent alerts, AI recommendations, and simulated readings.
   */
  async deleteClassroom(classroomId: string, collegeId: string): Promise<void> {
    if (!isSupabaseConfigured || !classroomId || !collegeId) {
      throw new Error("Invalid classroom or college ID.");
    }

    // Clean up dependent records explicitly (also backed by ON DELETE CASCADE in PostgreSQL)
    await supabase
      .from("simulated_sensor_readings")
      .delete()
      .eq("classroom_id", classroomId)
      .eq("college_id", collegeId);

    await supabase
      .from("alerts")
      .delete()
      .eq("classroom_id", classroomId)
      .eq("college_id", collegeId);

    await supabase
      .from("ai_recommendations")
      .delete()
      .eq("classroom_id", classroomId)
      .eq("college_id", collegeId);

    const { error } = await supabase
      .from("classrooms")
      .delete()
      .eq("id", classroomId)
      .eq("college_id", collegeId);

    if (error) {
      throw new Error(error.message || "Failed to delete classroom.");
    }

    telemetrySimulator.removeRoom(classroomId);
  },
};
