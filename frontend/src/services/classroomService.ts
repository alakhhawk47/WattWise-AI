import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import type { DbClassroom } from "@/types/database";
import type { Classroom, ClassroomFormInput, ClassroomStatus } from "@/types";

function computeConfiguredPowerCapacity(dbRoom: DbClassroom): number {
  if (dbRoom.estimated_power_capacity != null && Number(dbRoom.estimated_power_capacity) > 0) {
    return Number(dbRoom.estimated_power_capacity);
  }
  const lights = Math.max(0, dbRoom.lights_count ?? 0) * 0.04;
  const fans = Math.max(0, dbRoom.fans_count ?? 0) * 0.075;
  const acs = Math.max(0, dbRoom.ac_count ?? 0) * 1.5;
  return Math.round((lights + fans + acs) * 100) / 100;
}

function mapDbClassroomToUI(dbRoom: DbClassroom): Classroom {
  return {
    id: dbRoom.id,
    collegeId: dbRoom.college_id ?? undefined,
    name: dbRoom.room_code,
    building: dbRoom.building,
    floor: dbRoom.floor,
    roomType: dbRoom.room_type || "Lecture Hall",
    capacity: dbRoom.capacity,
    lightsCount: dbRoom.lights_count ?? 0,
    fansCount: dbRoom.fans_count ?? 0,
    acCount: dbRoom.ac_count ?? 0,
    otherEquipment: dbRoom.other_equipment ?? "",
    estimatedPowerCapacity: dbRoom.estimated_power_capacity,
    // Strictly zero/null until real meter readings or occupancy logs are linked
    occupancy: 0,
    hasOccupancyData: false,
    temperature: null,
    humidity: null,
    lightsOn: false,
    fansOn: false,
    acOn: false,
    currentPower: 0,
    expectedPower: computeConfiguredPowerCapacity(dbRoom),
    hasMeterData: false,
    latestReadingValue: null,
    latestReadingUnit: null,
    latestMeasurementType: null,
    latestReadingAt: null,
    riskScore: 0,
    status: (dbRoom.status as ClassroomStatus) || "normal",
    isSimulated: false,
  };
}

export const classroomService = {
  /**
   * Fetch all classrooms belonging to a specific college.
   * Never attaches fabricated simulator power, occupancy, or temperature values.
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
    return dbRooms.map(mapDbClassroomToUI);
  },

  async createClassroom(
    collegeId: string,
    input: ClassroomFormInput
  ): Promise<Classroom> {
    if (!isSupabaseConfigured || !collegeId) {
      throw new Error("Missing college or Supabase configuration.");
    }

    const nowIso = new Date().toISOString();
    const { data, error } = await supabase
      .from("classrooms")
      .insert({
        college_id: collegeId,
        room_code: input.name.trim(),
        building: input.building.trim(),
        floor: Math.trunc(input.floor),
        room_type: input.roomType,
        capacity: Math.max(1, Math.trunc(input.capacity)),
        lights_count: Math.max(0, Math.trunc(input.lightsCount)),
        fans_count: Math.max(0, Math.trunc(input.fansCount)),
        ac_count: Math.max(0, Math.trunc(input.acCount)),
        other_equipment: (input.otherEquipment || "").trim(),
        estimated_power_capacity:
          input.estimatedPowerCapacity != null && input.estimatedPowerCapacity > 0
            ? Number(input.estimatedPowerCapacity)
            : null,
        status: "normal",
        created_at: nowIso,
        updated_at: nowIso,
      })
      .select("*")
      .single();

    if (error || !data) {
      if (error?.code === "23505") {
        throw new Error(
          `A classroom named "${input.name.trim()}" already exists in your college.`
        );
      }
      throw new Error(error?.message || "Failed to add classroom.");
    }

    return mapDbClassroomToUI(data as DbClassroom);
  },

  async updateClassroom(
    classroomId: string,
    collegeId: string,
    input: ClassroomFormInput
  ): Promise<Classroom> {
    if (!isSupabaseConfigured || !classroomId || !collegeId) {
      throw new Error("Missing classroom or college context.");
    }

    const { data, error } = await supabase
      .from("classrooms")
      .update({
        room_code: input.name.trim(),
        building: input.building.trim(),
        floor: Math.trunc(input.floor),
        room_type: input.roomType,
        capacity: Math.max(1, Math.trunc(input.capacity)),
        lights_count: Math.max(0, Math.trunc(input.lightsCount)),
        fans_count: Math.max(0, Math.trunc(input.fansCount)),
        ac_count: Math.max(0, Math.trunc(input.acCount)),
        other_equipment: (input.otherEquipment || "").trim(),
        estimated_power_capacity:
          input.estimatedPowerCapacity != null && input.estimatedPowerCapacity > 0
            ? Number(input.estimatedPowerCapacity)
            : null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", classroomId)
      .eq("college_id", collegeId)
      .select("*")
      .single();

    if (error || !data) {
      if (error?.code === "23505") {
        throw new Error(
          `Another classroom in your college already uses the name "${input.name.trim()}".`
        );
      }
      throw new Error(error?.message || "Failed to update classroom.");
    }

    return mapDbClassroomToUI(data as DbClassroom);
  },

  async deleteClassroom(classroomId: string, collegeId: string): Promise<void> {
    if (!isSupabaseConfigured || !classroomId || !collegeId) {
      throw new Error("Missing classroom or college context.");
    }

    const { error } = await supabase
      .from("classrooms")
      .delete()
      .eq("id", classroomId)
      .eq("college_id", collegeId);

    if (error) {
      throw new Error(error.message || "Failed to delete classroom.");
    }
  },
};
