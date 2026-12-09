import type {
  EnergyReadingRecord,
  MeterMetadataSummary,
  OccupancyLogRecord,
  StatisticalAnomaly,
} from "@/types";
import type { EnergyUnit, MeasurementType } from "@/types/database";

export const MIN_BASELINE_SAMPLES = 7;

export interface HourlyBaselineBucket {
  hour: number; // 0..23 in meter local timezone
  hourLabel: string; // e.g. "14:00"
  sampleCount: number;
  median: number;
  q1: number;
  q3: number;
  iqr: number;
  upperFence: number;
  lowerFence: number;
  min: number;
  max: number;
  hasSufficientSamples: boolean;
}

export interface IdleEnergyReport {
  available: boolean;
  overlappingReadingsCount: number;
  vacantIntervalsCount: number;
  idleEnergyTotal: number | null;
  unit: EnergyUnit | null;
  reason: string;
}

export interface StatisticalAnalysisResult {
  meterId: string;
  buildingName: string;
  timezone: string;
  measurementType: MeasurementType | null;
  unit: EnergyUnit | null;
  totalReadings: number;
  periodStart: string | null;
  periodEnd: string | null;
  totalConsumption: number | null; // only meaningful for hourly_kwh; null for cumulative/power_kw
  averageValue: number | null;
  medianValue: number | null;
  peakValue: number | null;
  peakTimestamp: string | null;
  baselineByHour: HourlyBaselineBucket[];
  anomalies: StatisticalAnomaly[];
  dailySeries: Array<{
    date: string;
    totalOrAvg: number;
    baselineMedian: number;
    readingCount: number;
  }>;
  idleReport: IdleEnergyReport;
  methodologyNote: string;
}

/**
 * Exact linear-interpolated percentile on a pre-sorted ascending numeric array.
 */
export function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  const frac = idx - lo;
  return sorted[lo] * (1 - frac) + sorted[hi] * frac;
}

export function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

/**
 * Extract local hour (0..23), YYYY-MM-DD date string, and readable label in the meter's local IANA timezone.
 */
export function getLocalTimeParts(
  isoTs: string,
  timeZone: string
): { hour: number; dateKey: string; dayLabel: string } {
  const date = new Date(isoTs);
  let safeTz = timeZone || "UTC";
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: safeTz }).format(date);
  } catch {
    safeTz = "UTC";
  }

  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: safeTz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hour12: false,
    weekday: "short",
  });

  const parts = fmt.formatToParts(date);
  const map: Record<string, string> = {};
  parts.forEach((p) => {
    map[p.type] = p.value;
  });

  const rawHour = Number(map.hour ?? "0");
  const hour = rawHour === 24 ? 0 : rawHour;
  const dateKey = `${map.year}-${map.month}-${map.day}`;
  const dayLabel = `${map.weekday || ""} ${dateKey} ${String(hour).padStart(2, "0")}:00`;

  return { hour, dateKey, dayLabel: dayLabel.trim() };
}

/**
 * Finds an occupancy log overlapping a reading's [intervalStart, intervalEnd] (or timestamp point).
 * Only matches logs belonging to the same classroomId when specified.
 */
export function findOverlappingOccupancy(
  reading: EnergyReadingRecord,
  occupancyLogs: OccupancyLogRecord[]
): OccupancyLogRecord | null {
  if (occupancyLogs.length === 0) return null;

  const rStart = Date.parse(reading.intervalStart || reading.timestamp);
  const rEnd = Date.parse(
    reading.intervalEnd ||
      (reading.measurementType === "hourly_kwh"
        ? new Date(rStart + 3600 * 1000).toISOString()
        : reading.timestamp)
  );
  if (!Number.isFinite(rStart) || !Number.isFinite(rEnd)) return null;

  for (const log of occupancyLogs) {
    if (reading.classroomId && log.classroomId && reading.classroomId !== log.classroomId) {
      continue;
    }
    const lStart = Date.parse(log.intervalStart);
    const lEnd = Date.parse(log.intervalEnd);
    if (!Number.isFinite(lStart) || !Number.isFinite(lEnd)) continue;

    // Interval overlap condition: A.start < B.end AND A.end > B.start (or exact timestamp inside occupancy window)
    const overlaps =
      rStart === rEnd ? rStart >= lStart && rStart < lEnd : rStart < lEnd && rEnd > lStart;
    if (overlaps) return log;
  }

  return null;
}

/**
 * Runs transparent Median + IQR statistical anomaly detection on measured readings of ONE measurement type.
 * Never mixes hourly_kwh, power_kw, and cumulative_kwh.
 */
export function analyzeMeterReadings(
  meter: MeterMetadataSummary,
  readings: EnergyReadingRecord[],
  occupancyLogs: OccupancyLogRecord[] = []
): StatisticalAnalysisResult {
  // Enforce single measurement type matching the meter
  const compatible = readings
    .filter((r) => r.measurementType === meter.measurementType && Number.isFinite(r.value))
    .sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));

  const tz = meter.timezone || "UTC";

  if (compatible.length === 0) {
    return {
      meterId: meter.id,
      buildingName: meter.buildingName,
      timezone: tz,
      measurementType: meter.measurementType,
      unit: meter.unit,
      totalReadings: 0,
      periodStart: null,
      periodEnd: null,
      totalConsumption: null,
      averageValue: null,
      medianValue: null,
      peakValue: null,
      peakTimestamp: null,
      baselineByHour: [],
      anomalies: [],
      dailySeries: [],
      idleReport: {
        available: false,
        overlappingReadingsCount: 0,
        vacantIntervalsCount: 0,
        idleEnergyTotal: null,
        unit: null,
        reason: "No measured readings available yet for this meter.",
      },
      methodologyNote: `Statistical Baseline: Historical Median + 1.5×IQR (min ${MIN_BASELINE_SAMPLES} samples per local hour in ${tz}).`,
    };
  }

  // Group readings by local hour-of-day (0..23)
  const hourBuckets = new Map<number, number[]>();
  const dailyMap = new Map<string, { values: number[]; hours: number[] }>();
  const allValues: number[] = [];

  let peakVal = -Infinity;
  let peakTs = compatible[0].timestamp;

  const parsedEntries = compatible.map((r) => {
    const local = getLocalTimeParts(r.timestamp, tz);
    allValues.push(r.value);
    if (r.value > peakVal) {
      peakVal = r.value;
      peakTs = r.timestamp;
    }

    const hList = hourBuckets.get(local.hour) || [];
    hList.push(r.value);
    hourBuckets.set(local.hour, hList);

    const dEntry = dailyMap.get(local.dateKey) || { values: [], hours: [] };
    dEntry.values.push(r.value);
    dEntry.hours.push(local.hour);
    dailyMap.set(local.dateKey, dEntry);

    return { reading: r, local };
  });

  const sortedAll = [...allValues].sort((a, b) => a - b);
  const sumAll = allValues.reduce((s, v) => s + v, 0);

  const baselineByHour: HourlyBaselineBucket[] = [];
  const bucketMap = new Map<number, HourlyBaselineBucket>();

  for (let hour = 0; hour < 24; hour++) {
    const vals = hourBuckets.get(hour) || [];
    if (vals.length === 0) continue;
    const sorted = [...vals].sort((a, b) => a - b);
    const q1 = percentile(sorted, 0.25);
    const median = percentile(sorted, 0.5);
    const q3 = percentile(sorted, 0.75);
    const iqr = Math.max(0, q3 - q1);
    const hasSufficientSamples = vals.length >= MIN_BASELINE_SAMPLES;
    // When IQR is 0 in flat regimes, guard against false zero-width triggers by requiring small buffer
    const effectiveSpread = iqr > 0.001 ? 1.5 * iqr : Math.max(median * 0.25, 0.5);
    const upperFence = q3 + effectiveSpread;
    const lowerFence = Math.max(0, q1 - effectiveSpread);

    const bucket: HourlyBaselineBucket = {
      hour,
      hourLabel: `${String(hour).padStart(2, "0")}:00`,
      sampleCount: vals.length,
      median: round2(median),
      q1: round2(q1),
      q3: round2(q3),
      iqr: round2(iqr),
      upperFence: round2(upperFence),
      lowerFence: round2(lowerFence),
      min: round2(sorted[0]),
      max: round2(sorted[sorted.length - 1]),
      hasSufficientSamples,
    };
    baselineByHour.push(bucket);
    bucketMap.set(hour, bucket);
  }

  // Flag explainable anomalies + check overlapping occupancy logs
  const anomalies: StatisticalAnomaly[] = [];
  let overlappingReadingsCount = 0;
  let vacantIntervalsCount = 0;
  let idleEnergyTotal = 0;

  for (const { reading, local } of parsedEntries) {
    const occ = findOverlappingOccupancy(reading, occupancyLogs);
    if (occ) {
      overlappingReadingsCount++;
      if (occ.occupantsCount === 0 || occ.occupancyStatus === "vacant") {
        vacantIntervalsCount++;
        if (reading.measurementType === "hourly_kwh") {
          idleEnergyTotal += reading.value;
        }
      }
    }

    const bucket = bucketMap.get(local.hour);
    if (!bucket || !bucket.hasSufficientSamples) continue;

    if (reading.value > bucket.upperFence) {
      const overBy = round2(reading.value - bucket.upperFence);
      const pctAboveMed =
        bucket.median > 0 ? Math.round(((reading.value - bucket.median) / bucket.median) * 100) : 0;
      const severity = reading.value > bucket.q3 + Math.max(bucket.iqr * 3, bucket.median * 0.6)
        ? "critical"
        : "warning";

      anomalies.push({
        id: `anom-${reading.id}`,
        meterId: meter.id,
        buildingName: meter.buildingName,
        classroomId: reading.classroomId,
        timestamp: reading.timestamp,
        localHour: local.hour,
        localDayLabel: local.dayLabel,
        timezone: tz,
        measuredValue: round2(reading.value),
        unit: reading.unit,
        measurementType: reading.measurementType,
        historicalMedian: bucket.median,
        q1: bucket.q1,
        q3: bucket.q3,
        iqr: bucket.iqr,
        upperFence: bucket.upperFence,
        lowerFence: bucket.lowerFence,
        sampleCount: bucket.sampleCount,
        direction: "high",
        severity,
        explanation:
          `Measured ${round2(reading.value)} ${reading.unit} at ${local.dayLabel} (${tz}) exceeded the historical ${String(local.hour).padStart(2, "0")}:00 Q3 + 1.5×IQR fence (${bucket.upperFence} ${reading.unit}) by +${overBy} ${reading.unit} (+${pctAboveMed}% vs median ${bucket.median} ${reading.unit}, n=${bucket.sampleCount}).` +
          (occ && (occ.occupantsCount === 0 || occ.occupancyStatus === "vacant")
            ? ` Logged occupancy during this interval was 0 (${occ.scheduleLabel || "vacant"}).`
            : ""),
        overlappingOccupancy: occ,
      });
    } else if (bucket.lowerFence > 0 && reading.value < bucket.lowerFence) {
      anomalies.push({
        id: `anom-${reading.id}`,
        meterId: meter.id,
        buildingName: meter.buildingName,
        classroomId: reading.classroomId,
        timestamp: reading.timestamp,
        localHour: local.hour,
        localDayLabel: local.dayLabel,
        timezone: tz,
        measuredValue: round2(reading.value),
        unit: reading.unit,
        measurementType: reading.measurementType,
        historicalMedian: bucket.median,
        q1: bucket.q1,
        q3: bucket.q3,
        iqr: bucket.iqr,
        upperFence: bucket.upperFence,
        lowerFence: bucket.lowerFence,
        sampleCount: bucket.sampleCount,
        direction: "low",
        severity: "warning",
        explanation: `Measured ${round2(reading.value)} ${reading.unit} at ${local.dayLabel} (${tz}) fell below the historical ${String(local.hour).padStart(2, "0")}:00 Q1 − 1.5×IQR lower fence (${bucket.lowerFence} ${reading.unit}; median ${bucket.median} ${reading.unit}, n=${bucket.sampleCount}). Possible meter drop or unscheduled outage.`,
        overlappingOccupancy: occ,
      });
    }
  }

  // Sort anomalies highest excess / most recent first
  anomalies.sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));

  // Build daily rollup series (sums for hourly_kwh, averages for power_kw)
  const dailySeries = Array.from(dailyMap.entries())
    .sort(([d1], [d2]) => d1.localeCompare(d2))
    .map(([date, info]) => {
      const rawMetric =
        meter.measurementType === "hourly_kwh"
          ? info.values.reduce((s, v) => s + v, 0)
          : info.values.reduce((s, v) => s + v, 0) / Math.max(info.values.length, 1);
      const baselineEst =
        meter.measurementType === "hourly_kwh"
          ? info.hours.reduce((s, h) => s + (bucketMap.get(h)?.median ?? 0), 0)
          : info.hours.reduce((s, h) => s + (bucketMap.get(h)?.median ?? 0), 0) /
            Math.max(info.hours.length, 1);

      return {
        date,
        totalOrAvg: round2(rawMetric),
        baselineMedian: round2(baselineEst),
        readingCount: info.values.length,
      };
    });

  const idleReport: IdleEnergyReport =
    overlappingReadingsCount === 0
      ? {
          available: false,
          overlappingReadingsCount: 0,
          vacantIntervalsCount: 0,
          idleEnergyTotal: null,
          unit: null,
          reason:
            "No occupancy logs overlap this meter's measurement intervals. Idle energy cannot be calculated without occupancy records.",
        }
      : {
          available: meter.measurementType === "hourly_kwh",
          overlappingReadingsCount,
          vacantIntervalsCount,
          idleEnergyTotal:
            meter.measurementType === "hourly_kwh" ? round2(idleEnergyTotal) : null,
          unit: meter.measurementType === "hourly_kwh" ? "kWh" : meter.unit,
          reason:
            meter.measurementType === "hourly_kwh"
              ? `Calculated strictly across ${vacantIntervalsCount} logged completely vacant (0-occupant) interval${vacantIntervalsCount === 1 ? "" : "s"} (${overlappingReadingsCount} total intervals matched with occupancy logs; low-occupancy partial headcount is not modeled).`
              : `Matched ${overlappingReadingsCount} intervals with occupancy logs; idle energy kWh summation applies only to hourly_kwh interval meters.`,
        };

  return {
    meterId: meter.id,
    buildingName: meter.buildingName,
    timezone: tz,
    measurementType: meter.measurementType,
    unit: meter.unit,
    totalReadings: compatible.length,
    periodStart: compatible[0].timestamp,
    periodEnd: compatible[compatible.length - 1].timestamp,
    totalConsumption: meter.measurementType === "hourly_kwh" ? round2(sumAll) : null,
    averageValue: round2(sumAll / compatible.length),
    medianValue: round2(percentile(sortedAll, 0.5)),
    peakValue: round2(peakVal),
    peakTimestamp: peakTs,
    baselineByHour,
    anomalies,
    dailySeries,
    idleReport,
    methodologyNote: `Statistical Baseline: Historical Median + 1.5×IQR grouped by local hour-of-day (${tz}), minimum n=${MIN_BASELINE_SAMPLES} readings per hour.`,
  };
}
