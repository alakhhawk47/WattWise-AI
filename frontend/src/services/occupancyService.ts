import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import type {
  DbOccupancyLog,
  OccupancyStatus,
  OccupancySourceType,
} from "@/types/database";
import type { Classroom, OccupancyLogRecord } from "@/types";
import { splitCsvLine, MAX_CSV_ROWS, type CsvParseError } from "@/services/csvImportService";

function mapOccupancyLog(row: DbOccupancyLog): OccupancyLogRecord {
  return {
    id: row.id,
    organizationId: row.organization_id,
    classroomId: row.classroom_id,
    buildingName: row.building_name,
    intervalStart: row.interval_start,
    intervalEnd: row.interval_end,
    occupantsCount: row.occupants_count,
    capacitySnapshot: row.capacity_snapshot,
    occupancyStatus: row.occupancy_status,
    scheduleLabel: row.schedule_label,
    sourceType: row.source_type,
    sourceReference: row.source_reference,
    importTimestamp: row.import_timestamp,
  };
}

export interface CreateOccupancyLogInput {
  classroomId?: string | null;
  buildingName?: string | null;
  intervalStart: string;
  intervalEnd: string;
  occupantsCount: number;
  capacitySnapshot?: number | null;
  occupancyStatus: OccupancyStatus;
  scheduleLabel?: string;
  sourceType: OccupancySourceType;
  sourceReference?: string | null;
}

export const occupancyService = {
  async getOccupancyLogs(
    collegeId?: string | null,
    classroomId?: string
  ): Promise<OccupancyLogRecord[]> {
    if (!isSupabaseConfigured || !collegeId) return [];

    let query = supabase
      .from("occupancy_logs")
      .select("*")
      .eq("organization_id", collegeId)
      .order("interval_start", { ascending: false })
      .limit(1000);

    if (classroomId) {
      query = query.eq("classroom_id", classroomId);
    }

    const { data, error } = await query;
    if (error) {
      console.warn("⚠️ Failed to fetch occupancy logs:", error.message);
      return [];
    }
    return ((data || []) as DbOccupancyLog[]).map(mapOccupancyLog);
  },

  async createOccupancyLog(
    collegeId: string,
    userId: string,
    input: CreateOccupancyLogInput
  ): Promise<OccupancyLogRecord> {
    if (!isSupabaseConfigured || !collegeId || !userId) {
      throw new Error("Missing college or authentication context.");
    }

    const startMs = Date.parse(input.intervalStart);
    const endMs = Date.parse(input.intervalEnd);
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
      throw new Error("Occupancy log end time must be strictly after start time.");
    }
    if (!Number.isInteger(input.occupantsCount) || input.occupantsCount < 0) {
      throw new Error("Occupants count must be a whole number >= 0.");
    }

    const { data, error } = await supabase
      .from("occupancy_logs")
      .insert({
        organization_id: collegeId,
        classroom_id: input.classroomId || null,
        building_name: input.buildingName?.trim() || null,
        interval_start: new Date(startMs).toISOString(),
        interval_end: new Date(endMs).toISOString(),
        occupants_count: input.occupantsCount,
        capacity_snapshot: input.capacitySnapshot ?? null,
        occupancy_status: input.occupancyStatus,
        schedule_label: input.scheduleLabel?.trim() || null,
        source_type: input.sourceType,
        source_reference: input.sourceReference || null,
        created_by: userId,
      })
      .select("*")
      .single();

    if (error || !data) {
      throw new Error(error?.message || "Failed to save occupancy log.");
    }
    return mapOccupancyLog(data as DbOccupancyLog);
  },

  async createOccupancyBatch(
    collegeId: string,
    userId: string,
    rows: CreateOccupancyLogInput[]
  ): Promise<number> {
    if (!isSupabaseConfigured || !collegeId || !userId || rows.length === 0) return 0;

    let inserted = 0;
    for (let i = 0; i < rows.length; i += 500) {
      const batch = rows.slice(i, i + 500).map((r) => ({
        organization_id: collegeId,
        classroom_id: r.classroomId || null,
        building_name: r.buildingName?.trim() || null,
        interval_start: new Date(r.intervalStart).toISOString(),
        interval_end: new Date(r.intervalEnd).toISOString(),
        occupants_count: r.occupantsCount,
        capacity_snapshot: r.capacitySnapshot ?? null,
        occupancy_status: r.occupancyStatus,
        schedule_label: r.scheduleLabel?.trim() || null,
        source_type: r.sourceType,
        source_reference: r.sourceReference || null,
        created_by: userId,
      }));
      const { data, error } = await supabase
        .from("occupancy_logs")
        .insert(batch)
        .select("id");
      if (error) throw new Error(error.message || "Failed importing occupancy logs.");
      inserted += data?.length ?? 0;
    }
    return inserted;
  },

  async deleteOccupancyLog(logId: string, collegeId: string): Promise<void> {
    if (!isSupabaseConfigured || !logId || !collegeId) return;
    const { error } = await supabase
      .from("occupancy_logs")
      .delete()
      .eq("id", logId)
      .eq("organization_id", collegeId);

    if (error) {
      throw new Error(error.message || "Failed to delete occupancy log.");
    }
  },
};

export function parseOccupancyCsv(
  csvText: string,
  classrooms: Classroom[],
  sourceReference: string
): { validRows: CreateOccupancyLogInput[]; errors: CsvParseError[] } {
  const errors: CsvParseError[] = [];
  const validRows: CreateOccupancyLogInput[] = [];

  const lines = csvText
    .replace(/^\uFEFF/, "")
    .split(/\r\n|\n|\r/)
    .filter((l) => l.trim().length > 0);

  if (lines.length < 2) {
    return {
      validRows: [],
      errors: [{ row: 1, message: "CSV must include a header row and at least one occupancy log." }],
    };
  }
  if (lines.length - 1 > MAX_CSV_ROWS) {
    return {
      validRows: [],
      errors: [{ row: 1, message: `Row count exceeds max ${MAX_CSV_ROWS} rows.` }],
    };
  }

  const hdrs = splitCsvLine(lines[0]).map((h) =>
    h.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "")
  );

  const roomIdx = hdrs.findIndex((h) => ["classroom", "classroom_name", "room", "room_code"].includes(h));
  const startIdx = hdrs.findIndex((h) => ["interval_start", "start_time", "start"].includes(h));
  const endIdx = hdrs.findIndex((h) => ["interval_end", "end_time", "end"].includes(h));
  const occIdx = hdrs.findIndex((h) => ["occupants", "occupants_count", "count", "headcount"].includes(h));
  const statusIdx = hdrs.findIndex((h) => ["status", "occupancy_status"].includes(h));
  const labelIdx = hdrs.findIndex((h) => ["schedule_label", "session", "notes", "class"].includes(h));

  if (startIdx === -1 || endIdx === -1 || occIdx === -1) {
    return {
      validRows: [],
      errors: [
        {
          row: 1,
          message: 'Occupancy CSV requires columns: "interval_start", "interval_end", and "occupants_count".',
        },
      ],
    };
  }

  const roomByName = new Map(classrooms.map((c) => [c.name.toLowerCase(), c]));

  for (let i = 1; i < lines.length; i++) {
    const rowNum = i + 1;
    const cols = splitCsvLine(lines[i]);
    const startMs = Date.parse(cols[startIdx] || "");
    const endMs = Date.parse(cols[endIdx] || "");
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
      errors.push({ row: rowNum, message: "Invalid interval_start or interval_end (end must be after start)." });
      continue;
    }

    const occCount = Number(cols[occIdx]);
    if (!Number.isInteger(occCount) || occCount < 0) {
      errors.push({ row: rowNum, message: `Invalid occupants_count "${cols[occIdx]}".` });
      continue;
    }

    let matchedRoom: Classroom | undefined;
    if (roomIdx !== -1 && cols[roomIdx]) {
      matchedRoom = roomByName.get(cols[roomIdx].trim().toLowerCase());
      if (!matchedRoom) {
        errors.push({
          row: rowNum,
          message: `Classroom "${cols[roomIdx]}" not found in your college.`,
        });
        continue;
      }
    }

    const rawStatus = statusIdx !== -1 ? (cols[statusIdx] || "").trim().toLowerCase() : "";
    const status: OccupancyStatus =
      rawStatus === "vacant" || rawStatus === "occupied" || rawStatus === "holiday"
        ? rawStatus
        : occCount === 0
          ? "vacant"
          : "scheduled";

    validRows.push({
      classroomId: matchedRoom?.id || null,
      buildingName: matchedRoom?.building || null,
      intervalStart: new Date(startMs).toISOString(),
      intervalEnd: new Date(endMs).toISOString(),
      occupantsCount: occCount,
      capacitySnapshot: matchedRoom?.capacity ?? null,
      occupancyStatus: status,
      scheduleLabel: labelIdx !== -1 ? cols[labelIdx] : "",
      sourceType: "csv_import",
      sourceReference,
    });
  }

  return { validRows, errors };
}
