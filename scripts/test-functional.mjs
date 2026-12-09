#!/usr/bin/env node
import assert from "node:assert/strict";
import path from "node:path";
import fs from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const ts = require(path.resolve("frontend/node_modules/typescript"));

const tmpOut = path.resolve(
  "C:/Users/acer/.gemini/antigravity/brain/39b29e61-f5bf-4e32-b929-550f55012f9c/scratch/test_bundle"
);
fs.mkdirSync(tmpOut, { recursive: true });

for (const file of ["statisticalAnalyticsService.ts", "csvImportService.ts"]) {
  const src = fs.readFileSync(path.resolve("frontend/src/services", file), "utf8");
  const out = ts.transpileModule(src, {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
      importsNotUsedAsValues: ts.ImportsNotUsedAsValues.Remove,
    },
  });
  fs.writeFileSync(path.join(tmpOut, file.replace(".ts", ".mjs")), out.outputText, "utf8");
}

const { analyzeMeterReadings, getLocalTimeParts, MIN_BASELINE_SAMPLES } = await import(
  "file:///" + path.join(tmpOut, "statisticalAnalyticsService.mjs").replace(/\\/g, "/")
);
const { parseEnergyCsv } = await import(
  "file:///" + path.join(tmpOut, "csvImportService.mjs").replace(/\\/g, "/")
);

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log(`PASS: ${name}`);
}

const sampleMeter = {
  id: "meter-1",
  organizationId: "org-1",
  datasetSourceId: null,
  classroomId: "room-101",
  isReference: false,
  originalBuildingId: null,
  meterCode: "SUB-101",
  buildingName: "Main Block",
  primarySpaceUse: "Lecture Hall",
  timezone: "America/Chicago",
  measurementType: "hourly_kwh",
  unit: "kWh",
  areaSqm: 200,
  floorsCount: 1,
  metadata: {},
};

// 1. Timezone hour-of-day extraction test
test("getLocalTimeParts respects IANA local timezone (America/Chicago CDT = UTC-5)", () => {
  const parts = getLocalTimeParts("2014-05-01T05:00:00.000Z", "America/Chicago");
  assert.equal(parts.hour, 0);
  assert.equal(parts.dateKey, "2014-05-01");
});

// 2. Minimum sample requirement enforcement (< 7 samples -> no anomalies)
test("analyzeMeterReadings enforces minimum baseline sample size (n=7)", () => {
  const readings = Array.from({ length: MIN_BASELINE_SAMPLES - 1 }, (_, i) => ({
    id: `r-${i}`,
    organizationId: "org-1",
    datasetSourceId: null,
    meterId: "meter-1",
    classroomId: "room-101",
    originalBuildingId: null,
    sourceType: "csv_import",
    sourceName: "CSV",
    sourceReference: "test.csv",
    isHistorical: true,
    measurementType: "hourly_kwh",
    timestamp: `2026-12-0${i + 1}T15:00:00.000Z`, // 09:00 America/Chicago
    intervalStart: `2026-12-0${i + 1}T15:00:00.000Z`,
    intervalEnd: `2026-12-0${i + 1}T16:00:00.000Z`,
    value: i === 5 ? 999 : 20,
    unit: "kWh",
    importTimestamp: "2026-12-08T00:00:00.000Z",
  }));

  const res = analyzeMeterReadings(sampleMeter, readings, []);
  assert.equal(res.baselineByHour[0].hasSufficientSamples, false);
  assert.equal(res.anomalies.length, 0);
});

// 3. Historical Median + IQR anomaly detection & explanation string
test("analyzeMeterReadings detects Q3 + 1.5*IQR outlier with clear explanation", () => {
  const vals = [20, 22, 21, 23, 24, 21, 22, 23, 20, 85];
  const readings = vals.map((v, i) => ({
    id: `r-${i}`,
    organizationId: "org-1",
    datasetSourceId: null,
    meterId: "meter-1",
    classroomId: "room-101",
    originalBuildingId: null,
    sourceType: "csv_import",
    sourceName: "CSV",
    sourceReference: "test.csv",
    isHistorical: true,
    measurementType: "hourly_kwh",
    timestamp: `2026-11-${String(i + 10).padStart(2, "0")}T16:00:00.000Z`, // 10:00 CST (Nov standard)
    intervalStart: `2026-11-${String(i + 10).padStart(2, "0")}T16:00:00.000Z`,
    intervalEnd: `2026-11-${String(i + 10).padStart(2, "0")}T17:00:00.000Z`,
    value: v,
    unit: "kWh",
    importTimestamp: "2026-12-08T00:00:00.000Z",
  }));

  const res = analyzeMeterReadings(sampleMeter, readings, []);
  assert.equal(res.anomalies.length, 1);
  assert.equal(res.anomalies[0].measuredValue, 85);
  assert.equal(res.anomalies[0].localHour, 10);
  assert.match(res.anomalies[0].explanation, /Q3 \+ 1\.5×IQR/);
  assert.match(res.anomalies[0].explanation, /America\/Chicago/);
});

// 4. Measurement type isolation (never mixes power_kw into hourly_kwh)
test("analyzeMeterReadings refuses to mix power_kw into hourly_kwh calculations", () => {
  const readings = [
    {
      id: "r-kwh",
      organizationId: "org-1",
      datasetSourceId: null,
      meterId: "meter-1",
      classroomId: "room-101",
      originalBuildingId: null,
      sourceType: "manual_entry",
      sourceName: "Manual",
      sourceReference: "manual",
      isHistorical: true,
      measurementType: "hourly_kwh",
      timestamp: "2026-12-01T10:00:00Z",
      intervalStart: "2026-12-01T10:00:00Z",
      intervalEnd: "2026-12-01T11:00:00Z",
      value: 15,
      unit: "kWh",
      importTimestamp: "2026-12-08T00:00:00Z",
    },
    {
      id: "r-kw",
      organizationId: "org-1",
      datasetSourceId: null,
      meterId: "meter-1",
      classroomId: "room-101",
      originalBuildingId: null,
      sourceType: "manual_entry",
      sourceName: "Manual",
      sourceReference: "manual",
      isHistorical: true,
      measurementType: "power_kw",
      timestamp: "2026-12-01T11:00:00Z",
      intervalStart: null,
      intervalEnd: null,
      value: 500,
      unit: "kW",
      importTimestamp: "2026-12-08T00:00:00Z",
    },
  ];
  const res = analyzeMeterReadings(sampleMeter, readings, []);
  assert.equal(res.totalReadings, 1);
  assert.equal(res.totalConsumption, 15);
});

// 5. Occupancy-gated idle energy metrics
test("Idle energy is unavailable without occupancy logs, and exact when overlapping vacant logs exist", () => {
  const readings = [
    {
      id: "r-1",
      organizationId: "org-1",
      datasetSourceId: null,
      meterId: "meter-1",
      classroomId: "room-101",
      originalBuildingId: null,
      sourceType: "manual_entry",
      sourceName: "Manual",
      sourceReference: "manual",
      isHistorical: true,
      measurementType: "hourly_kwh",
      timestamp: "2026-12-01T20:00:00Z",
      intervalStart: "2026-12-01T20:00:00Z",
      intervalEnd: "2026-12-01T21:00:00Z",
      value: 12.5,
      unit: "kWh",
      importTimestamp: "2026-12-08T00:00:00Z",
    },
    {
      id: "r-2",
      organizationId: "org-1",
      datasetSourceId: null,
      meterId: "meter-1",
      classroomId: "room-101",
      originalBuildingId: null,
      sourceType: "manual_entry",
      sourceName: "Manual",
      sourceReference: "manual",
      isHistorical: true,
      measurementType: "hourly_kwh",
      timestamp: "2026-12-01T10:00:00Z",
      intervalStart: "2026-12-01T10:00:00Z",
      intervalEnd: "2026-12-01T11:00:00Z",
      value: 30,
      unit: "kWh",
      importTimestamp: "2026-12-08T00:00:00Z",
    },
  ];

  const noOcc = analyzeMeterReadings(sampleMeter, readings, []);
  assert.equal(noOcc.idleReport.available, false);
  assert.equal(noOcc.idleReport.idleEnergyTotal, null);

  const occLogs = [
    {
      id: "occ-1",
      organizationId: "org-1",
      classroomId: "room-101",
      buildingName: "Main Block",
      intervalStart: "2026-12-01T20:00:00Z",
      intervalEnd: "2026-12-01T22:00:00Z",
      occupantsCount: 0,
      capacitySnapshot: 60,
      occupancyStatus: "vacant",
      scheduleLabel: "Night Closed",
      sourceType: "timetable",
      sourceReference: null,
      importTimestamp: "2026-12-08T00:00:00Z",
    },
    {
      id: "occ-2",
      organizationId: "org-1",
      classroomId: "room-101",
      buildingName: "Main Block",
      intervalStart: "2026-12-01T09:00:00Z",
      intervalEnd: "2026-12-01T12:00:00Z",
      occupantsCount: 42,
      capacitySnapshot: 60,
      occupancyStatus: "occupied",
      scheduleLabel: "Lecture",
      sourceType: "timetable",
      sourceReference: null,
      importTimestamp: "2026-12-08T00:00:00Z",
    },
  ];

  const withOcc = analyzeMeterReadings(sampleMeter, readings, occLogs);
  assert.equal(withOcc.idleReport.available, true);
  assert.equal(withOcc.idleReport.vacantIntervalsCount, 1);
  assert.equal(withOcc.idleReport.idleEnergyTotal, 12.5);
});

// 6. CSV parser validation & duplicate checks
test("parseEnergyCsv validates units, measurement types, missing cells, negatives, and in-file duplicates", () => {
  const csv = [
    "timestamp,interval_end,value,unit,measurement_type,meter_code",
    "2026-12-01T09:00:00Z,2026-12-01T10:00:00Z,14.5,kWh,hourly_kwh,SUB-101",
    "2026-12-01T09:00:00Z,2026-12-01T10:00:00Z,14.5,kWh,hourly_kwh,SUB-101", // duplicate in file
    "2026-12-01T10:00:00Z,2026-12-01T11:00:00Z,12.0,kW,hourly_kwh,SUB-101", // unit mismatch
    "2026-12-01T11:00:00Z,2026-12-01T12:00:00Z,,kWh,hourly_kwh,SUB-101", // blank reading (must reject)
    "2026-12-01T12:00:00Z,2026-12-01T13:00:00Z,-5,kWh,hourly_kwh,SUB-101", // negative
    "2026-12-01T13:00:00Z,2026-12-01T14:00:00Z,22,kWh,power_kw,SUB-101", // type mismatch with meter
  ].join("\n");

  const parsed = parseEnergyCsv(csv, {
    defaultMeterId: "meter-1",
    defaultMeasurementType: "hourly_kwh",
    meters: [sampleMeter],
  });

  assert.equal(parsed.validRows.length, 1);
  assert.equal(parsed.duplicateInFileCount, 1);
  assert.equal(parsed.errors.length, 4);
});

// 7. CSV row limit check
test("parseEnergyCsv enforces row limit > 5000", () => {
  const rows = ["timestamp,value"];
  for (let i = 0; i < 5001; i++) {
    rows.push(`2026-01-01T00:00:00Z,10`);
  }
  const parsed = parseEnergyCsv(rows.join("\n"), {
    defaultMeterId: "meter-1",
    defaultMeasurementType: "hourly_kwh",
    meters: [sampleMeter],
  });
  assert.equal(parsed.validRows.length, 0);
  assert.match(parsed.errors[0].message, /5000/);
});

console.log(`\nALL ${passed} FUNCTIONAL TESTS PASSED.`);
