import { useMemo, useState } from "react";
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
import { Building2, Compass, Info, X } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useApp } from "@/context/AppContext";
import { getDisplayBuildingName } from "@/utils/demoBuildingNames";
import { cn } from "@/lib/utils";

function formatZonedShort(iso?: string | null, timeZone = "UTC"): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  try {
    return d.toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone,
    });
  } catch {
    return d.toISOString().slice(0, 10);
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
    campusMeters,
    selectedCampusMeterId,
    setSelectedCampusMeterId,
    campusReadings,
    activeAnalysis,
    isLoadingReference,
  } = useApp();

  const [showHoursTable, setShowHoursTable] = useState(false);
  const [showDatasetInfo, setShowDatasetInfo] = useState(false);

  const isDemo = dataMode === "reference";
  const activeMeters = isDemo ? referenceMeters : campusMeters;
  const selectedMeterId = isDemo ? selectedReferenceMeterId : selectedCampusMeterId;
  const setSelectedMeterId = isDemo ? setSelectedReferenceMeterId : setSelectedCampusMeterId;
  const activeMeter = activeMeters.find((m) => m.id === selectedMeterId) || null;
  const activeSource = isDemo ? referenceSources[0] || null : null;
  const metaExtra = (activeMeter?.metadata || {}) as Record<string, unknown>;
  const activeTimezone = activeMeter?.timezone || "UTC";

  const verifiedStart =
    activeAnalysis?.periodStart ||
    (typeof metaExtra.first_timestamp_utc === "string" ? metaExtra.first_timestamp_utc : null);
  const verifiedEnd =
    activeAnalysis?.periodEnd ||
    (typeof metaExtra.last_timestamp_utc === "string" ? metaExtra.last_timestamp_utc : null);

  const hourlyData = useMemo(
    () =>
      (activeAnalysis?.baselineByHour || []).map((b) => ({
        hour: b.hourLabel,
        median: b.median,
        upperFence: b.upperFence,
        samples: b.sampleCount,
      })),
    [activeAnalysis?.baselineByHour]
  );

  const dailyData = useMemo(() => (activeAnalysis?.dailySeries || []).slice(-60), [activeAnalysis?.dailySeries]);

  const dailyAvg = useMemo(() => {
    const s = activeAnalysis?.dailySeries || [];
    if (s.length === 0) return activeAnalysis?.averageValue ?? 0;
    return Math.round((s.reduce((sum, d) => sum + d.totalOrAvg, 0) / s.length) * 10) / 10;
  }, [activeAnalysis?.dailySeries, activeAnalysis?.averageValue]);

  // Real dynamic Weekday vs Weekend comparison from measured daily aggregates
  const dayTypeComparison = useMemo(() => {
    const series = activeAnalysis?.dailySeries || [];
    if (series.length === 0) return [];
    let wkSum = 0;
    let wkCount = 0;
    let weSum = 0;
    let weCount = 0;
    for (const d of series) {
      const dt = new Date(`${d.date}T12:00:00Z`);
      if (Number.isNaN(dt.getTime())) continue;
      const day = dt.getUTCDay();
      if (day === 0 || day === 6) {
        weSum += d.totalOrAvg;
        weCount++;
      } else {
        wkSum += d.totalOrAvg;
        wkCount++;
      }
    }
    const rows: Array<{ label: string; average: number }> = [];
    if (wkCount > 0) rows.push({ label: "Weekdays", average: Math.round((wkSum / wkCount) * 10) / 10 });
    if (weCount > 0) rows.push({ label: "Weekends", average: Math.round((weSum / weCount) * 10) / 10 });
    return rows;
  }, [activeAnalysis?.dailySeries]);

  // Real My Campus building comparison derived strictly from saved campus readings
  const campusBuildingComparison = useMemo(() => {
    if (isDemo || campusReadings.length === 0) return [];
    const meterMap = new Map(campusMeters.map((m) => [m.id, m]));
    const buildingTotals = new Map<string, number>();
    for (const r of campusReadings) {
      const meter = meterMap.get(r.meterId);
      if (meter?.measurementType !== "hourly_kwh") continue;
      const bName = meter.buildingName || "Campus";
      buildingTotals.set(bName, (buildingTotals.get(bName) || 0) + r.value);
    }
    return Array.from(buildingTotals.entries()).map(([building, total]) => ({
      building,
      total: Math.round(total * 10) / 10,
    }));
  }, [isDemo, campusReadings, campusMeters]);

  const activeUnit = activeAnalysis?.unit || activeMeter?.unit || "kWh";
  const isHourlyKwh = (activeAnalysis?.measurementType || activeMeter?.measurementType) === "hourly_kwh";
  const displayBuildingName = isDemo
    ? getDisplayBuildingName(activeMeter?.buildingName, activeMeter?.originalBuildingId)
    : activeMeter?.buildingName || "Campus Meter";
  const showVacantCard = Boolean(
    activeAnalysis?.idleReport.available && (activeAnalysis.idleReport.vacantIntervalsCount ?? 0) > 0
  );

  return (
    <div className="flex flex-col gap-lg animate-fade-in">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-md">
        <div>
          <h1 className="font-display text-headline-md md:text-headline-lg-mobile text-on-surface">
            Energy Analytics
          </h1>
          <p className="font-body text-body-md text-on-surface-muted mt-xs">
            {isDemo
              ? "Consumption patterns and hourly baselines for historical sample buildings"
              : `Consumption patterns and hourly baselines for ${college?.institution_name || "your campus"}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-sm">
          <div className="inline-flex rounded-full bg-surface-card border border-border p-1">
            <button
              type="button"
              onClick={() => setDataMode("campus")}
              className={cn(
                "inline-flex items-center gap-xs px-md py-1.5 rounded-full font-label text-label-md transition-colors",
                !isDemo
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
                "inline-flex items-center gap-xs px-md py-1.5 rounded-full font-label text-label-md transition-colors",
                isDemo
                  ? "bg-primary text-on-primary"
                  : "text-on-surface-muted hover:text-on-surface"
              )}
            >
              <Compass className="h-3.5 w-3.5" />
              Explore Demo
            </button>
          </div>

          <Link
            to="/reports"
            className="px-4 py-2 min-h-[40px] inline-flex items-center gap-2 rounded-xl bg-primary text-on-primary font-label text-label-md font-semibold hover:bg-primary/90 shadow-xs transition-colors"
          >
            Export Report →
          </Link>
        </div>
      </div>

      {/* Building / Meter Filter Bar */}
      <section className="bg-surface-card border border-border rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-sm">
          <label className="flex items-center gap-xs">
            <span className="font-label text-label-md text-on-surface-muted">
              {isDemo ? "Sample Building:" : "Meter:"}
            </span>
            <select
              value={selectedMeterId || ""}
              onChange={(e) => setSelectedMeterId(e.target.value)}
              disabled={activeMeters.length === 0}
              className="px-md py-xs min-h-[38px] rounded-[10px] bg-surface border border-border font-label text-label-md text-on-surface"
            >
              {activeMeters.length === 0 ? (
                <option value="">No meters added yet</option>
              ) : (
                activeMeters.map((m) => (
                  <option key={m.id} value={m.id}>
                    {isDemo
                      ? getDisplayBuildingName(m.buildingName, m.originalBuildingId)
                      : m.buildingName}{" "}
                    ({m.unit})
                  </option>
                ))
              )}
            </select>
          </label>

          {activeMeter && verifiedStart && verifiedEnd && (
            <span className="font-body text-body-sm text-on-surface-muted">
              {formatZonedShort(verifiedStart, activeTimezone)} –{" "}
              {formatZonedShort(verifiedEnd, activeTimezone)}
            </span>
          )}
        </div>

        <div className="flex items-center gap-sm">
          {isLoadingReference && (
            <span className="font-label text-label-sm text-primary">Loading readings...</span>
          )}
          {isDemo && activeMeter && (
            <button
              type="button"
              onClick={() => setShowDatasetInfo(true)}
              className="inline-flex items-center gap-1.5 font-label text-label-sm text-primary hover:underline"
            >
              <Info className="h-3.5 w-3.5" />
              Dataset Details
            </button>
          )}
        </div>
      </section>

      {/* Clean Empty State */}
      {!activeAnalysis || activeAnalysis.totalReadings === 0 ? (
        <section className="rounded-2xl border border-dashed border-border bg-surface-card p-12 text-center space-y-3 shadow-sm">
          <h2 className="font-display text-headline-md text-on-surface">
            No consumption data to analyze yet.
          </h2>
          <p className="font-body text-body-md text-on-surface-muted max-w-lg mx-auto">
            {isDemo
              ? "Select a sample building above to view its historical charts."
              : "Add an electricity meter and upload or enter readings from the Dashboard to see trends and hourly profiles."}
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Link
              to="/dashboard"
              className="px-5 py-2.5 rounded-xl bg-primary text-on-primary font-label text-label-md hover:bg-primary/90 shadow-xs transition-colors"
            >
              Go to Dashboard
            </Link>
            {!isDemo && (
              <button
                type="button"
                onClick={() => setDataMode("reference")}
                className="px-5 py-2.5 rounded-xl border border-border font-label text-label-md text-on-surface hover:bg-pale-sky transition-colors"
              >
                Explore Demo
              </button>
            )}
          </div>
        </section>
      ) : (
        <>
          {/* Clean Summary KPIs */}
          <section
            className={cn(
              "grid grid-cols-1 sm:grid-cols-2 gap-4",
              showVacantCard ? "lg:grid-cols-4" : "lg:grid-cols-3"
            )}
          >
            <div className="min-w-0 bg-surface-card border border-border rounded-2xl p-5 shadow-sm">
              <p className="font-label text-label-md text-on-surface-muted">
                {activeAnalysis.totalConsumption !== null ? "Total Energy" : "Average Reading"}
              </p>
              <p className="font-display text-2xl font-bold text-on-surface tabular-nums mt-1.5">
                {activeAnalysis.totalConsumption !== null
                  ? `${activeAnalysis.totalConsumption.toLocaleString()} ${activeUnit}`
                  : `${activeAnalysis.averageValue} ${activeUnit}`}
              </p>
              <p className="font-body text-body-sm text-on-surface-muted mt-1">
                Across {activeAnalysis.totalReadings.toLocaleString()} readings
              </p>
            </div>

            <div className="min-w-0 bg-surface-card border border-border rounded-2xl p-5 shadow-sm">
              <p className="font-label text-label-md text-on-surface-muted">
                {activeAnalysis.totalConsumption !== null
                  ? "Average Daily Energy"
                  : "Average Reading"}
              </p>
              <p className="font-display text-2xl font-bold text-on-surface tabular-nums mt-1.5">
                {dailyAvg.toLocaleString()} {activeUnit}
              </p>
              <p className="font-body text-body-sm text-on-surface-muted mt-1">
                {isHourlyKwh ? "Typical hourly reading" : "Typical reading"}:{" "}
                {activeAnalysis.medianValue} {activeUnit}
              </p>
            </div>

            <div className="min-w-0 bg-surface-card border border-border rounded-2xl p-5 shadow-sm">
              <p className="font-label text-label-md text-on-surface-muted">
                {isHourlyKwh ? "Peak Hourly Usage" : "Peak Reading"}
              </p>
              <p className="font-display text-2xl font-bold text-danger tabular-nums mt-1.5">
                {activeAnalysis.peakValue} {activeUnit}
              </p>
              <p className="font-body text-body-sm text-on-surface-muted mt-1">
                {activeAnalysis.anomalies.length} unusual spike(s) detected
              </p>
            </div>

            {showVacantCard && (
              <div className="bg-surface-card border border-border rounded-2xl p-5 shadow-sm">
                <p className="font-label text-label-md text-on-surface-muted">Unoccupied Usage</p>
                <p className="font-display text-2xl font-bold text-efficient tabular-nums mt-1.5">
                  {activeAnalysis.idleReport.idleEnergyTotal} {activeAnalysis.idleReport.unit}
                </p>
                <p className="font-body text-body-sm text-on-surface-muted mt-1">
                  From {activeAnalysis.idleReport.vacantIntervalsCount} logged vacant hrs
                </p>
              </div>
            )}
          </section>

          {/* Charts */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Daily Trend */}
            <article className="min-w-0 bg-surface-card border border-border rounded-2xl p-6 shadow-sm flex flex-col gap-3">
              <div>
                <h2 className="font-display text-headline-sm text-on-surface">
                  Daily Consumption Trend
                </h2>
                <p className="font-body text-body-sm text-on-surface-muted">
                  {displayBuildingName} · Measured daily totals vs typical baseline ({activeUnit})
                </p>
              </div>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dailyData} margin={{ top: 10, right: 10, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="4 4" stroke="var(--chart-grid)" vertical={false} />
                    <XAxis dataKey="date" tick={{ fill: "var(--chart-tick)", fontSize: 10 }} axisLine={{ stroke: "var(--chart-grid)" }} tickLine={false} />
                    <YAxis tick={{ fill: "var(--chart-tick)", fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "var(--chart-tooltip-bg)",
                        borderColor: "var(--chart-tooltip-border)",
                        color: "var(--chart-tooltip-text)",
                        borderRadius: "12px",
                        fontSize: "12px",
                      }}
                    />
                    <Bar dataKey="totalOrAvg" name={`Measured (${activeUnit})`} fill="var(--chart-stroke)" radius={[5, 5, 0, 0]} isAnimationActive={false} />
                    <Bar dataKey="baselineMedian" name={`Typical Baseline (${activeUnit})`} fill="var(--chart-accent)" radius={[5, 5, 0, 0]} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </article>

            {/* Hourly Consumption Profile */}
            <article className="min-w-0 bg-surface-card border border-border rounded-2xl p-6 shadow-sm flex flex-col gap-3">
              <div>
                <h2 className="font-display text-headline-sm text-on-surface">
                  Hourly Usage Pattern
                </h2>
                <p className="font-body text-body-sm text-on-surface-muted">
                  Typical hourly load compared against expected upper threshold ({activeUnit})
                </p>
              </div>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={hourlyData} margin={{ top: 10, right: 10, left: -12, bottom: 0 }}>
                    <defs>
                      <linearGradient id="analyticsHourlyFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="var(--chart-stroke)" stopOpacity={0.32} />
                        <stop offset="95%" stopColor="var(--chart-stroke)" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="4 4" stroke="var(--chart-grid)" vertical={false} />
                    <XAxis dataKey="hour" tick={{ fill: "var(--chart-tick)", fontSize: 11 }} axisLine={{ stroke: "var(--chart-grid)" }} tickLine={false} />
                    <YAxis tick={{ fill: "var(--chart-tick)", fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "var(--chart-tooltip-bg)",
                        borderColor: "var(--chart-tooltip-border)",
                        color: "var(--chart-tooltip-text)",
                        borderRadius: "12px",
                        fontSize: "12px",
                      }}
                    />
                    <Area type="monotone" dataKey="upperFence" name={`Upper Threshold (${activeUnit})`} stroke="var(--chart-accent)" strokeWidth={2} strokeDasharray="4 4" fill="var(--chart-accent)" fillOpacity={0.12} isAnimationActive={false} />
                    <Area type="monotone" dataKey="median" name={`Typical Hourly (${activeUnit})`} stroke="var(--chart-stroke)" strokeWidth={2.5} fill="url(#analyticsHourlyFill)" isAnimationActive={false} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </article>
          </section>

          {/* Weekday/Weekend or Campus Building Comparison */}
          {(dayTypeComparison.length > 0 || campusBuildingComparison.length > 1) && (
            <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {dayTypeComparison.length > 0 && (
                <article className="bg-surface-card border border-border rounded-2xl p-6 shadow-sm flex flex-col gap-3">
                  <div>
                    <h2 className="font-display text-headline-sm text-on-surface">
                      Weekday vs Weekend Average
                    </h2>
                    <p className="font-body text-body-sm text-on-surface-muted">
                      Average daily energy usage by schedule type
                    </p>
                  </div>
                  <div className="h-52 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={dayTypeComparison} margin={{ top: 10, right: 16, left: -8, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="4 4" stroke="var(--chart-grid)" vertical={false} />
                        <XAxis dataKey="label" tick={{ fill: "var(--chart-tick)", fontSize: 12 }} axisLine={{ stroke: "var(--chart-grid)" }} tickLine={false} />
                        <YAxis tick={{ fill: "var(--chart-tick)", fontSize: 11 }} axisLine={false} tickLine={false} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: "var(--chart-tooltip-bg)",
                            borderColor: "var(--chart-tooltip-border)",
                            color: "var(--chart-tooltip-text)",
                            borderRadius: "12px",
                            fontSize: "12px",
                          }}
                        />
                        <Bar dataKey="average" name={`Average (${activeUnit})`} fill="var(--chart-stroke)" radius={[6, 6, 0, 0]} isAnimationActive={false} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </article>
              )}

              {campusBuildingComparison.length > 1 && (
                <article className="bg-surface-card border border-border rounded-2xl p-6 shadow-sm flex flex-col gap-3">
                  <div>
                    <h2 className="font-display text-headline-sm text-on-surface">
                      Building Comparison
                    </h2>
                    <p className="font-body text-body-sm text-on-surface-muted">
                      Total measured kWh across your campus buildings
                    </p>
                  </div>
                  <div className="h-52 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={campusBuildingComparison} margin={{ top: 10, right: 16, left: -8, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="4 4" stroke="var(--chart-grid)" vertical={false} />
                        <XAxis dataKey="building" tick={{ fill: "var(--chart-tick)", fontSize: 12 }} axisLine={{ stroke: "var(--chart-grid)" }} tickLine={false} />
                        <YAxis tick={{ fill: "var(--chart-tick)", fontSize: 11 }} axisLine={false} tickLine={false} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: "var(--chart-tooltip-bg)",
                            borderColor: "var(--chart-tooltip-border)",
                            color: "var(--chart-tooltip-text)",
                            borderRadius: "12px",
                            fontSize: "12px",
                          }}
                        />
                        <Bar dataKey="total" name="Measured (kWh)" fill="var(--chart-stroke)" radius={[6, 6, 0, 0]} isAnimationActive={false} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </article>
              )}
            </section>
          )}

          {/* Optional Collapsible Hourly Breakdown */}
          <section className="bg-surface-card border border-border rounded-2xl shadow-sm overflow-hidden">
            <div className="p-lg border-b border-border flex items-center justify-between gap-sm">
              <div>
                <h2 className="font-display text-headline-sm text-on-surface">
                  Hourly Usage Summary ({activeTimezone})
                </h2>
                <p className="font-body text-body-sm text-on-surface-muted">
                  Typical values and expected upper limits for each hour of the day
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowHoursTable((p) => !p)}
                className="font-label text-label-md text-primary hover:underline"
              >
                {showHoursTable ? "Hide Breakdown" : "View Breakdown"}
              </button>
            </div>

            {showHoursTable && (
              <div className="overflow-x-auto max-h-96">
                <table className="w-full text-left border-collapse">
                  <thead className="sticky top-0 bg-surface border-b border-border">
                    <tr>
                      <th className="px-md py-sm font-label text-label-md text-on-surface-muted">Hour</th>
                      <th className="px-md py-sm font-label text-label-md text-on-surface-muted">Readings</th>
                      <th className="px-md py-sm font-label text-label-md text-on-surface-muted">Typical</th>
                      <th className="px-md py-sm font-label text-label-md text-on-surface-muted">Expected Max</th>
                      <th className="px-md py-sm font-label text-label-md text-on-surface-muted">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border tabular-nums">
                    {activeAnalysis.baselineByHour.map((row) => (
                      <tr key={row.hour} className="hover:bg-pale-sky/40">
                        <td className="px-md py-sm font-title text-title-md text-on-surface">{row.hourLabel}</td>
                        <td className="px-md py-sm font-body text-body-md">{row.sampleCount}</td>
                        <td className="px-md py-sm font-title text-title-md text-primary">
                          {row.median} {activeUnit}
                        </td>
                        <td className="px-md py-sm font-body text-body-md text-terracotta-deep">
                          {row.upperFence} {activeUnit}
                        </td>
                        <td className="px-md py-sm">
                          <span
                            className={cn(
                              "px-2 py-0.5 rounded-full font-label text-[11px]",
                              row.hasSufficientSamples
                                ? "bg-efficient-container text-on-efficient-container"
                                : "bg-warning-container text-on-warning-container"
                            )}
                          >
                            {row.hasSufficientSamples ? "Baseline Active" : "Collecting Data"}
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

      {showDatasetInfo && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-md modal-backdrop"
          onClick={(e) => e.target === e.currentTarget && setShowDatasetInfo(false)}
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-surface-card border border-border rounded-2xl w-full max-w-md p-6 shadow-2xl animate-scale-in space-y-md">
            <div className="flex items-center justify-between border-b border-border pb-sm">
              <h2 className="font-display text-headline-sm text-on-surface">Dataset Details</h2>
              <button
                type="button"
                onClick={() => setShowDatasetInfo(false)}
                aria-label="Close modal"
                className="p-1.5 rounded-sm text-on-surface-muted hover:bg-pale-sky"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-sm text-body-sm text-on-surface-muted">
              <p>
                <strong className="text-on-surface">Source:</strong>{" "}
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
                  GitHub Repository
                </a>
                )
              </p>
              <p>
                <strong className="text-on-surface">Selected Building:</strong> {displayBuildingName}
              </p>
              <p>
                <strong className="text-on-surface">Original Dataset ID:</strong>{" "}
                {activeMeter?.originalBuildingId || activeMeter?.buildingName || "—"}
              </p>
              <p>
                <strong className="text-on-surface">Building Local Timezone:</strong>{" "}
                {activeTimezone}
              </p>
              <p>
                <strong className="text-on-surface">Measurement Period:</strong>{" "}
                {formatZonedShort(verifiedStart, activeTimezone)} –{" "}
                {formatZonedShort(verifiedEnd, activeTimezone)}
              </p>
              <p>
                <strong className="text-on-surface">Missing Intervals:</strong>{" "}
                {typeof metaExtra.missing_pct === "number" ? `${metaExtra.missing_pct}%` : "0%"} (gaps
                preserved without interpolation).
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
