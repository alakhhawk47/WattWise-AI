import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import type {
  DbDatasetSource,
  DbMeterMetadata,
  DbEnergyReading,
  MeasurementType,
  EnergyUnit,
  DataSourceType,
} from "@/types/database";
import type {
  DatasetSourceSummary,
  MeterMetadataSummary,
  EnergyReadingRecord,
} from "@/types";

function mapSource(row: DbDatasetSource): DatasetSourceSummary {
  return {
    id: row.id,
    isReference: row.is_reference,
    sourceType: row.source_type,
    sourceName: row.source_name,
    sourceReference: row.source_reference,
    license: row.license,
    measurementUnit: row.measurement_unit,
    measurementType: row.measurement_type,
    periodStart: row.period_start,
    periodEnd: row.period_end,
    rowsImported: row.rows_imported,
    notes: row.notes,
    importTimestamp: row.import_timestamp,
  };
}

function mapMeter(row: DbMeterMetadata): MeterMetadataSummary {
  return {
    id: row.id,
    organizationId: row.organization_id,
    datasetSourceId: row.dataset_source_id,
    classroomId: row.classroom_id,
    isReference: row.is_reference,
    originalBuildingId: row.original_building_id,
    meterCode: row.meter_code,
    buildingName: row.building_name,
    primarySpaceUse: row.primary_space_use,
    timezone: row.timezone || "UTC",
    measurementType: row.measurement_type,
    unit: row.unit,
    areaSqm: row.area_sqm != null ? Number(row.area_sqm) : null,
    floorsCount: row.floors_count,
    metadata: row.metadata || {},
  };
}

function mapReading(row: DbEnergyReading): EnergyReadingRecord {
  return {
    id: row.id,
    organizationId: row.organization_id,
    datasetSourceId: row.dataset_source_id,
    meterId: row.meter_id,
    classroomId: row.classroom_id,
    originalBuildingId: row.original_building_id,
    sourceType: row.source_type,
    sourceName: row.source_name,
    sourceReference: row.source_reference,
    isHistorical: row.is_historical,
    measurementType: row.measurement_type,
    timestamp: row.timestamp,
    intervalStart: row.interval_start,
    intervalEnd: row.interval_end,
    value: Number(row.value),
    unit: row.unit,
    importTimestamp: row.import_timestamp,
  };
}

export interface CreateCampusMeterInput {
  meterCode: string;
  buildingName: string;
  classroomId?: string | null;
  primarySpaceUse?: string;
  timezone: string;
  measurementType: MeasurementType;
}

export interface InsertManualReadingInput {
  meterId: string;
  classroomId?: string | null;
  measurementType: MeasurementType;
  timestamp: string;
  intervalStart?: string | null;
  intervalEnd?: string | null;
  value: number;
  isHistorical?: boolean;
}

export interface BatchReadingInsert {
  meterId: string;
  classroomId: string | null;
  measurementType: MeasurementType;
  timestamp: string;
  intervalStart: string | null;
  intervalEnd: string | null;
  value: number;
  unit: EnergyUnit;
}

export const energyDataService = {
  async getReferenceSources(): Promise<DatasetSourceSummary[]> {
    if (!isSupabaseConfigured) return [];
    const { data, error } = await supabase
      .from("dataset_sources")
      .select("*")
      .eq("is_reference", true)
      .order("import_timestamp", { ascending: false });

    if (error) {
      console.warn("⚠️ Failed to fetch reference dataset sources:", error.message);
      return [];
    }
    return ((data || []) as DbDatasetSource[]).map(mapSource);
  },

  async getReferenceMeters(): Promise<MeterMetadataSummary[]> {
    if (!isSupabaseConfigured) return [];
    const { data, error } = await supabase
      .from("meter_metadata")
      .select("*")
      .eq("is_reference", true)
      .order("building_name", { ascending: true });

    if (error) {
      console.warn("⚠️ Failed to fetch reference meters:", error.message);
      return [];
    }
    return ((data || []) as DbMeterMetadata[]).map(mapMeter);
  },

  async getCampusSources(collegeId?: string | null): Promise<DatasetSourceSummary[]> {
    if (!isSupabaseConfigured || !collegeId) return [];
    const { data, error } = await supabase
      .from("dataset_sources")
      .select("*")
      .eq("organization_id", collegeId)
      .eq("is_reference", false)
      .order("import_timestamp", { ascending: false });

    if (error) {
      console.warn("⚠️ Failed to fetch campus dataset sources:", error.message);
      return [];
    }
    return ((data || []) as DbDatasetSource[]).map(mapSource);
  },

  async getCampusMeters(collegeId?: string | null): Promise<MeterMetadataSummary[]> {
    if (!isSupabaseConfigured || !collegeId) return [];
    const { data, error } = await supabase
      .from("meter_metadata")
      .select("*")
      .eq("organization_id", collegeId)
      .eq("is_reference", false)
      .order("building_name", { ascending: true })
      .order("meter_code", { ascending: true });

    if (error) {
      console.warn("⚠️ Failed to fetch campus meters:", error.message);
      return [];
    }
    return ((data || []) as DbMeterMetadata[]).map(mapMeter);
  },

  async createCampusMeter(
    collegeId: string,
    input: CreateCampusMeterInput
  ): Promise<MeterMetadataSummary> {
    if (!isSupabaseConfigured || !collegeId) {
      throw new Error("Missing college or Supabase configuration.");
    }

    const unit: EnergyUnit = input.measurementType === "power_kw" ? "kW" : "kWh";
    const { data, error } = await supabase
      .from("meter_metadata")
      .insert({
        organization_id: collegeId,
        dataset_source_id: null,
        classroom_id: input.classroomId || null,
        is_reference: false,
        original_building_id: null,
        meter_code: input.meterCode.trim(),
        building_name: input.buildingName.trim(),
        primary_space_use: input.primarySpaceUse?.trim() || "Campus Meter",
        timezone: input.timezone || "Asia/Kolkata",
        measurement_type: input.measurementType,
        unit,
        area_sqm: null,
        floors_count: null,
        metadata: {},
      })
      .select("*")
      .single();

    if (error || !data) {
      if (error?.code === "23505") {
        throw new Error(`A meter with code "${input.meterCode.trim()}" already exists.`);
      }
      throw new Error(error?.message || "Failed to create campus meter.");
    }

    return mapMeter(data as DbMeterMetadata);
  },

  async deleteCampusMeter(meterId: string, collegeId: string): Promise<void> {
    if (!isSupabaseConfigured || !meterId || !collegeId) return;
    const { error } = await supabase
      .from("meter_metadata")
      .delete()
      .eq("id", meterId)
      .eq("organization_id", collegeId)
      .eq("is_reference", false);

    if (error) {
      throw new Error(error.message || "Failed to delete meter.");
    }
  },

  /**
   * Fetch paginated time-series readings for a single meter (bypasses PostgREST 1,000-row cap safely).
   */
  async getReadingsForMeter(
    meterId: string,
    options: { maxRows?: number; ascending?: boolean } = {}
  ): Promise<EnergyReadingRecord[]> {
    if (!isSupabaseConfigured || !meterId) return [];
    const maxRows = options.maxRows ?? 9000;
    const ascending = options.ascending ?? true;
    const pageSize = 1000;
    const collected: EnergyReadingRecord[] = [];

    for (let offset = 0; offset < maxRows; offset += pageSize) {
      const end = Math.min(offset + pageSize - 1, maxRows - 1);
      const { data, error } = await supabase
        .from("energy_readings")
        .select("*")
        .eq("meter_id", meterId)
        .order("timestamp", { ascending })
        .range(offset, end);

      if (error) {
        console.warn("⚠️ Failed to fetch meter readings:", error.message);
        break;
      }

      const rows = (data || []) as DbEnergyReading[];
      collected.push(...rows.map(mapReading));
      if (rows.length < pageSize) break;
    }

    return collected;
  },

  async getCampusReadings(
    collegeId?: string | null,
    maxRows = 5000
  ): Promise<EnergyReadingRecord[]> {
    if (!isSupabaseConfigured || !collegeId) return [];
    const pageSize = 1000;
    const collected: EnergyReadingRecord[] = [];

    for (let offset = 0; offset < maxRows; offset += pageSize) {
      const end = Math.min(offset + pageSize - 1, maxRows - 1);
      const { data, error } = await supabase
        .from("energy_readings")
        .select("*")
        .eq("organization_id", collegeId)
        .neq("source_type", "reference_dataset")
        .order("timestamp", { ascending: false })
        .range(offset, end);

      if (error) {
        console.warn("⚠️ Failed to fetch campus readings:", error.message);
        break;
      }

      const rows = (data || []) as DbEnergyReading[];
      collected.push(...rows.map(mapReading));
      if (rows.length < pageSize) break;
    }

    return collected;
  },

  async insertManualReading(
    collegeId: string,
    userId: string,
    input: InsertManualReadingInput
  ): Promise<EnergyReadingRecord> {
    if (!isSupabaseConfigured || !collegeId || !userId) {
      throw new Error("Missing college or user session.");
    }

    const unit: EnergyUnit = input.measurementType === "power_kw" ? "kW" : "kWh";
    const tsIso = new Date(input.timestamp).toISOString();
    const intervalStartIso = input.intervalStart ? new Date(input.intervalStart).toISOString() : null;
    const intervalEndIso = input.intervalEnd ? new Date(input.intervalEnd).toISOString() : null;

    if (!Number.isFinite(input.value) || input.value < 0) {
      throw new Error("Reading value must be a non-negative number.");
    }
    if (intervalStartIso && intervalEndIso && intervalEndIso < intervalStartIso) {
      throw new Error("Interval end must be equal to or after interval start.");
    }

    // Create provenance dataset_source record for manual audit trail
    const { data: sourceData, error: sourceErr } = await supabase
      .from("dataset_sources")
      .insert({
        organization_id: collegeId,
        is_reference: false,
        source_type: "manual_entry",
        source_name: "Manual Campus Meter Entry",
        source_reference: `manual:${new Date().toISOString().slice(0, 10)}`,
        license: null,
        measurement_unit: unit,
        measurement_type: input.measurementType,
        period_start: intervalStartIso || tsIso,
        period_end: intervalEndIso || tsIso,
        rows_imported: 1,
        notes: "Entered manually via WattWise My Campus form",
        created_by: userId,
      })
      .select("*")
      .single();

    if (sourceErr || !sourceData) {
      throw new Error(sourceErr?.message || "Failed to record source provenance.");
    }

    const { data, error } = await supabase
      .from("energy_readings")
      .insert({
        organization_id: collegeId,
        dataset_source_id: (sourceData as DbDatasetSource).id,
        meter_id: input.meterId,
        classroom_id: input.classroomId || null,
        original_building_id: null,
        source_type: "manual_entry",
        source_name: "Manual Campus Meter Entry",
        source_reference: `manual:${new Date().toISOString().slice(0, 10)}`,
        is_historical: input.isHistorical ?? true,
        measurement_type: input.measurementType,
        timestamp: tsIso,
        interval_start: intervalStartIso,
        interval_end: intervalEndIso,
        value: Number(input.value),
        unit,
        created_by: userId,
      })
      .select("*")
      .single();

    if (error || !data) {
      if (error?.code === "23505") {
        throw new Error(
          `A ${input.measurementType} reading already exists for this meter at ${tsIso}.`
        );
      }
      throw new Error(error?.message || "Failed to save manual reading.");
    }

    return mapReading(data as DbEnergyReading);
  },

  async insertImportedReadingsBatch(
    collegeId: string,
    userId: string,
    params: {
      sourceType: DataSourceType;
      sourceName: string;
      sourceReference: string;
      measurementType: MeasurementType;
      measurementUnit: EnergyUnit;
      rows: BatchReadingInsert[];
      notes?: string;
    }
  ): Promise<{ insertedCount: number; skippedDuplicatesCount: number }> {
    if (!isSupabaseConfigured || !collegeId || !userId) {
      throw new Error("Missing college or user session.");
    }
    if (params.rows.length === 0) {
      return { insertedCount: 0, skippedDuplicatesCount: 0 };
    }

    const timestamps = params.rows.map((r) => Date.parse(r.timestamp));
    const minTs = new Date(Math.min(...timestamps)).toISOString();
    const maxTs = new Date(Math.max(...timestamps)).toISOString();

    const { data: sourceRow, error: sourceErr } = await supabase
      .from("dataset_sources")
      .insert({
        organization_id: collegeId,
        is_reference: false,
        source_type: params.sourceType,
        source_name: params.sourceName,
        source_reference: params.sourceReference,
        license: null,
        measurement_unit: params.measurementUnit,
        measurement_type: params.measurementType,
        period_start: minTs,
        period_end: maxTs,
        rows_imported: params.rows.length,
        notes: params.notes || null,
        created_by: userId,
      })
      .select("*")
      .single();

    if (sourceErr || !sourceRow) {
      throw new Error(sourceErr?.message || "Failed to create import provenance record.");
    }

    const sourceId = (sourceRow as DbDatasetSource).id;
    let insertedCount = 0;

    // Insert in 500-row batches with ignoreDuplicates to skip DB-level duplicates cleanly
    for (let i = 0; i < params.rows.length; i += 500) {
      const batch = params.rows.slice(i, i + 500).map((r) => ({
        organization_id: collegeId,
        dataset_source_id: sourceId,
        meter_id: r.meterId,
        classroom_id: r.classroomId,
        original_building_id: null,
        source_type: params.sourceType,
        source_name: params.sourceName,
        source_reference: params.sourceReference,
        is_historical: true,
        measurement_type: r.measurementType,
        timestamp: r.timestamp,
        interval_start: r.intervalStart,
        interval_end: r.intervalEnd,
        value: r.value,
        unit: r.unit,
        created_by: userId,
      }));

      const { data: insertedRows, error } = await supabase
        .from("energy_readings")
        .upsert(batch, {
          onConflict: "meter_id,measurement_type,timestamp",
          ignoreDuplicates: true,
        })
        .select("id");

      if (error) {
        throw new Error(error.message || "Failed inserting CSV reading batch.");
      }

      insertedCount += insertedRows?.length ?? 0;
    }

    const skippedDuplicatesCount = Math.max(0, params.rows.length - insertedCount);

    await supabase
      .from("dataset_sources")
      .update({ rows_imported: insertedCount })
      .eq("id", sourceId);

    return { insertedCount, skippedDuplicatesCount };
  },
};
