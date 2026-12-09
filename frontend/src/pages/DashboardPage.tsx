import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { Plus, RefreshCw, Database, Building2, Upload, ClipboardEdit, Users } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useApp } from "@/context/AppContext";
import { useToast } from "@/components/ui/Toast";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import { ClassroomFormModal } from "@/components/classrooms/ClassroomFormModal";
import { CampusMeterSetupModal } from "@/components/energy/CampusMeterSetupModal";
import { ManualReadingModal } from "@/components/energy/ManualReadingModal";
import { CsvImportModal } from "@/components/energy/CsvImportModal";
import { OccupancyLogModal } from "@/components/energy/OccupancyLogModal";
import type { ClassroomFormInput } from "@/types";
import { cn } from "@/lib/utils";

function formatZonedDateTime(iso?: string | null, timeZone = "UTC"): string {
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

export function DashboardPage() {
  const { user, profile, college } = useAuth();
  const {
    dataMode,
    setDataMode,
    referenceSources,
    referenceMeters,
    selectedReferenceMeterId,
    setSelectedReferenceMeterId,
    isLoadingReference,
    classrooms,
    campusSources,
    campusMeters,
    selectedCampusMeterId,
    setSelectedCampusMeterId,
    campusReadings,
    campusOccupancyLogs,
    activeAnalysis,
    alerts,
    isLoading,
    isRefreshing,
    refreshData,
    addClassroom,
  } = useApp();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [showAddRoom, setShowAddRoom] = useState(false);
  const [isAddingRoom, setIsAddingRoom] = useState(false);
  const [showMeterModal, setShowMeterModal] = useState(false);
  const [showManualModal, setShowManualModal] = useState(false);
  const [showCsvModal, setShowCsvModal] = useState(false);
  const [showOccModal, setShowOccModal] = useState(false);

  if (isLoading || !college) {
    return <DashboardSkeleton />;
  }

  const firstName =
    (profile?.full_name || user?.user_metadata?.full_name || "Administrator")
      .trim()
      .split(/\s+/)[0] || "Administrator";

  const activeMeters = dataMode === "reference" ? referenceMeters : campusMeters;
  const selectedMeterId =
    dataMode === "reference" ? selectedReferenceMeterId : selectedCampusMeterId;
  const setSelectedMeterId =
    dataMode === "reference" ? setSelectedReferenceMeterId : setSelectedCampusMeterId;
  const activeMeter = activeMeters.find((m) => m.id === selectedMeterId) || null;
  const activeSource =
    dataMode === "reference"
      ? referenceSources[0] || null
      : campusSources[0] || null;

  const isHistoricalMode = dataMode === "reference";
  const hasCampusData = campusMeters.length > 0 && campusReadings.length > 0;

  const handleCreateClassroom = async (input: ClassroomFormInput) => {
    setIsAddingRoom(true);
    try {
      const created = await addClassroom(input);
      setShowAddRoom(false);
      showToast({
        title: "Classroom Added",
        message: `${created.name} saved to ${college.institution_name}.`,
        type: "success",
      });
    } catch (err) {
      showToast({
        title: "Failed to Add Classroom",
        message: err instanceof Error ? err.message : "Could not save classroom.",
        type: "error",
      });
    } finally {
      setIsAddingRoom(false);
    }
  };

  const hourlyChartSeries = (activeAnalysis?.baselineByHour || []).map((b) => ({
    hour: b.hourLabel,
    median: b.median,
    upperFence: b.upperFence,
    q1: b.q1,
    q3: b.q3,
  }));

  const topAnomaly = activeAnalysis?.anomalies[0] || null;
  const metaExtra = (activeMeter?.metadata || {}) as Record<string, unknown>;
  const activeTimezone = activeMeter?.timezone || "UTC";
  const verifiedPeriodStart =
    activeAnalysis?.periodStart ||
    (typeof metaExtra.first_timestamp_utc === "string"
      ? metaExtra.first_timestamp_utc
      : typeof metaExtra.period_start === "string"
        ? metaExtra.period_start
        : null);
  const verifiedPeriodEnd =
    activeAnalysis?.periodEnd ||
    (typeof metaExtra.last_timestamp_utc === "string"
      ? metaExtra.last_timestamp_utc
      : typeof metaExtra.period_end === "string"
        ? metaExtra.period_end
        : null);

  return (
    <div className="flex flex-col gap-lg animate-fade-in">
      {/* Header + Prominent Data Mode Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-md">
        <div>
          <h1 className="font-display text-headline-lg-mobile md:text-headline-lg text-on-surface">
            Welcome, {firstName}.
          </h1>
          <p className="font-body text-body-md text-on-surface-muted mt-xs">
            <span className="font-medium text-on-surface">{college.institution_name}</span>
            {college.campus_name ? ` (${college.campus_name})` : ""} ·{" "}
            {isHistoricalMode
              ? "Viewing verified historical benchmark records (BDG1)"
              : "Viewing your institution's configured spaces and uploaded meter records"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-sm shrink-0">
          {/* Two Clearly Separated Data Modes */}
          <div
            className="inline-flex rounded-full bg-surface-card border border-border p-1"
            role="group"
            aria-label="Data Mode Switcher"
          >
            <button
              type="button"
              onClick={() => setDataMode("campus")}
              className={cn(
                "inline-flex items-center gap-xs px-md py-1.5 rounded-full font-label text-label-md transition-colors",
                dataMode === "campus"
                  ? "bg-primary text-on-primary"
                  : "text-on-surface-muted hover:text-on-surface"
              )}
            >
              <Building2 className="h-3.5 w-3.5" />
              My Campus Mode
            </button>
            <button
              type="button"
              onClick={() => setDataMode("reference")}
              className={cn(
                "inline-flex items-center gap-xs px-md py-1.5 rounded-full font-label text-label-md transition-colors",
                dataMode === "reference"
                  ? "bg-primary text-on-primary"
                  : "text-on-surface-muted hover:text-on-surface"
              )}
            >
              <Database className="h-3.5 w-3.5" />
              Reference Dataset (BDG1)
            </button>
          </div>

          <button
            type="button"
            onClick={refreshData}
            disabled={isRefreshing || isLoadingReference}
            aria-label="Reload data"
            className="inline-flex items-center gap-xs px-md py-xs min-h-[40px] rounded-[10px] bg-surface-card border border-border font-label text-label-md text-on-surface hover:bg-pale-sky disabled:opacity-50"
          >
            <RefreshCw className={cn("h-4 w-4", (isRefreshing || isLoadingReference) && "animate-spin")} />
            Sync
          </button>
        </div>
      </div>

      {/* Explicit Provenance & Data Boundary Banner */}
      <section className="rounded-lg border border-border bg-pale-sky/75 p-md flex flex-col md:flex-row md:items-center justify-between gap-md">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-sm">
            <span
              className={cn(
                "px-sm py-0.5 rounded-full font-label text-[11px] font-semibold uppercase tracking-wider",
                isHistoricalMode
                  ? "bg-info-container text-on-info-container"
                  : "bg-efficient-container text-on-efficient-container"
              )}
            >
              {isHistoricalMode
                ? "Historical Measured Data · External Benchmark"
                : "My Campus Mode · Institutional Workspace"}
            </span>
            {activeMeter && (
              <span className="font-label text-label-sm text-on-surface">
                {activeMeter.originalBuildingId || activeMeter.buildingName} ({activeTimezone}) ·{" "}
                {activeMeter.measurementType} ({activeMeter.unit})
              </span>
            )}
          </div>

          <p className="font-body text-body-sm text-on-surface-muted">
            {isHistoricalMode ? (
              <>
                <strong>Source:</strong>{" "}
                {activeSource?.sourceName || "Building Data Genome Project (BDG1)"} (
                <a
                  href={
                    activeSource?.sourceReference ||
                    "https://github.com/buds-lab/the-building-data-genome-project"
                  }
                  target="_blank"
                  rel="noreferrer"
                  className="text-primary underline"
                >
                  buds-lab/the-building-data-genome-project
                </a>
                ) · <strong>Verified Period ({activeTimezone}):</strong>{" "}
                {formatZonedDateTime(verifiedPeriodStart, activeTimezone)} –{" "}
                {formatZonedDateTime(verifiedPeriodEnd, activeTimezone)} ·{" "}
                <strong>Imported:</strong>{" "}
                {formatZonedDateTime(activeSource?.importTimestamp, "UTC")} UTC. Historical
                non-residential records only — never mapped to {college.institution_name} classrooms.
              </>
            ) : (
              <>
                <strong>Source:</strong>{" "}
                {activeSource
                  ? `${activeSource.sourceName} (Last import: ${formatZonedDateTime(activeSource.importTimestamp, activeTimezone)} ${activeTimezone})`
                  : "No meter readings imported yet"}{" "}
                · Physical IoT hardware not connected; metrics reflect only verified manual entries
                and CSV imports.
              </>
            )}
          </p>
        </div>

        {activeMeters.length > 0 && (
          <div className="flex items-center gap-sm shrink-0">
            <label className="flex items-center gap-xs">
              <span className="font-label text-label-sm text-on-surface-muted whitespace-nowrap">
                {isHistoricalMode ? "Reference Building:" : "Campus Meter:"}
              </span>
              <select
                aria-label="Select active meter"
                value={selectedMeterId || ""}
                onChange={(e) => setSelectedMeterId(e.target.value)}
                className="px-md py-xs min-h-[38px] rounded-[10px] bg-surface-card border border-border font-label text-label-md text-on-surface"
              >
                {activeMeters.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.buildingName}
                    {m.primarySpaceUse ? ` (${m.primarySpaceUse})` : ""} · {m.unit}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
      </section>

      {/* My Campus Quick Data Entry Toolbar */}
      {dataMode === "campus" && (
        <section className="flex flex-wrap items-center gap-sm">
          <button
            type="button"
            onClick={() => setShowMeterModal(true)}
            className="px-md py-xs min-h-[38px] inline-flex items-center gap-xs rounded-[10px] border border-border bg-surface-card font-label text-label-md text-on-surface hover:bg-pale-sky"
          >
            <Plus className="h-4 w-4 text-primary" />
            Add Campus Meter
          </button>
          <button
            type="button"
            onClick={() => setShowManualModal(true)}
            className="px-md py-xs min-h-[38px] inline-flex items-center gap-xs rounded-[10px] border border-border bg-surface-card font-label text-label-md text-on-surface hover:bg-pale-sky"
          >
            <ClipboardEdit className="h-4 w-4 text-primary" />
            Enter Manual Reading
          </button>
          <button
            type="button"
            onClick={() => setShowCsvModal(true)}
            className="px-md py-xs min-h-[38px] inline-flex items-center gap-xs rounded-[10px] bg-primary text-on-primary font-label text-label-md hover:bg-slate-blue"
          >
            <Upload className="h-4 w-4" />
            Import CSV Readings
          </button>
          <button
            type="button"
            onClick={() => setShowOccModal(true)}
            className="px-md py-xs min-h-[38px] inline-flex items-center gap-xs rounded-[10px] border border-border bg-surface-card font-label text-label-md text-on-surface hover:bg-pale-sky"
          >
            <Users className="h-4 w-4 text-primary" />
            Log Occupancy / Timetable
          </button>
        </section>
      )}

      {/* Empty State for My Campus Mode when no meter data exists */}
      {dataMode === "campus" && !hasCampusData ? (
        <section className="rounded-lg border border-dashed border-border bg-surface-card p-2xl text-center flex flex-col items-center justify-center gap-md">
          <div className="w-14 h-14 rounded-full bg-pale-sky border border-border flex items-center justify-center text-primary">
            <span className="material-symbols-outlined text-[28px]" aria-hidden="true">
              electric_meter
            </span>
          </div>
          <div className="max-w-lg space-y-xs">
            <h2 className="font-display text-headline-md text-on-surface">
              No campus meter readings available yet.
            </h2>
            <p className="font-body text-body-md text-on-surface-muted">
              {college.institution_name} has{" "}
              <strong>{classrooms.length}</strong> configured classroom(s) and{" "}
              <strong>{campusMeters.length}</strong> meter(s), with 0 recorded readings. Add a
              meter and enter readings manually or upload a validated CSV file—or switch to{" "}
              <strong>Reference Dataset Mode</strong> to inspect historical BDG1 university data.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-sm pt-xs">
            <button
              type="button"
              onClick={() =>
                campusMeters.length === 0 ? setShowMeterModal(true) : setShowCsvModal(true)
              }
              className="px-lg py-sm min-h-[42px] rounded-[10px] bg-primary text-on-primary font-label text-label-md hover:bg-slate-blue"
            >
              {campusMeters.length === 0 ? "Register First Campus Meter" : "Import CSV Readings"}
            </button>
            <button
              type="button"
              onClick={() => setDataMode("reference")}
              className="px-lg py-sm min-h-[42px] rounded-[10px] border border-border bg-surface text-on-surface font-label text-label-md hover:bg-pale-sky"
            >
              Explore Reference Dataset (BDG1)
            </button>
          </div>
        </section>
      ) : (
        <>
          {/* KPI Row */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-md">
            <article className="bg-primary text-on-primary rounded-lg p-md shadow-sm flex flex-col justify-between gap-sm">
              <span className="font-label text-label-md text-mist-blue">
                {activeAnalysis?.totalConsumption !== null ? "Measured Energy" : "Mean Value"}
              </span>
              <div>
                <p className="font-title text-headline-md text-on-primary tabular-nums">
                  {activeAnalysis?.totalConsumption !== null
                    ? `${activeAnalysis?.totalConsumption?.toLocaleString() ?? 0} ${activeAnalysis?.unit || "kWh"}`
                    : `${activeAnalysis?.averageValue ?? 0} ${activeAnalysis?.unit || ""}`}
                </p>
                <p className="font-body text-body-sm text-mist-blue mt-xs">
                  {activeAnalysis?.totalReadings?.toLocaleString() || 0} verified records
                </p>
              </div>
            </article>

            <article className="bg-surface-card border border-border rounded-lg p-md shadow-sm flex flex-col justify-between gap-sm">
              <span className="font-label text-label-md text-on-surface-muted">Median Load</span>
              <div>
                <p className="font-title text-headline-md text-on-surface tabular-nums">
                  {activeAnalysis?.medianValue ?? "—"} {activeAnalysis?.unit || ""}
                </p>
                <p className="font-body text-body-sm text-on-surface-muted mt-xs">
                  Peak: {activeAnalysis?.peakValue ?? "—"} {activeAnalysis?.unit || ""}
                </p>
              </div>
            </article>

            <article className="bg-surface-card border border-border rounded-lg p-md shadow-sm flex flex-col justify-between gap-sm">
              <span className="font-label text-label-md text-on-surface-muted">Missing Data</span>
              <div>
                <p className="font-title text-headline-md text-on-surface tabular-nums">
                  {typeof metaExtra.missing_pct === "number"
                    ? `${metaExtra.missing_pct}%`
                    : "0%"}
                </p>
                <p className="font-body text-body-sm text-on-surface-muted mt-xs">
                  Gaps preserved uninterpolated
                </p>
              </div>
            </article>

            <article className="bg-surface-card border border-border rounded-lg p-md shadow-sm flex flex-col justify-between gap-sm">
              <span className="font-label text-label-md text-on-surface-muted">
                Vacant-Interval Energy
              </span>
              <div>
                <p
                  className={cn(
                    "font-title text-on-surface tabular-nums truncate",
                    activeAnalysis?.idleReport.available ? "text-headline-md" : "text-title-lg"
                  )}
                >
                  {activeAnalysis?.idleReport.available
                    ? `${activeAnalysis.idleReport.idleEnergyTotal} ${activeAnalysis.idleReport.unit}`
                    : "Unavailable"}
                </p>
                <p className="font-body text-body-sm text-on-surface-muted mt-xs">
                  {activeAnalysis?.idleReport.available
                    ? `${activeAnalysis.idleReport.vacantIntervalsCount} logged 0-occupant hrs (low-occupancy not modeled)`
                    : "Requires overlapping 0-occupant logs"}
                </p>
              </div>
            </article>

            <article
              onClick={() => navigate("/alerts")}
              className="bg-surface-card border border-border rounded-lg p-md shadow-sm flex flex-col justify-between gap-sm cursor-pointer hover:border-danger/40"
            >
              <span className="font-label text-label-md text-on-surface-muted">
                IQR Anomaly Flags
              </span>
              <div>
                <p className="font-title text-headline-md text-on-danger-container tabular-nums">
                  {activeAnalysis?.anomalies.length ?? 0}
                </p>
                <p className="font-body text-body-sm text-on-surface-muted mt-xs">
                  Q3 + 1.5×IQR exceeded
                </p>
              </div>
            </article>

            <article className="bg-surface-card border border-border rounded-lg p-md shadow-sm flex flex-col justify-between gap-sm">
              <span className="font-label text-label-md text-on-surface-muted">
                Local Timezone
              </span>
              <div>
                <p className="font-title text-title-md text-on-surface truncate">
                  {activeMeter?.timezone || "UTC"}
                </p>
                <p className="font-body text-body-sm text-on-surface-muted mt-xs">
                  Hour-of-day baseline
                </p>
              </div>
            </article>
          </section>

          {/* Chart + Statistical Explanation Card */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-lg items-stretch">
            <article className="lg:col-span-8 bg-surface-card border border-border rounded-lg p-lg shadow-sm flex flex-col gap-md">
              <div className="flex flex-wrap items-center justify-between gap-sm">
                <div>
                  <h2 className="font-display text-headline-sm text-on-surface">
                    Hourly Baseline: Median vs Upper IQR Fence
                  </h2>
                  <p className="font-body text-body-sm text-on-surface-muted">
                    Grouped by building local hour ({activeMeter?.timezone || "UTC"}) ·{" "}
                    {activeAnalysis?.measurementType || "hourly_kwh"}
                  </p>
                </div>
                {isLoadingReference && (
                  <span className="font-label text-label-sm text-primary">Loading readings...</span>
                )}
              </div>

              {hourlyChartSeries.length === 0 ? (
                <div className="h-56 flex items-center justify-center text-body-md text-on-surface-muted">
                  Insufficient readings to plot hourly statistical profile.
                </div>
              ) : (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={hourlyChartSeries}
                      margin={{ top: 10, right: 12, left: -8, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="4 4" stroke="#E8E3DA" vertical={false} />
                      <XAxis
                        dataKey="hour"
                        tick={{ fill: "#526E80", fontSize: 11 }}
                        axisLine={{ stroke: "#E8E3DA" }}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fill: "#526E80", fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#FFFFFF",
                          borderColor: "#E8E3DA",
                          borderRadius: "10px",
                          fontSize: "12px",
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="upperFence"
                        name={`Upper Fence Q3+1.5×IQR (${activeMeter?.unit || "kWh"})`}
                        stroke="#B77B69"
                        strokeWidth={2}
                        strokeDasharray="5 5"
                        fill="#FAF0DF"
                        fillOpacity={0.35}
                      />
                      <Area
                        type="monotone"
                        dataKey="median"
                        name={`Historical Median (${activeMeter?.unit || "kWh"})`}
                        stroke="#263B4A"
                        strokeWidth={2.5}
                        fill="#DCE9EF"
                        fillOpacity={0.65}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </article>

            {/* Explainable Statistical Finding */}
            <article className="lg:col-span-4 bg-pale-sky border border-border rounded-lg p-lg shadow-sm flex flex-col justify-between gap-md">
              <div className="flex flex-col gap-md">
                <div className="flex items-center justify-between gap-sm">
                  <span className="font-label text-label-sm uppercase tracking-wider text-terracotta-deep">
                    Median + IQR Analysis
                  </span>
                  <span
                    className={cn(
                      "px-sm py-xs rounded-full font-label text-label-sm",
                      topAnomaly
                        ? "bg-danger-container text-on-danger-container"
                        : "bg-efficient-container text-on-efficient-container"
                    )}
                  >
                    {topAnomaly ? `${topAnomaly.severity} anomaly` : "Nominal"}
                  </span>
                </div>

                <h2 className="font-display text-headline-md text-on-surface">
                  {topAnomaly
                    ? `Outlier in ${topAnomaly.buildingName}`
                    : "Statistical Baseline Active"}
                </h2>

                <p className="font-body text-body-sm text-on-surface-muted leading-relaxed">
                  {topAnomaly
                    ? topAnomaly.explanation
                    : activeAnalysis?.methodologyNote ||
                      "Add at least 7 readings per local hour to compute IQR fences."}
                </p>

                <div className="rounded-lg bg-surface-card border border-border p-md">
                  <p className="font-label text-label-md text-on-surface">
                    Vacant-Interval Alignment
                  </p>
                  <p className="font-body text-body-sm text-on-surface-muted mt-xs">
                    {activeAnalysis?.idleReport.reason ||
                      "Occupancy data unavailable — vacant-interval energy is not calculated (low-occupancy partial headcount is not modeled)."}
                  </p>
                </div>

                <div className="rounded-lg bg-surface-card border border-border p-md">
                  <p className="font-label text-label-md text-on-surface">
                    Carbon Footprint &amp; Electricity Cost
                  </p>
                  <p className="font-body text-body-sm text-on-surface-muted mt-xs">
                    <strong>Unavailable:</strong> Regional &amp; year-specific grid emission factors
                    and utility tariffs are not configured ({activeTimezone}). Indian emission
                    factors or tariffs are never applied to non-Indian datasets or unconfigured
                    campuses.
                  </p>
                </div>
              </div>

              <Link
                to="/analytics"
                className="w-full min-h-[40px] inline-flex items-center justify-center gap-xs px-md py-sm rounded-full bg-primary text-on-primary font-label text-label-md hover:bg-slate-blue transition-colors"
              >
                Open Full Statistical Analytics →
              </Link>
            </article>
          </section>
        </>
      )}

      {/* Always show College's Classrooms Overview & Occupancy Summary in My Campus Mode */}
      {dataMode === "campus" && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-lg items-start">
          <article className="lg:col-span-7 bg-surface-card border border-border rounded-lg shadow-sm overflow-hidden">
            <div className="p-lg border-b border-border flex items-center justify-between gap-sm">
              <h2 className="font-display text-headline-sm text-on-surface">
                {college.institution_name} — Configured Classrooms ({classrooms.length})
              </h2>
              <div className="flex items-center gap-sm">
                <button
                  type="button"
                  onClick={() => setShowAddRoom(true)}
                  className="font-label text-label-md text-primary hover:underline"
                >
                  + Add Room
                </button>
                <Link
                  to="/classrooms"
                  className="font-label text-label-md text-on-surface-muted hover:text-on-surface"
                >
                  Manage All →
                </Link>
              </div>
            </div>

            {classrooms.length === 0 ? (
              <div className="p-xl text-center text-body-md text-on-surface-muted">
                No classrooms configured yet. Click &ldquo;+ Add Room&rdquo; to register campus
                spaces.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-border bg-surface">
                      <th className="px-md py-sm font-label text-label-md text-on-surface-muted">
                        Classroom
                      </th>
                      <th className="px-md py-sm font-label text-label-md text-on-surface-muted">
                        Building
                      </th>
                      <th className="px-md py-sm font-label text-label-md text-on-surface-muted">
                        Latest Reading
                      </th>
                      <th className="px-md py-sm font-label text-label-md text-on-surface-muted">
                        Logged Occupancy
                      </th>
                      <th className="px-md py-sm font-label text-label-md text-on-surface-muted">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {classrooms.slice(0, 6).map((room) => (
                      <tr key={room.id} className="hover:bg-pale-sky/40 transition-colors">
                        <td className="px-md py-md font-title text-title-md text-on-surface">
                          {room.name}
                        </td>
                        <td className="px-md py-md font-body text-body-md text-on-surface-muted">
                          {room.building}
                        </td>
                        <td className="px-md py-md font-body text-body-md tabular-nums">
                          {room.hasMeterData
                            ? `${room.latestReadingValue} ${room.latestReadingUnit}`
                            : "No meter data"}
                        </td>
                        <td className="px-md py-md font-body text-body-md tabular-nums">
                          {room.hasOccupancyData
                            ? `${room.occupancy} / ${room.capacity}`
                            : "Unavailable"}
                        </td>
                        <td className="px-md py-md">
                          <Link
                            to={`/classrooms/${room.id}`}
                            className="font-label text-label-md text-primary hover:underline"
                          >
                            Details
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </article>

          <article className="lg:col-span-5 bg-surface-card border border-border rounded-lg p-lg shadow-sm flex flex-col gap-md">
            <div className="flex items-center justify-between gap-sm">
              <h2 className="font-display text-headline-sm text-on-surface">
                Occupancy & Anomaly Log ({campusOccupancyLogs.length} logs)
              </h2>
              <Link
                to="/alerts"
                className="font-label text-label-md text-primary hover:underline"
              >
                All Alerts ({alerts.length}) →
              </Link>
            </div>
            {alerts.length > 0 ? (
              <div className="flex flex-col gap-sm">
                {alerts.slice(0, 4).map((a) => (
                  <div
                    key={a.id}
                    className="p-md rounded-lg bg-surface border border-border space-y-1"
                  >
                    <div className="flex items-center justify-between gap-sm">
                      <p className="font-title text-title-md text-on-surface truncate">
                        {a.roomName}
                      </p>
                      <span
                        className={cn(
                          "px-2 py-0.5 rounded-full font-label text-[11px] capitalize",
                          a.severity === "critical"
                            ? "bg-danger-container text-on-danger-container"
                            : "bg-warning-container text-on-warning-container"
                        )}
                      >
                        {a.severity}
                      </span>
                    </div>
                    <p className="font-body text-body-sm text-on-surface-muted line-clamp-2">
                      {a.explanation || a.message}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="font-body text-body-md text-on-surface-muted">
                No statistical anomalies detected for your current meter records.
              </p>
            )}
          </article>
        </section>
      )}

      {/* Modals */}
      <ClassroomFormModal
        isOpen={showAddRoom}
        isSubmitting={isAddingRoom}
        onSubmit={handleCreateClassroom}
        onClose={() => setShowAddRoom(false)}
      />
      <CampusMeterSetupModal
        isOpen={showMeterModal}
        onClose={() => setShowMeterModal(false)}
      />
      <ManualReadingModal
        isOpen={showManualModal}
        defaultMeterId={selectedCampusMeterId}
        onClose={() => setShowManualModal(false)}
      />
      <CsvImportModal
        isOpen={showCsvModal}
        defaultMeterId={selectedCampusMeterId}
        onClose={() => setShowCsvModal(false)}
      />
      <OccupancyLogModal
        isOpen={showOccModal}
        onClose={() => setShowOccModal(false)}
      />
    </div>
  );
}
