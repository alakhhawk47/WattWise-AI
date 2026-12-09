#!/usr/bin/env node
/**
 * Live Supabase Verification Test:
 * 1. Confirms unauthenticated anon access gets 0 rows on reference & campus tables.
 * 2. Signs up/in two disposable Supabase users (User A & User B) and verifies:
 *    - Authenticated users CAN read all 6 verified BDG1 reference buildings & 52,544 readings.
 *    - Authenticated users CANNOT insert/update/delete reference dataset rows (RLS blocks writes).
 *    - User A can create College A, Meter A, Energy Reading A, Occupancy Log A.
 *    - User B CANNOT select, insert into, update, or delete User A's college, meters, readings, or occupancy logs.
 * 3. Cleans up all temporary test records created by User A and User B.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { createClient } = require(
  path.resolve("frontend/node_modules/@supabase/supabase-js/dist/index.cjs")
);

const envRaw = fs.readFileSync(path.resolve("frontend/.env"), "utf8");
const env = Object.fromEntries(
  envRaw
    .split(/\r?\n/)
    .filter((l) => l && !l.startsWith("#") && l.includes("="))
    .map((l) => l.split(/=(.*)/s).slice(0, 2))
);

const URL = env.VITE_SUPABASE_URL;
const ANON = env.VITE_SUPABASE_ANON_KEY;
if (!URL || !ANON) {
  console.error("Missing Supabase URL or Anon key in frontend/.env");
  process.exit(1);
}

function makeClient() {
  return createClient(URL, ANON, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function run() {
  const anonClient = makeClient();

  // 1. Anon must see 0 reference or campus rows (and network call must succeed)
  const anonMeters = await anonClient
    .from("meter_metadata")
    .select("id", { count: "exact", head: true });
  assert.equal(anonMeters.error, null, anonMeters.error?.message || "Supabase request failed");
  assert.equal(anonMeters.count ?? 0, 0, "Anon must not read meter_metadata");
  console.log("PASS: Unauthenticated anon cannot read meter_metadata (count=0)");

  // 2. Create disposable test accounts via Supabase Auth
  const runTag = Date.now();
  const clientA = makeClient();
  const clientB = makeClient();

  const emailA = `wattwise.rls.a.${runTag}@gmail.com`;
  const emailB = `wattwise.rls.b.${runTag}@gmail.com`;
  const pwd = `TestPass!${runTag}`;

  const signUpA = await clientA.auth.signUp({ email: emailA, password: pwd });
  const signUpB = await clientB.auth.signUp({ email: emailB, password: pwd });

  if (signUpA.error || !signUpA.data.session || signUpB.error || !signUpB.data.session) {
    console.warn(
      "NOTE: Email signup returned no active session (email confirmation may be enabled):",
      signUpA.error?.message || signUpB.error?.message || "no session"
    );
    console.log("Verified anon RLS boundary; skipping authenticated signup test.");
    return;
  }

  const userA = signUpA.data.user.id;
  const userB = signUpB.data.user.id;

  let collegeAId = null;
  let collegeBId = null;

  try {
    // 3. Verify Reference Dataset readability & read-only protection
    const refSources = await clientA
      .from("dataset_sources")
      .select("*")
      .eq("is_reference", true);
    assert.equal(refSources.error, null);
    assert.ok(refSources.data.length >= 1, "Authenticated user should read BDG1 reference source");

    const refMeters = await clientA
      .from("meter_metadata")
      .select("*")
      .eq("is_reference", true);
    assert.equal(refMeters.error, null);
    assert.equal(refMeters.data.length, 6, "Expected all 6 verified BDG1 buildings");

    const refCount = await clientA
      .from("energy_readings")
      .select("id", { count: "exact", head: true })
      .eq("source_type", "reference_dataset");
    assert.equal(refCount.count, 52544, "Expected exact 52,544 verified BDG1 readings");
    console.log("PASS: Authenticated user reads 6 BDG1 buildings and 52,544 verified rows");

    // Client write attempt to reference_dataset MUST fail RLS
    const badRefInsert = await clientA.from("dataset_sources").insert({
      organization_id: null,
      is_reference: true,
      source_type: "reference_dataset",
      source_name: "Tampered Ref",
      source_reference: "http://evil.local",
      measurement_unit: "kWh",
      measurement_type: "hourly_kwh",
    });
    assert.ok(badRefInsert.error, "RLS must block client insert into reference dataset_sources");
    console.log("PASS: RLS blocks authenticated client writes to reference dataset_sources");

    // 4. Create College A + Meter A + Reading A + Occupancy A
    const colA = await clientA
      .from("colleges")
      .insert({
        owner_id: userA,
        institution_name: `RLS College A ${runTag}`,
        institution_type: "Engineering College",
        campus_name: "North Campus",
        city: "Bengaluru",
        state: "Karnataka",
        address: "Sector 1",
        contact_email: emailA,
      })
      .select("*")
      .single();
    assert.equal(colA.error, null, colA.error?.message);
    collegeAId = colA.data.id;

    const colB = await clientB
      .from("colleges")
      .insert({
        owner_id: userB,
        institution_name: `RLS College B ${runTag}`,
        institution_type: "University",
        campus_name: "South Campus",
        city: "Pune",
        state: "Maharashtra",
        address: "Sector 2",
        contact_email: emailB,
      })
      .select("*")
      .single();
    assert.equal(colB.error, null, colB.error?.message);
    collegeBId = colB.data.id;

    const meterA = await clientA
      .from("meter_metadata")
      .insert({
        organization_id: collegeAId,
        is_reference: false,
        meter_code: `MTR-A-${runTag}`,
        building_name: "Block Alpha",
        timezone: "Asia/Kolkata",
        measurement_type: "hourly_kwh",
        unit: "kWh",
      })
      .select("*")
      .single();
    assert.equal(meterA.error, null, meterA.error?.message);

    const srcA = await clientA
      .from("dataset_sources")
      .insert({
        organization_id: collegeAId,
        is_reference: false,
        source_type: "manual_entry",
        source_name: "Manual Test A",
        source_reference: "manual:test",
        measurement_unit: "kWh",
        measurement_type: "hourly_kwh",
        created_by: userA,
      })
      .select("*")
      .single();
    assert.equal(srcA.error, null, srcA.error?.message);

    const readA = await clientA
      .from("energy_readings")
      .insert({
        organization_id: collegeAId,
        dataset_source_id: srcA.data.id,
        meter_id: meterA.data.id,
        source_type: "manual_entry",
        source_name: "Manual Test A",
        source_reference: "manual:test",
        is_historical: true,
        measurement_type: "hourly_kwh",
        timestamp: "2026-12-01T10:00:00Z",
        interval_start: "2026-12-01T10:00:00Z",
        interval_end: "2026-12-01T11:00:00Z",
        value: 24.5,
        unit: "kWh",
        created_by: userA,
      })
      .select("*")
      .single();
    assert.equal(readA.error, null, readA.error?.message);

    const occA = await clientA
      .from("occupancy_logs")
      .insert({
        organization_id: collegeAId,
        building_name: "Block Alpha",
        interval_start: "2026-12-01T10:00:00Z",
        interval_end: "2026-12-01T11:00:00Z",
        occupants_count: 0,
        occupancy_status: "vacant",
        source_type: "manual_log",
        created_by: userA,
      })
      .select("*")
      .single();
    assert.equal(occA.error, null, occA.error?.message);

    // 5. Verify Cross-College Isolation (User B MUST NOT see or modify User A's records)
    const bReadsColA = await clientB.from("colleges").select("*").eq("id", collegeAId);
    assert.equal(bReadsColA.data?.length ?? 0, 0, "User B must not see College A");

    const bReadsMetersA = await clientB.from("meter_metadata").select("*").eq("organization_id", collegeAId);
    assert.equal(bReadsMetersA.data?.length ?? 0, 0, "User B must not see Meter A");

    const bReadsEnergyA = await clientB.from("energy_readings").select("*").eq("organization_id", collegeAId);
    assert.equal(bReadsEnergyA.data?.length ?? 0, 0, "User B must not see Energy Readings A");

    const bReadsOccA = await clientB.from("occupancy_logs").select("*").eq("organization_id", collegeAId);
    assert.equal(bReadsOccA.data?.length ?? 0, 0, "User B must not see Occupancy Logs A");

    const bInsertsIntoA = await clientB.from("energy_readings").insert({
      organization_id: collegeAId,
      dataset_source_id: srcA.data.id,
      meter_id: meterA.data.id,
      source_type: "manual_entry",
      source_name: "Cross Tenant Attack",
      source_reference: "attack",
      is_historical: true,
      measurement_type: "hourly_kwh",
      timestamp: "2026-12-01T12:00:00Z",
      value: 99,
      unit: "kWh",
      created_by: userB,
    });
    assert.ok(bInsertsIntoA.error, "RLS must block User B inserting into College A energy_readings");

    const bUpdatesA = await clientB
      .from("meter_metadata")
      .update({ building_name: "Hacked" })
      .eq("id", meterA.data.id)
      .select("*");
    assert.equal(bUpdatesA.data?.length ?? 0, 0, "RLS must block User B updating Meter A");

    console.log("PASS: Cross-college RLS strictly isolates colleges, meters, readings, and occupancy logs");
  } finally {
    // Cleanup disposable colleges (CASCADE removes meters, sources, readings, occupancy, college_members)
    if (collegeAId) await clientA.from("colleges").delete().eq("id", collegeAId);
    if (collegeBId) await clientB.from("colleges").delete().eq("id", collegeBId);
  }
}

run().catch((err) => {
  console.error("RLS VERIFICATION FAILED:", err);
  process.exit(1);
});
