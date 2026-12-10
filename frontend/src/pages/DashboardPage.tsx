import { useMemo, useState } from "react";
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
import {
  Building2,
  ClipboardEdit,
  Compass,
  Info,
  Plus,
  RefreshCw,
  Upload,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useApp } from "@/context/AppContext";
import { useToast } from "@/components/ui/Toast";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import { ClassroomFormModal } from "@/components/classrooms/ClassroomFormModal";
import { CampusMeterSetupModal } from "@/components/energy/CampusMeterSetupModal";
import { ManualReadingModal } from "@/components/energy/ManualReadingModal";
import { CsvImportModal } from "@/components/energy/CsvImportModal";
import { OccupancyLogModal } from "@/components/energy/OccupancyLogModal";
import type { Alert, ClassroomFormInput } from "@/types";
import { getDisplayBuildingName } from "@/utils/demoBuildingNames";
import { cn } from "@/lib/utils";

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function formatZonedShortDate(iso?: string | null, timeZone = "UTC"): string {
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
    activeAnalysis,
    alerts,
    recommendations,
    isLoading,
    isRefreshing,
    refreshData,
    addClassroom,
  } = useApp();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [chartView, setChartView] = useState<"daily" | "hourly">("daily");
  const [showDatasetInfo, setShowDatasetInfo] = useState(false);
  const [selectedAlert, setSelectedAlert] = useState<Alert | null>(null);
  const [showAddRoom, setShowAddRoom] = useState(false);
  const [isAddingRoom, setIsAddingRoom] = useState(false);
  const [showMeterModal, setShowMeterModal] = useState(false);
  const [showManualModal, setShowManualModal] = useState(false);
  const [showCsvModal, setShowCsvModal] = useState(false);
  const [showOccModal, setShowOccModal] = useState(false);

  const isDemo = dataMode === "reference";
  const activeMeters = isDemo ? referenceMeters : campusMeters;
  const selectedMeterId = isDemo ? selectedReferenceMeterId : selectedCampusMeterId;
  const setSelectedMeterId = isDemo ? setSelectedReferenceMeterId : setSelectedCampusMeterId;
  const activeMeter = activeMeters.find((m) => m.id === selectedMeterId) || null;
  const activeSource = isDemo ? referenceSources[0] || null : campusSources[0] || null;
  const hasCampusData = campusMeters.length > 0 && campusReadings.length > 0;
  const hasSelectedMeterReadings = Boolean(activeAnalysis && activeAnalysis.totalReadings > 0);
  const isHourlyKwh = (activeAnalysis?.measurementType || activeMeter?.measurementType) === "hourly_kwh";
  const displayBuildingName = isDemo
    ? getDisplayBuildingName(activeMeter?.buildingName, activeMeter?.originalBuildingId)
    : activeMeter?.buildingName || "Active Meter";

  const activeChartSeries = useMemo(() => {
    if (chartView === "daily") {
      return (activeAnalysis?.dailySeries || []).slice(-60).map((d) => ({
        label: d.date,
        measured: d.totalOrAvg,
        reference: d.baselineMedian,
      }));
    }
    return (activeAnalysis?.baselineByHour || []).map((b) => ({
      label: b.hourLabel,
      measured: b.median,
      reference: b.upperFence,
    }));
  }, [chartView, activeAnalysis?.dailySeries, activeAnalysis?.baselineByHour]);

  const dailyAvg = useMemo(() => {
    const series = activeAnalysis?.dailySeries || [];
    if (series.length === 0) return activeAnalysis?.averageValue ?? 0;
    const sum = series.reduce((s, d) => s + d.totalOrAvg, 0);
    return Math.round((sum / series.length) * 10) / 10;
  }, [activeAnalysis?.dailySeries, activeAnalysis?.averageValue]);

  if (isLoading || !college) {
    return <DashboardSkeleton />;
  }

  const firstName =
    (profile?.full_name || user?.user_metadata?.full_name || "Administrator")
      .trim()
      .split(/\s+/)[0] || "Administrator";

  const metaExtra = (activeMeter?.metadata || {}) as Record<string, unknown>;
  const activeTimezone = activeMeter?.timezone || "UTC";
  const periodStart =
    activeAnalysis?.periodStart ||
    (typeof metaExtra.first_timestamp_utc === "string" ? metaExtra.first_timestamp_utc : null);
  const periodEnd =
    activeAnalysis?.periodEnd ||
    (typeof metaExtra.last_timestamp_utc === "string" ? metaExtra.last_timestamp_utc : null);

  const topRec = recommendations[0] || null;
  const topAnomaly = activeAnalysis?.anomalies[0] || null;
  const showVacantCard = Boolean(
    activeAnalysis?.idleReport.available && (activeAnalysis.idleReport.vacantIntervalsCount ?? 0) > 0
  );

  const handleCreateClassroom = async (input: ClassroomFormInput) => {
    setIsAddingRoom(true);
    try {
      const created = await addClassroom(input);
      setShowAddRoom(false);
      showToast({
        title: "Classroom Added",
        message: `${created.name} added to ${college.institution_name}.`,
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

  const activeUnit = activeAnalysis?.unit || activeMeter?.unit || "kWh";

  return (
    <div className="flex flex-col gap-lg animate-fade-in">
      {/* Header + Two Simple Experiences */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-md">
        <div>
          <h1 className="font-display text-headline-lg-mobile md:text-headline-lg text-on-surface">
            {getGreeting()}, {firstName}.
          </h1>
          <p className="font-body text-body-md text-on-surface-muted mt-xs">
            {isDemo ? (
              "Explore historical building data"
            ) : (
              <>
                <span className="font-medium text-on-surface">{college.institution_name}</span>
                {college.campus_name ? ` · ${college.campus_name}` : ""}
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-sm shrink-0">
          <div
            className="inline-flex rounded-full bg-surface-card border border-border p-1"
            role="group"
            aria-label="Experience Switcher"
          >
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

          <button
            type="button"
            onClick={refreshData}
            disabled={isRefreshing || isLoadingReference}
            aria-label="Refresh dashboard"
            className="inline-flex items-center gap-xs px-md py-xs min-h-[40px] rounded-[10px] bg-surface-card border border-border font-label text-label-md text-on-surface hover:bg-pale-sky disabled:opacity-50"
          >
            <RefreshCw
              className={cn("h-4 w-4", (isRefreshing || isLoadingReference) && "animate-spin")}
            />
            Refresh
          </button>
        </div>
      </div>

      {/* Compact Control Strip (Sample Building picker or Campus Actions) */}
      {isDemo ? (
        <section className="bg-surface-card border border-border rounded-lg px-md py-sm flex flex-wrap items-center justify-between gap-sm">
          <div className="flex flex-wrap items-center gap-sm">
            <label className="flex items-center gap-xs">
              <span className="font-label text-label-md text-on-surface-muted whitespace-nowrap">
                Sample Building:
              </span>
              <select
                aria-label="Select active meter"
                value={selectedMeterId || ""}
                onChange={(e) => setSelectedMeterId(e.target.value)}
                className="px-md py-xs min-h-[38px] rounded-[10px] bg-surface border border-border font-label text-label-md text-on-surface"
              >
                {activeMeters.map((m) => (
                  <option key={m.id} value={m.id}>
                    {getDisplayBuildingName(m.buildingName, m.originalBuildingId)}
                    {m.primarySpaceUse ? ` (${m.primarySpaceUse})` : ""} · {m.unit}
                  </option>
                ))}
              </select>
            </label>

            {periodStart && periodEnd && (
              <span className="font-body text-body-sm text-on-surface-muted">
                {formatZonedShortDate(periodStart, activeTimezone)} –{" "}
                {formatZonedShortDate(periodEnd, activeTimezone)}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowDatasetInfo(true)}
            className="inline-flex items-center gap-1.5 font-label text-label-sm text-primary hover:underline"
          >
            <Info className="h-3.5 w-3.5" />
            Dataset Details
          </button>
        </section>
      ) : (
        <section className="flex flex-wrap items-center justify-between gap-sm">
          <div className="flex flex-wrap items-center gap-sm">
            <button
              type="button"
              onClick={() => setShowMeterModal(true)}
              className="px-md py-xs min-h-[38px] inline-flex items-center gap-xs rounded-[10px] border border-border bg-surface-card font-label text-label-md text-on-surface hover:bg-pale-sky"
            >
              <Plus className="h-4 w-4 text-primary" />
              Add Meter
            </button>
            <button
              type="button"
              onClick={() => setShowManualModal(true)}
              className="px-md py-xs min-h-[38px] inline-flex items-center gap-xs rounded-[10px] border border-border bg-surface-card font-label text-label-md text-on-surface hover:bg-pale-sky"
            >
              <ClipboardEdit className="h-4 w-4 text-primary" />
              Enter Reading
            </button>
            <button
              type="button"
              onClick={() => setShowCsvModal(true)}
              className="px-md py-xs min-h-[38px] inline-flex items-center gap-xs rounded-[10px] bg-primary text-on-primary font-label text-label-md hover:bg-slate-blue"
            >
              <Upload className="h-4 w-4" />
              Import CSV
            </button>
            <button
              type="button"
              onClick={() => setShowOccModal(true)}
              className="px-md py-xs min-h-[38px] inline-flex items-center gap-xs rounded-[10px] border border-border bg-surface-card font-label text-label-md text-on-surface hover:bg-pale-sky"
            >
              <Users className="h-4 w-4 text-primary" />
              Log Occupancy
            </button>
          </div>

          {activeMeters.length > 0 && (
            <label className="flex items-center gap-xs">
              <span className="font-label text-label-sm text-on-surface-muted whitespace-nowrap">
                Meter:
              </span>
              <select
                aria-label="Select active meter"
                value={selectedMeterId || ""}
                onChange={(e) => setSelectedMeterId(e.target.value)}
                className="px-md py-xs min-h-[38px] rounded-[10px] bg-surface-card border border-border font-label text-label-md text-on-surface"
              >
                {activeMeters.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.meterCode} · {m.buildingName} ({m.unit})
                  </option>
                ))}
              </select>
            </label>
          )}
        </section>
      )}

      {/* Clean Empty State for My Campus before readings exist for selected meter */}
      {!isDemo && (!hasCampusData || !hasSelectedMeterReadings) ? (
        <section className="rounded-lg border border-dashed border-border bg-surface-card p-2xl text-center flex flex-col items-center justify-center gap-md">
          <div className="w-14 h-14 rounded-full bg-pale-sky border border-border flex items-center justify-center text-primary">
            <span className="material-symbols-outlined text-[28px]" aria-hidden="true">
              electric_meter
            </span>
          </div>
          <div className="max-w-lg space-y-xs">
            <h2 className="font-display text-headline-md text-on-surface">
              {campusMeters.length === 0
                ? "Your campus dashboard is ready."
                : `No readings yet for ${activeMeter?.meterCode || "this meter"}.`}
            </h2>
            <p className="font-body text-body-md text-on-surface-muted">
              {campusMeters.length === 0
                ? `Add your first meter reading to start tracking energy usage for ${college.institution_name}.`
                : `Meter ${activeMeter?.meterCode || ""} (${activeMeter?.buildingName || ""}) is configured for ${college.institution_name}, but has no readings yet. Enter a meter reading or import a CSV spreadsheet to view charts.`}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-sm pt-xs">
            <button
              type="button"
              onClick={() =>
                campusMeters.length === 0 ? setShowMeterModal(true) : setShowManualModal(true)
              }
              className="px-lg py-sm min-h-[42px] rounded-[10px] bg-primary text-on-primary font-label text-label-md hover:bg-slate-blue"
            >
              {campusMeters.length === 0 ? "Add Electricity Meter" : "Enter Meter Reading"}
            </button>
            {campusMeters.length > 0 && (
              <button
                type="button"
                onClick={() => setShowCsvModal(true)}
                className="px-lg py-sm min-h-[42px] rounded-[10px] border border-border bg-surface text-on-surface font-label text-label-md hover:bg-pale-sky"
              >
                Import CSV
              </button>
            )}
            <button
              type="button"
              onClick={() => setDataMode("reference")}
              className="px-lg py-sm min-h-[42px] rounded-[10px] border border-border bg-surface text-on-surface font-label text-label-md hover:bg-pale-sky"
            >
              Explore Demo
            </button>
          </div>
        </section>
      ) : (
        <>
          {/* Clean KPI Row (Only meaningful calculated metrics) */}
          <section
            className={cn(
              "grid grid-cols-1 sm:grid-cols-2 gap-md",
              showVacantCard ? "lg:grid-cols-5" : "lg:grid-cols-4"
            )}
          >
            <article
              onClick={() => navigate("/analytics")}
              className="min-w-0 bg-primary text-on-primary rounded-lg p-md shadow-sm flex flex-col justify-between gap-sm cursor-pointer hover:bg-primary/95 transition-colors"
            >
              <span className="font-label text-label-md text-mist-blue">
                {activeAnalysis?.totalConsumption !== null ? "Total Energy" : "Average Reading"}
              </span>
              <div>
                <p className="font-title text-headline-md text-on-primary tabular-nums">
                  {activeAnalysis?.totalConsumption !== null
                    ? `${activeAnalysis?.totalConsumption?.toLocaleString() ?? 0} ${activeUnit}`
                    : `${activeAnalysis?.averageValue ?? 0} ${activeUnit}`}
                </p>
                <p className="font-body text-body-sm text-mist-blue mt-xs">
                  {activeAnalysis?.totalReadings?.toLocaleString() || 0} readings
                </p>
              </div>
            </article>

            <article className="min-w-0 bg-surface-card border border-border rounded-lg p-md shadow-sm flex flex-col justify-between gap-sm">
              <span className="font-label text-label-md text-on-surface-muted">
                {activeAnalysis?.totalConsumption !== null
                  ? "Average Daily Energy"
                  : "Average Reading"}
              </span>
              <div>
                <p className="font-title text-headline-md text-on-surface tabular-nums">
                  {dailyAvg.toLocaleString()} {activeUnit}
                </p>
                <p className="font-body text-body-sm text-on-surface-muted mt-xs">
                  {isHourlyKwh ? "Typical hourly reading" : "Typical reading"}:{" "}
                  {activeAnalysis?.medianValue ?? "—"} {activeUnit}
                </p>
              </div>
            </article>

            <article className="min-w-0 bg-surface-card border border-border rounded-lg p-md shadow-sm flex flex-col justify-between gap-sm">
              <span className="font-label text-label-md text-on-surface-muted">
                {isHourlyKwh ? "Peak Hourly Usage" : "Peak Reading"}
              </span>
              <div>
                <p className="font-title text-headline-md text-on-surface tabular-nums">
                  {activeAnalysis?.peakValue ?? "—"} {activeUnit}
                </p>
                <p className="font-body text-body-sm text-on-surface-muted mt-xs">
                  {isHourlyKwh ? "Highest recorded hourly reading" : "Highest recorded reading"}
                </p>
              </div>
            </article>

            {showVacantCard && (
              <article className="min-w-0 bg-surface-card border border-border rounded-lg p-md shadow-sm flex flex-col justify-between gap-sm">
                <span className="font-label text-label-md text-on-surface-muted">
                  Unoccupied Usage
                </span>
                <div>
                  <p className="font-title text-headline-md text-efficient tabular-nums">
                    {activeAnalysis?.idleReport.idleEnergyTotal} {activeAnalysis?.idleReport.unit}
                  </p>
                  <p className="font-body text-body-sm text-on-surface-muted mt-xs">
                    {activeAnalysis?.idleReport.vacantIntervalsCount} logged vacant hrs
                  </p>
                </div>
              </article>
            )}

            <article
              onClick={() => navigate("/alerts")}
              className="min-w-0 bg-surface-card border border-border rounded-lg p-md shadow-sm flex flex-col justify-between gap-sm cursor-pointer hover:border-danger/40 transition-colors"
            >
              <span className="font-label text-label-md text-on-surface-muted">Alerts</span>
              <div>
                <p className="font-title text-headline-md text-on-danger-container tabular-nums">
                  {alerts.length < 10 ? `0${alerts.length}` : alerts.length}
                </p>
                <p className="font-body text-body-sm text-on-surface-muted mt-xs">
                  {alerts.length > 0 ? "Unusual usage flagged" : "All readings normal"}
                </p>
              </div>
            </article>
          </section>

          {/* Energy Consumption Trend + Key Finding Card (Restored Editorial 8 + 4 Grid) */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-lg items-stretch">
            <article className="lg:col-span-8 min-w-0 bg-surface-card border border-border rounded-lg p-lg shadow-sm flex flex-col gap-md">
              <div className="flex flex-wrap items-center justify-between gap-sm">
                <div>
                  <h2 className="font-display text-headline-sm text-on-surface">
                    Energy Consumption Trend
                  </h2>
                  <p className="font-body text-body-sm text-on-surface-muted">
                    {displayBuildingName} ·{" "}
                    {chartView === "daily"
                      ? `Daily consumption (${activeUnit})`
                      : `Hourly consumption pattern (${activeUnit})`}
                  </p>
                </div>

                <div className="flex items-center gap-sm">
                  {isLoadingReference && (
                    <span className="font-label text-label-sm text-primary">Loading...</span>
                  )}
                  <div className="inline-flex rounded-full bg-surface border border-border p-xs">
                    <button
                      type="button"
                      onClick={() => setChartView("daily")}
                      className={cn(
                        "px-sm py-xs rounded-full font-label text-label-md transition-colors",
                        chartView === "daily"
                          ? "bg-primary text-on-primary"
                          : "text-on-surface-muted hover:text-on-surface"
                      )}
                    >
                      Daily
                    </button>
                    <button
                      type="button"
                      onClick={() => setChartView("hourly")}
                      className={cn(
                        "px-sm py-xs rounded-full font-label text-label-md transition-colors",
                        chartView === "hourly"
                          ? "bg-primary text-on-primary"
                          : "text-on-surface-muted hover:text-on-surface"
                      )}
                    >
                      Hourly
                    </button>
                  </div>
                </div>
              </div>

              {activeChartSeries.length === 0 ? (
                <div className="h-60 flex items-center justify-center text-body-md text-on-surface-muted">
                  Add more readings to plot this consumption trend.
                </div>
              ) : (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={activeChartSeries}
                      margin={{ top: 10, right: 12, left: -8, bottom: 0 }}
                    >
                      <defs>
                        <linearGradient id="wattwiseEnergyFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#DCE9EF" stopOpacity={0.85} />
                          <stop offset="95%" stopColor="#DCE9EF" stopOpacity={0.08} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="4 4" stroke="#E8E3DA" vertical={false} />
                      <XAxis
                        dataKey="label"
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
                      {chartView === "daily" ? (
                        <>
                          <Area
                            type="monotone"
                            dataKey="reference"
                            name={`Expected Baseline (${activeUnit})`}
                            stroke="#9DB8C7"
                            strokeWidth={2}
                            strokeDasharray="5 5"
                            fill="transparent"
                            isAnimationActive={false}
                          />
                          <Area
                            type="monotone"
                            dataKey="measured"
                            name={`Measured (${activeUnit})`}
                            stroke="#5D87A1"
                            strokeWidth={2.5}
                            fill="url(#wattwiseEnergyFill)"
                            activeDot={{ r: 5, fill: "#B77B69", stroke: "#FFFFFF", strokeWidth: 2 }}
                            isAnimationActive={false}
                          />
                        </>
                      ) : (
                        <>
                          <Area
                            type="monotone"
                            dataKey="reference"
                            name={`Upper Expected Range (${activeUnit})`}
                            stroke="#B77B69"
                            strokeWidth={2}
                            strokeDasharray="5 5"
                            fill="#FAF0DF"
                            fillOpacity={0.25}
                            isAnimationActive={false}
                          />
                          <Area
                            type="monotone"
                            dataKey="measured"
                            name={`Typical Hourly (${activeUnit})`}
                            stroke="#5D87A1"
                            strokeWidth={2.5}
                            fill="url(#wattwiseEnergyFill)"
                            isAnimationActive={false}
                          />
                        </>
                      )}
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </article>

            {/* Key Finding & Recommendation Card */}
            <article className="lg:col-span-4 min-w-0 overflow-hidden bg-pale-sky border border-border rounded-lg p-lg shadow-sm flex flex-col justify-between gap-md">
              <div className="flex flex-col gap-md min-w-0">
                <div className="flex items-center justify-between gap-sm">
                  <span className="font-label text-label-sm uppercase tracking-wider text-terracotta-deep">
                    Key Finding
                  </span>
                  <span
                    className={cn(
                      "px-sm py-xs rounded-full font-label text-label-sm shrink-0",
                      topAnomaly
                        ? "bg-danger-container text-on-danger-container"
                        : "bg-efficient-container text-on-efficient-container"
                    )}
                  >
                    {topAnomaly ? `${topAnomaly.severity} alert` : "Normal"}
                  </span>
                </div>

                <h2 className="font-display text-headline-sm xl:text-headline-md text-on-surface break-words">
                  {topRec
                    ? topRec.problem
                    : topAnomaly
                      ? `Spike in ${getDisplayBuildingName(topAnomaly.buildingName)}`
                      : "Consumption is within normal bounds."}
                </h2>

                <p className="font-body text-body-md text-on-surface-muted leading-relaxed break-words">
                  {topRec
                    ? topRec.reason
                    : alerts[0]?.shortReason || "No unusual usage spikes were detected across your recorded readings."}
                </p>

                <div className="rounded-lg bg-surface-card border border-border p-md">
                  <p className="font-label text-label-md text-on-surface">Suggested Action</p>
                  <p className="font-body text-body-sm text-on-surface-muted mt-xs break-words">
                    {topRec
                      ? topRec.suggestedAction
                      : "Review hourly patterns in Analytics or add occupancy schedules to uncover off-hours waste."}
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-xs">
                <Link
                  to="/recommendations"
                  className="w-full min-h-[40px] inline-flex items-center justify-center gap-xs px-md py-sm rounded-full bg-primary text-on-primary font-label text-label-md hover:bg-slate-blue transition-colors"
                >
                  View Recommendations →
                </Link>
                <Link
                  to="/analytics"
                  className="w-full py-xs text-center font-label text-label-md text-primary hover:underline"
                >
                  Open Detailed Analytics
                </Link>
              </div>
            </article>
          </section>
        </>
      )}

      {/* Bottom Overview Split (7 + 5) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-lg items-start">
        {isDemo ? (
          <article className="lg:col-span-7 min-w-0 bg-surface-card border border-border rounded-lg shadow-sm overflow-hidden">
            <div className="p-lg border-b border-border flex items-center justify-between gap-sm">
              <h2 className="font-display text-headline-sm text-on-surface">Sample Buildings</h2>
              <span className="font-body text-body-sm text-on-surface-muted">
                {referenceMeters.length} sample buildings
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border bg-surface">
                    <th className="px-md py-sm font-label text-label-md text-on-surface-muted">
                      Building
                    </th>
                    <th className="px-md py-sm font-label text-label-md text-on-surface-muted">
                      Category
                    </th>
                    <th className="px-md py-sm font-label text-label-md text-on-surface-muted">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {referenceMeters.map((m) => {
                    const isSelected = m.id === selectedMeterId;
                    return (
                      <tr
                        key={m.id}
                        className={cn(
                          "hover:bg-pale-sky/40 transition-colors",
                          isSelected && "bg-pale-sky/50"
                        )}
                      >
                        <td className="px-md py-md font-title text-title-md text-on-surface">
                          {getDisplayBuildingName(m.buildingName, m.originalBuildingId)}
                        </td>
                        <td className="px-md py-md font-body text-body-md text-on-surface-muted">
                          {m.primarySpaceUse || "Academic Building"}
                        </td>
                        <td className="px-md py-md">
                          <button
                            type="button"
                            onClick={() => setSelectedReferenceMeterId(m.id)}
                            className={cn(
                              "font-label text-label-md",
                              isSelected
                                ? "text-efficient font-semibold"
                                : "text-primary hover:underline"
                            )}
                          >
                            {isSelected ? "Viewing" : "Inspect"}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </article>
        ) : (
          <article className="lg:col-span-7 min-w-0 bg-surface-card border border-border rounded-lg shadow-sm overflow-hidden">
            <div className="p-lg border-b border-border flex items-center justify-between gap-sm">
              <h2 className="font-display text-headline-sm text-on-surface">
                Campus Spaces ({classrooms.length})
              </h2>
              <div className="flex items-center gap-sm">
                <button
                  type="button"
                  onClick={() => setShowAddRoom(true)}
                  className="font-label text-label-md text-primary hover:underline"
                >
                  + Add Classroom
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
                No classrooms added yet. Click &ldquo;+ Add Classroom&rdquo; to configure your
                campus spaces.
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
                        Occupancy
                      </th>
                      <th className="px-md py-sm font-label text-label-md text-on-surface-muted">
                        Details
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
                            : "No readings"}
                        </td>
                        <td className="px-md py-md font-body text-body-md tabular-nums">
                          {room.hasOccupancyData
                            ? `${room.occupancy} / ${room.capacity}`
                            : "Not logged"}
                        </td>
                        <td className="px-md py-md">
                          <Link
                            to={`/classrooms/${room.id}`}
                            className="font-label text-label-md text-primary hover:underline"
                          >
                            View
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </article>
        )}

        {/* Recent Alerts */}
        <article className="lg:col-span-5 min-w-0 bg-surface-card border border-border rounded-lg p-lg shadow-sm flex flex-col gap-md">
          <div className="flex items-center justify-between gap-sm">
            <h2 className="font-display text-headline-sm text-on-surface">Recent Alerts</h2>
            <Link to="/alerts" className="font-label text-label-md text-primary hover:underline">
              View All →
            </Link>
          </div>
          {alerts.length > 0 ? (
            <div className="flex flex-col gap-sm">
              {alerts.slice(0, 4).map((a) => (
                <div
                  key={a.id}
                  className="p-md rounded-lg bg-surface border border-border space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-sm">
                    <p className="font-title text-title-md text-on-surface truncate">
                      {a.roomName}
                    </p>
                    <span
                      className={cn(
                        "px-2 py-0.5 rounded-full font-label text-[11px] capitalize shrink-0",
                        a.severity === "critical"
                          ? "bg-danger-container text-on-danger-container"
                          : "bg-warning-container text-on-warning-container"
                      )}
                    >
                      {a.severity}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-xs text-body-sm text-on-surface">
                    <span className="font-medium tabular-nums">
                      {a.measuredLabel || a.message}
                    </span>
                    {a.dateLabel && (
                      <span className="text-on-surface-muted tabular-nums">
                        {a.dateLabel} · {a.timeLabel}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-sm">
                    <p className="font-body text-body-sm text-on-surface-muted line-clamp-1">
                      {a.shortReason || a.message}
                    </p>
                    {a.explanation && (
                      <button
                        type="button"
                        onClick={() => setSelectedAlert(a)}
                        className="font-label text-label-sm text-primary hover:underline shrink-0"
                      >
                        Details
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="font-body text-body-md text-on-surface-muted">
              No unusual energy spikes detected yet.
            </p>
          )}
        </article>
      </section>

      {/* Lightweight Dataset Details Modal (keeps attribution & original ID accessible) */}
      {showDatasetInfo && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-md modal-backdrop"
          onClick={(e) => e.target === e.currentTarget && setShowDatasetInfo(false)}
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-surface-card border border-border rounded-lg w-full max-w-md p-lg shadow-2xl animate-scale-in space-y-md">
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
                <strong className="text-on-surface">Dataset Source:</strong>{" "}
                {activeSource?.sourceName || "Building Data Genome Project (BDG1)"}{" "}
                (<a
                  href={
                    activeSource?.sourceReference ||
                    "https://github.com/buds-lab/the-building-data-genome-project"
                  }
                  target="_blank"
                  rel="noreferrer"
                  className="text-primary underline"
                >
                  GitHub Repository
                </a>)
              </p>
              <p>
                <strong className="text-on-surface">Selected Building:</strong>{" "}
                {displayBuildingName} ({activeMeter?.primarySpaceUse || "Academic"})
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
                {formatZonedShortDate(periodStart, activeTimezone)} –{" "}
                {formatZonedShortDate(periodEnd, activeTimezone)}
              </p>
              <p>
                <strong className="text-on-surface">Completeness:</strong>{" "}
                {activeAnalysis?.totalReadings?.toLocaleString() || 0} measured intervals (
                {typeof metaExtra.missing_pct === "number" ? `${metaExtra.missing_pct}%` : "0%"}{" "}
                missing gaps preserved without interpolation).
              </p>
              <p className="pt-xs border-t border-border">
                Historical sample buildings are kept strictly separate from your campus workspace.
                Carbon and cost figures are omitted unless regional factors and tariffs are configured.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Detailed Alert Explanation Modal */}
      {selectedAlert && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-md modal-backdrop"
          onClick={(e) => e.target === e.currentTarget && setSelectedAlert(null)}
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-surface-card border border-border rounded-lg w-full max-w-md p-lg shadow-2xl animate-scale-in space-y-md">
            <div className="flex items-center justify-between border-b border-border pb-sm">
              <h2 className="font-display text-headline-sm text-on-surface">
                Alert Details — {selectedAlert.roomName}
              </h2>
              <button
                type="button"
                onClick={() => setSelectedAlert(null)}
                aria-label="Close modal"
                className="p-1.5 rounded-sm text-on-surface-muted hover:bg-pale-sky"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-sm text-body-sm text-on-surface-muted">
              {selectedAlert.dateLabel && (
                <p>
                  <strong className="text-on-surface">Date &amp; Time:</strong>{" "}
                  {selectedAlert.dateLabel} · {selectedAlert.timeLabel}
                </p>
              )}
              {selectedAlert.measuredLabel && (
                <p>
                  <strong className="text-on-surface">Measured Energy:</strong>{" "}
                  {selectedAlert.measuredLabel}
                </p>
              )}
              {selectedAlert.shortReason && (
                <p>
                  <strong className="text-on-surface">Summary:</strong> {selectedAlert.shortReason}
                </p>
              )}
              <div className="rounded-md bg-surface border border-border p-sm">
                <p className="font-label text-label-sm text-on-surface mb-1">
                  Detailed Statistical Calculation
                </p>
                <p className="text-body-sm text-on-surface-muted leading-relaxed">
                  {selectedAlert.explanation || selectedAlert.message}
                </p>
              </div>
            </div>
          </div>
        </div>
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
