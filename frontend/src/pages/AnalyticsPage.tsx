import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { Building2, Database } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useApp } from "@/context/AppContext";
import { cn } from "@/lib/utils";

function formatZonedShort(iso?: string | null, timeZone = "UTC"): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  try {
    return d.toLocaleString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone,
    });
  } catch {
    return d.toISOString();
  }
}

export function AnalyticsPage() {
  const { college } = useAuth();
  const {
    dataMode,
    setDataMode,
    referenceSources,
    referenceMeters,
    selectedReferenceMeterId,
    setSelectedReferenceMeterId,
    campusSources,
    campusMeters,
    selectedCampusMeterId,
    setSelectedCampusMeterId,
    activeAnalysis,
    isLoadingReference,
  } = useApp();

  const [showHoursTable, setShowHoursTable] = useState(true);

  const activeMeters = dataMode === "reference" ? referenceMeters : campusMeters;
  const selectedMeterId =
    dataMode === "reference" ? selectedReferenceMeterId : selectedCampusMeterId;
  const setSelectedMeterId =
    dataMode === "reference" ? setSelectedReferenceMeterId : setSelectedCampusMeterId;
  const activeMeter = activeMeters.find((m) => m.id === selectedMeterId) || null;
  const activeSource =
    dataMode === "reference" ? referenceSources[0] || null : campusSources[0] || null;
  const metaExtra = (activeMeter?.metadata || {}) as Record<string, unknown>;
  const activeTimezone = activeMeter?.timezone || "UTC";
  const verifiedStart =
    activeAnalysis?.periodStart ||
    (typeof metaExtra.first_timestamp_utc === "string"
      ? metaExtra.first_timestamp_utc
      : typeof metaExtra.period_start === "string"
        ? metaExtra.period_start
        : null);
  const verifiedEnd =
    activeAnalysis?.periodEnd ||
    (typeof metaExtra.last_timestamp_utc === "string"
      ? metaExtra.last_timestamp_utc
      : typeof metaExtra.period_end === "string"
        ? metaExtra.period_end
        : null);

  const hourlyData = (activeAnalysis?.baselineByHour || []).map((b) => ({
    hour: b.hourLabel,
    q1: b.q1,
    median: b.median,
    q3: b.q3,
    upperFence: b.upperFence,
    samples: b.sampleCount,
  }));

  const dailyData = (activeAnalysis?.dailySeries || []).slice(-60);

  return (
    <div className="flex flex-col gap-lg animate-fade-in">
      {/* Header + Mode Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-md">
        <div>
          <h1 className="font-display text-headline-md md:text-headline-lg-mobile text-on-surface">
            Statistical Energy Analytics
          </h1>
          <p className="font-body text-body-md text-on-surface-muted mt-xs">
            Explainable Historical Median + 1.5×IQR baseline for{" "}
            {dataMode === "reference"
              ? "Building Data Genome Project (BDG1)"
              : college?.institution_name || "Your Campus"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-sm">
          <div className="inline-flex rounded-full bg-surface-card border border-border p-1">
            <button
              type="button"
              onClick={() => setDataMode("campus")}
              className={cn(
                "inline-flex items-center gap-xs px-md py-1.5 rounded-full font-label text-label-md",
                dataMode === "campus"
                  ? "bg-primary text-on-primary"
                  : "text-on-surface-muted hover:text-on-surface"
              )}
            >
              <Building2 className="h-3.5 w-3.5" />
              My Campus
            </button>
            <button
              type="button"
              onClick={() => setDataMode("reference")}
              className={cn(
                "inline-flex items-center gap-xs px-md py-1.5 rounded-full font-label text-label-md",
                dataMode === "reference"
                  ? "bg-primary text-on-primary"
                  : "text-on-surface-muted hover:text-on-surface"
              )}
            >
              <Database className="h-3.5 w-3.5" />
              Reference (BDG1)
            </button>
          </div>

          <Link
            to="/reports"
            className="px-md py-sm min-h-[40px] inline-flex items-center gap-xs rounded-[10px] bg-primary text-on-primary font-label text-label-md hover:bg-slate-blue"
          >
            Export Report →
          </Link>
        </div>
      </div>

      {/* Building / Meter & Measurement Type Guardrail Bar */}
      <section className="bg-surface-card border border-border rounded-lg p-md flex flex-wrap items-center justify-between gap-md">
        <div className="flex flex-wrap items-center gap-sm">
          <label className="flex items-center gap-xs">
            <span className="font-label text-label-md text-on-surface-muted">
              {dataMode === "reference" ? "Reference Building:" : "Campus Meter:"}
            </span>
            <select
              value={selectedMeterId || ""}
              onChange={(e) => setSelectedMeterId(e.target.value)}
              disabled={activeMeters.length === 0}
              className="px-md py-xs min-h-[38px] rounded-[10px] bg-surface border border-border font-label text-label-md text-on-surface"
            >
              {activeMeters.length === 0 ? (
                <option value="">No meters configured</option>
              ) : (
                activeMeters.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.buildingName} ({m.measurementType} · {m.unit})
                  </option>
                ))
              )}
            </select>
          </label>

          {activeMeter && (
            <div className="flex flex-wrap items-center gap-xs">
              <span className="px-sm py-xs rounded-full bg-pale-sky border border-border font-label text-label-sm text-on-surface">
                {activeMeter.originalBuildingId || activeMeter.buildingName} · {activeTimezone} ·{" "}
                {activeMeter.unit} ({activeMeter.measurementType})
              </span>
              <span className="px-sm py-xs rounded-full bg-surface border border-border font-label text-label-sm text-on-surface-muted">
                Verified Period: {formatZonedShort(verifiedStart, activeTimezone)} –{" "}
                {formatZonedShort(verifiedEnd, activeTimezone)}
              </span>
              {activeSource && (
                <span className="px-sm py-xs rounded-full bg-surface border border-border font-label text-label-sm text-on-surface-muted">
                  Source: {activeSource.sourceName}
                </span>
              )}
            </div>
          )}
        </div>

        {isLoadingReference && (
          <span className="font-label text-label-sm text-primary">Loading hourly series...</span>
        )}
      </section>

      {/* Empty State */}
      {!activeAnalysis || activeAnalysis.totalReadings === 0 ? (
        <section className="rounded-lg border border-dashed border-border bg-surface-card p-2xl text-center space-y-sm">
          <h2 className="font-display text-headline-md text-on-surface">
            No meter readings available for statistical analysis
          </h2>
          <p className="font-body text-body-md text-on-surface-muted max-w-lg mx-auto">
            {dataMode === "campus"
              ? "Import a CSV or enter manual meter readings on the Dashboard to build an hourly Median + IQR baseline for your campus."
              : "Select a Reference Dataset building above."}
          </p>
          <div className="flex justify-center gap-sm pt-xs">
            <Link
              to="/dashboard"
              className="px-lg py-sm rounded-[10px] bg-primary text-on-primary font-label text-label-md hover:bg-slate-blue"
            >
              Go to Dashboard Data Tools
            </Link>
            {dataMode === "campus" && (
              <button
                type="button"
                onClick={() => setDataMode("reference")}
                className="px-lg py-sm rounded-[10px] border border-border font-label text-label-md text-on-surface hover:bg-pale-sky"
              >
                View Reference Dataset (BDG1)
              </button>
            )}
          </div>
        </section>
      ) : (
        <>
          {/* 5 Statistical Summary Cards */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-md">
            <div className="bg-surface-card border border-border rounded-lg p-md shadow-sm">
              <p className="font-label text-label-md text-on-surface-muted">
                {activeAnalysis.totalConsumption !== null ? "Total Consumption" : "Average Value"}
              </p>
              <p className="font-display text-headline-md text-on-surface tabular-nums mt-xs">
                {activeAnalysis.totalConsumption !== null
                  ? `${activeAnalysis.totalConsumption.toLocaleString()} ${activeAnalysis.unit}`
                  : `${activeAnalysis.averageValue} ${activeAnalysis.unit}`}
              </p>
            </div>
            <div className="bg-surface-card border border-border rounded-lg p-md shadow-sm">
              <p className="font-label text-label-md text-on-surface-muted">Overall Median</p>
              <p className="font-display text-headline-md text-on-surface tabular-nums mt-xs">
                {activeAnalysis.medianValue} {activeAnalysis.unit}
              </p>
            </div>
            <div className="bg-surface-card border border-border rounded-lg p-md shadow-sm">
              <p className="font-label text-label-md text-on-surface-muted">Peak Reading</p>
              <p className="font-display text-headline-md text-on-danger-container tabular-nums mt-xs">
                {activeAnalysis.peakValue} {activeAnalysis.unit}
              </p>
            </div>
            <div className="bg-surface-card border border-border rounded-lg p-md shadow-sm">
              <p className="font-label text-label-md text-on-surface-muted">Verified Samples</p>
              <p className="font-display text-headline-md text-primary tabular-nums mt-xs">
                {activeAnalysis.totalReadings.toLocaleString()}
              </p>
              {typeof metaExtra.missing_pct === "number" && (
                <p className="font-body text-body-sm text-on-surface-muted">
                  {metaExtra.missing_pct}% missing preserved
                </p>
              )}
            </div>
            <div className="bg-surface-card border border-border rounded-lg p-md shadow-sm">
              <p className="font-label text-label-md text-on-surface-muted">
                Vacant-Interval Energy (0 Occ.)
              </p>
              <p className="font-display text-headline-md text-efficient tabular-nums mt-xs">
                {activeAnalysis.idleReport.available
                  ? `${activeAnalysis.idleReport.idleEnergyTotal} ${activeAnalysis.idleReport.unit}`
                  : "Unavailable"}
              </p>
              <p className="font-body text-body-sm text-on-surface-muted">
                {activeAnalysis.idleReport.available
                  ? `${activeAnalysis.idleReport.vacantIntervalsCount} logged vacant (0-occupant) hrs · low-occupancy not modeled`
                  : "Requires overlapping 0-occupant logs"}
              </p>
            </div>
          </section>

          <section className="rounded-lg border border-border bg-pale-sky/60 p-md text-body-sm text-on-surface-muted">
            <strong className="text-on-surface">Carbon Footprint &amp; Electricity Cost:</strong>{" "}
            Unavailable for {activeMeter?.buildingName || "this meter"} ({activeTimezone}) —
            regional &amp; year-specific emission factors and utility tariffs are not configured;
            Indian emission factors (e.g. 0.82 kg CO₂/kWh) or INR tariffs are never applied.
          </section>

          {/* Charts */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-lg">
            {/* Local Timezone Hourly Median + IQR Upper Fence */}
            <article className="bg-surface-card border border-border rounded-lg p-lg shadow-sm flex flex-col gap-sm">
              <div>
                <h2 className="font-display text-headline-sm text-on-surface">
                  Local-Hour Median & IQR Bounds ({activeAnalysis.timezone})
                </h2>
                <p className="font-body text-body-sm text-on-surface-muted">
                  Minimum n=7 samples per hour required before anomaly flags trigger.
                </p>
              </div>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={hourlyData} margin={{ top: 10, right: 10, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="4 4" stroke="#E8E3DA" vertical={false} />
                    <XAxis dataKey="hour" tick={{ fill: "#526E80", fontSize: 11 }} axisLine={{ stroke: "#E8E3DA" }} tickLine={false} />
                    <YAxis tick={{ fill: "#526E80", fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ backgroundColor: "#FFFFFF", borderColor: "#E8E3DA", borderRadius: "10px", fontSize: "12px" }} />
                    <Area type="monotone" dataKey="upperFence" name={`Upper Fence (${activeAnalysis.unit})`} stroke="#B77B69" strokeWidth={2} strokeDasharray="4 4" fill="#FAF0DF" fillOpacity={0.35} />
                    <Area type="monotone" dataKey="q3" name={`Q3 (${activeAnalysis.unit})`} stroke="#7897A9" strokeWidth={1.5} fill="#DCE9EF" fillOpacity={0.45} />
                    <Area type="monotone" dataKey="median" name={`Median (${activeAnalysis.unit})`} stroke="#263B4A" strokeWidth={2.5} fill="transparent" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </article>

            {/* Daily Profile */}
            <article className="bg-surface-card border border-border rounded-lg p-lg shadow-sm flex flex-col gap-sm">
              <div>
                <h2 className="font-display text-headline-sm text-on-surface">
                  Daily {activeAnalysis.measurementType === "hourly_kwh" ? "Total (kWh)" : "Mean"} — Latest{" "}
                  {dailyData.length} Days
                </h2>
                <p className="font-body text-body-sm text-on-surface-muted">
                  Measured daily aggregates vs expected median sum ({activeAnalysis.timezone})
                </p>
              </div>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dailyData} margin={{ top: 10, right: 10, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="4 4" stroke="#E8E3DA" vertical={false} />
                    <XAxis dataKey="date" tick={{ fill: "#526E80", fontSize: 10 }} axisLine={{ stroke: "#E8E3DA" }} tickLine={false} />
                    <YAxis tick={{ fill: "#526E80", fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ backgroundColor: "#FFFFFF", borderColor: "#E8E3DA", borderRadius: "10px", fontSize: "12px" }} />
                    <Bar dataKey="totalOrAvg" name={`Measured (${activeAnalysis.unit})`} fill="#263B4A" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="baselineMedian" name={`Median Baseline (${activeAnalysis.unit})`} fill="#7897A9" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </article>
          </section>

          {/* Transparent Statistical Table by Local Hour */}
          <section className="bg-surface-card border border-border rounded-lg shadow-sm overflow-hidden">
            <div className="p-lg border-b border-border flex items-center justify-between gap-sm">
              <div>
                <h2 className="font-display text-headline-sm text-on-surface">
                  Hourly IQR Baseline Table ({activeAnalysis.timezone})
                </h2>
                <p className="font-body text-body-sm text-on-surface-muted">
                  {activeAnalysis.methodologyNote}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowHoursTable((p) => !p)}
                className="font-label text-label-md text-primary hover:underline"
              >
                {showHoursTable ? "Hide Table" : "Show Table"}
              </button>
            </div>

            {showHoursTable && (
              <div className="overflow-x-auto max-h-96">
                <table className="w-full text-left border-collapse">
                  <thead className="sticky top-0 bg-surface border-b border-border">
                    <tr>
                      <th className="px-md py-sm font-label text-label-md text-on-surface-muted">Local Hour</th>
                      <th className="px-md py-sm font-label text-label-md text-on-surface-muted">Samples (n)</th>
                      <th className="px-md py-sm font-label text-label-md text-on-surface-muted">Q1</th>
                      <th className="px-md py-sm font-label text-label-md text-on-surface-muted">Median</th>
                      <th className="px-md py-sm font-label text-label-md text-on-surface-muted">Q3</th>
                      <th className="px-md py-sm font-label text-label-md text-on-surface-muted">IQR</th>
                      <th className="px-md py-sm font-label text-label-md text-on-surface-muted">Upper Fence</th>
                      <th className="px-md py-sm font-label text-label-md text-on-surface-muted">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border tabular-nums">
                    {activeAnalysis.baselineByHour.map((row) => (
                      <tr key={row.hour} className="hover:bg-pale-sky/40">
                        <td className="px-md py-sm font-title text-title-md text-on-surface">{row.hourLabel}</td>
                        <td className="px-md py-sm font-body text-body-md">{row.sampleCount}</td>
                        <td className="px-md py-sm font-body text-body-md">{row.q1}</td>
                        <td className="px-md py-sm font-title text-title-md text-primary">{row.median}</td>
                        <td className="px-md py-sm font-body text-body-md">{row.q3}</td>
                        <td className="px-md py-sm font-body text-body-md">{row.iqr}</td>
                        <td className="px-md py-sm font-body text-body-md text-terracotta-deep">{row.upperFence}</td>
                        <td className="px-md py-sm">
                          <span
                            className={cn(
                              "px-2 py-0.5 rounded-full font-label text-[11px]",
                              row.hasSufficientSamples
                                ? "bg-efficient-container text-on-efficient-container"
                                : "bg-warning-container text-on-warning-container"
                            )}
                          >
                            {row.hasSufficientSamples ? "Baseline Active" : "Needs ≥7 samples"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
