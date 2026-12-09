import type { MeasurementType, EnergyUnit } from "@/types/database";
import type { MeterMetadataSummary } from "@/types";
import type { BatchReadingInsert } from "@/services/energyDataService";

export const MAX_CSV_ROWS = 5000;
export const MAX_CSV_BYTES = 2 * 1024 * 1024; // 2 MB

export interface CsvParseError {
  row: number; // 1-based CSV file row number
  message: string;
}

export interface CsvParseResult {
  validRows: BatchReadingInsert[];
  errors: CsvParseError[];
  duplicateInFileCount: number;
  totalDataRows: number;
  detectedMeasurementType: MeasurementType;
  detectedUnit: EnergyUnit;
}

/**
 * RFC-4180 aware CSV line splitter supporting quoted fields and commas.
 */
export function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      cells.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

function normalizeHeader(h: string): string {
  return h.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}

function parseTimestamp(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const ms = Date.parse(trimmed);
  if (!Number.isFinite(ms)) return null;
  return new Date(ms).toISOString();
}

function expectedUnitForType(type: MeasurementType): EnergyUnit {
  return type === "power_kw" ? "kW" : "kWh";
}

function normalizeUnit(raw: string): EnergyUnit | null {
  const clean = raw.trim().toLowerCase();
  if (clean === "kwh") return "kWh";
  if (clean === "kw") return "kW";
  return null;
}

function normalizeMeasurementType(raw: string): MeasurementType | null {
  const clean = raw.trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (clean === "hourly_kwh" || clean === "interval_kwh" || clean === "kwh_hourly") {
    return "hourly_kwh";
  }
  if (clean === "power_kw" || clean === "kw" || clean === "instantaneous_kw") {
    return "power_kw";
  }
  if (clean === "cumulative_kwh" || clean === "cumulative" || clean === "total_kwh") {
    return "cumulative_kwh";
  }
  return null;
}

export interface CsvImportOptions {
  defaultMeterId: string;
  defaultMeasurementType: MeasurementType;
  meters: MeterMetadataSummary[];
}

/**
 * Validates and parses a campus electricity reading CSV string.
 * Supports headers:
 *   timestamp (or interval_start), interval_end (optional), value (or reading/kwh/kw),
 *   unit (optional, verified against measurement_type), measurement_type (optional), meter_code (optional)
 */
export function parseEnergyCsv(
  csvText: string,
  options: CsvImportOptions
): CsvParseResult {
  const errors: CsvParseError[] = [];
  const validRows: BatchReadingInsert[] = [];

  if (!csvText || csvText.trim().length === 0) {
    return {
      validRows: [],
      errors: [{ row: 1, message: "CSV file is empty." }],
      duplicateInFileCount: 0,
      totalDataRows: 0,
      detectedMeasurementType: options.defaultMeasurementType,
      detectedUnit: expectedUnitForType(options.defaultMeasurementType),
    };
  }

  const lines = csvText
    .replace(/^\uFEFF/, "") // Strip UTF-8 BOM if present
    .split(/\r\n|\n|\r/)
    .filter((l) => l.trim().length > 0);

  if (lines.length < 2) {
    return {
      validRows: [],
      errors: [{ row: 1, message: "CSV must contain a header row and at least one data row." }],
      duplicateInFileCount: 0,
      totalDataRows: 0,
      detectedMeasurementType: options.defaultMeasurementType,
      detectedUnit: expectedUnitForType(options.defaultMeasurementType),
    };
  }

  const totalDataRows = lines.length - 1;
  if (totalDataRows > MAX_CSV_ROWS) {
    return {
      validRows: [],
      errors: [
        {
          row: 1,
          message: `CSV has ${totalDataRows} rows, exceeding the single-upload limit of ${MAX_CSV_ROWS} rows. Split the file into smaller batches.`,
        },
      ],
      duplicateInFileCount: 0,
      totalDataRows,
      detectedMeasurementType: options.defaultMeasurementType,
      detectedUnit: expectedUnitForType(options.defaultMeasurementType),
    };
  }

  const headers = splitCsvLine(lines[0]).map(normalizeHeader);

  const tsIdx = headers.findIndex((h) =>
    ["timestamp", "datetime", "date_time", "recorded_at", "time"].includes(h)
  );
  const startIdx = headers.findIndex((h) => ["interval_start", "start_time", "from"].includes(h));
  const endIdx = headers.findIndex((h) => ["interval_end", "end_time", "to"].includes(h));
  const valIdx = headers.findIndex((h) =>
    ["value", "reading", "energy", "consumption", "kwh", "kw", "meter_value"].includes(h)
  );
  const unitIdx = headers.findIndex((h) => ["unit", "measurement_unit", "units"].includes(h));
  const typeIdx = headers.findIndex((h) =>
    ["measurement_type", "reading_type", "type"].includes(h)
  );
  const meterIdx = headers.findIndex((h) =>
    ["meter_code", "meter", "meter_id"].includes(h)
  );

  if (tsIdx === -1 && startIdx === -1) {
    errors.push({
      row: 1,
      message: 'Missing required time column: include "timestamp" or "interval_start".',
    });
  }
  if (valIdx === -1) {
    errors.push({
      row: 1,
      message: 'Missing required numeric column: include "value" (or "reading", "kwh", "kw").',
    });
  }

  if (errors.length > 0) {
    return {
      validRows: [],
      errors,
      duplicateInFileCount: 0,
      totalDataRows,
      detectedMeasurementType: options.defaultMeasurementType,
      detectedUnit: expectedUnitForType(options.defaultMeasurementType),
    };
  }

  const meterByCode = new Map<string, MeterMetadataSummary>();
  const meterById = new Map<string, MeterMetadataSummary>();
  options.meters.forEach((m) => {
    meterByCode.set(m.meterCode.toLowerCase(), m);
    meterById.set(m.id, m);
  });

  const seenKeys = new Set<string>();
  let duplicateInFileCount = 0;

  for (let i = 1; i < lines.length; i++) {
    const rowNum = i + 1;
    const cols = splitCsvLine(lines[i]);

    // Resolve meter
    let targetMeter: MeterMetadataSummary | undefined;
    if (meterIdx !== -1 && cols[meterIdx]) {
      const code = cols[meterIdx].trim().toLowerCase();
      targetMeter = meterByCode.get(code) || meterById.get(cols[meterIdx].trim());
      if (!targetMeter) {
        errors.push({
          row: rowNum,
          message: `Unknown meter_code "${cols[meterIdx]}". Create this campus meter before importing.`,
        });
        continue;
      }
    } else {
      targetMeter = meterById.get(options.defaultMeterId);
      if (!targetMeter) {
        errors.push({
          row: rowNum,
          message: "No target campus meter selected.",
        });
        continue;
      }
    }

    // Resolve measurement type (disallow mixing incompatible measurement types into a meter!)
    let measurementType = options.defaultMeasurementType;
    if (typeIdx !== -1 && cols[typeIdx]) {
      const parsedType = normalizeMeasurementType(cols[typeIdx]);
      if (!parsedType) {
        errors.push({
          row: rowNum,
          message: `Invalid measurement_type "${cols[typeIdx]}". Use hourly_kwh, power_kw, or cumulative_kwh.`,
        });
        continue;
      }
      measurementType = parsedType;
    }

    if (measurementType !== targetMeter.measurementType) {
      errors.push({
        row: rowNum,
        message: `Measurement type "${measurementType}" does not match meter "${targetMeter.meterCode}" (${targetMeter.measurementType}). Do not mix measurement types on the same meter.`,
      });
      continue;
    }

    // Validate unit
    const expectedUnit = expectedUnitForType(measurementType);
    if (unitIdx !== -1 && cols[unitIdx]) {
      const parsedUnit = normalizeUnit(cols[unitIdx]);
      if (!parsedUnit) {
        errors.push({
          row: rowNum,
          message: `Unsupported unit "${cols[unitIdx]}". Expected "${expectedUnit}".`,
        });
        continue;
      }
      if (parsedUnit !== expectedUnit) {
        errors.push({
          row: rowNum,
          message: `Unit mismatch: got "${parsedUnit}", expected "${expectedUnit}" for ${measurementType}.`,
        });
        continue;
      }
    }

    // Validate timestamps & interval bounds
    const tsIso = tsIdx !== -1 ? parseTimestamp(cols[tsIdx] || "") : null;
    const startIso = startIdx !== -1 ? parseTimestamp(cols[startIdx] || "") : null;
    const endIso = endIdx !== -1 ? parseTimestamp(cols[endIdx] || "") : null;

    const primaryTs = tsIso || startIso;
    if (!primaryTs) {
      errors.push({
        row: rowNum,
        message: "Invalid or empty timestamp. Use ISO-8601 (e.g. 2026-12-01T10:00:00+05:30).",
      });
      continue;
    }

    let resolvedStart = startIso;
    let resolvedEnd = endIso;
    if (measurementType === "hourly_kwh") {
      if (!resolvedStart) resolvedStart = primaryTs;
      if (!resolvedEnd) {
        resolvedEnd = new Date(Date.parse(resolvedStart) + 3600 * 1000).toISOString();
      }
    }

    if (resolvedStart && resolvedEnd && Date.parse(resolvedEnd) < Date.parse(resolvedStart)) {
      errors.push({
        row: rowNum,
        message: "interval_end cannot be earlier than interval_start.",
      });
      continue;
    }

    // Validate numeric reading value
    const rawVal = cols[valIdx] ?? "";
    if (rawVal === "" || rawVal.toLowerCase() === "nan" || rawVal.toLowerCase() === "null") {
      errors.push({
        row: rowNum,
        message: "Missing reading value (blank values are skipped cleanly; zero-filling is disallowed).",
      });
      continue;
    }
    const numVal = Number(rawVal);
    if (!Number.isFinite(numVal) || numVal < 0) {
      errors.push({
        row: rowNum,
        message: `Invalid numeric reading "${rawVal}". Must be >= 0.`,
      });
      continue;
    }

    // Deduplicate inside CSV file
    const dedupKey = `${targetMeter.id}::${measurementType}::${primaryTs}`;
    if (seenKeys.has(dedupKey)) {
      duplicateInFileCount++;
      continue;
    }
    seenKeys.add(dedupKey);

    validRows.push({
      meterId: targetMeter.id,
      classroomId: targetMeter.classroomId,
      measurementType,
      timestamp: primaryTs,
      intervalStart: resolvedStart,
      intervalEnd: resolvedEnd,
      value: numVal,
      unit: expectedUnit,
    });
  }

  return {
    validRows,
    errors,
    duplicateInFileCount,
    totalDataRows,
    detectedMeasurementType: options.defaultMeasurementType,
    detectedUnit: expectedUnitForType(options.defaultMeasurementType),
  };
}
