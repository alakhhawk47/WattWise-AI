import { useState, useEffect, useMemo } from "react";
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
import { Plus, RefreshCw } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useDashboardData } from "@/hooks/useDashboardData";
import { useApp } from "@/context/AppContext";
import { useToast } from "@/components/ui/Toast";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import { AIHealthModal } from "@/components/dashboard/AIHealthModal";
import { ClassroomFormModal } from "@/components/classrooms/ClassroomFormModal";
import type { ClassroomFormInput } from "@/types";
import { cn } from "@/lib/utils";

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function getRelativeMinutes(date: Date): string {
  const mins = Math.max(0, Math.floor((Date.now() - date.getTime()) / 60000));
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} mins ago`;
  return `${Math.floor(mins / 60)}h ago`;
}

export function DashboardPage() {
  const { user, profile, college } = useAuth();
  const {
    classrooms,
    alerts,
    recommendations,
    summaryCards,
    chartData,
    isLoading,
    isRefreshing,
    lastUpdated,
    refresh,
  } = useDashboardData();
  const { addClassroom } = useApp();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [dateFilter, setDateFilter] = useState<"month" | "week">("month");
  const [chartPeriod, setChartPeriod] = useState<"daily" | "weekly" | "monthly">("weekly");
  const [showAIHealthModal, setShowAIHealthModal] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [isAddingRoom, setIsAddingRoom] = useState(false);
  const [secondsAgo, setSecondsAgo] = useState(0);

  useEffect(() => {
    setSecondsAgo(0);
    const timer = window.setInterval(() => setSecondsAgo((prev) => prev + 1), 1000);
    return () => window.clearInterval(timer);
  }, [lastUpdated]);

  const firstName = useMemo(() => {
    const raw = profile?.full_name || user?.user_metadata?.full_name || "Administrator";
    return raw.trim().split(/\s+/)[0] || "Administrator";
  }, [profile?.full_name, user?.user_metadata?.full_name]);

  const handleRefresh = () => {
    refresh();
    setTimeout(() => {
      showToast({
        title: "Telemetry Updated",
        message: "Simulated IoT readings and campus insights refreshed.",
        type: "success",
        duration: 2400,
      });
    }, 350);
  };

  const handleCreateFirstClassroom = async (input: ClassroomFormInput) => {
    setIsAddingRoom(true);
    try {
      const created = await addClassroom(input);
      setShowAddModal(false);
      showToast({
        title: "Classroom Added",
        message: `${created.name} is now monitored on your dashboard.`,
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

  // Compute dynamic KPI figures from live classrooms + alerts
  const metrics = useMemo(() => {
    const periodFactor = dateFilter === "week" ? 7 : 30;
    const totalPowerKw = classrooms.reduce((s, r) => s + r.currentPower, 0);
    const expectedPowerKw = classrooms.reduce((s, r) => s + r.expectedPower, 0);
    // Daily estimated kWh (~8 operational hours/day scaled with simulated intensity)
    const dailyKwh = Math.round(totalPowerKw * 6.5 * 10) / 10;
    const periodKwh = Math.round(dailyKwh * (dateFilter === "week" ? 1 : 4.2));
    const estCostInr = Math.round(periodKwh * 8);

    const avgOccupancy =
      classrooms.length > 0
        ? Math.round(
            classrooms.reduce((s, r) => {
              const pct = r.capacity > 0 ? Math.min(100, (r.occupancy / r.capacity) * 100) : 0;
              return s + pct;
            }, 0) / classrooms.length
          )
        : 0;

    const wastePowerKw = Math.max(0, totalPowerKw - expectedPowerKw);
    const savingsPct =
      totalPowerKw > 0
        ? Math.min(38, Math.max(6, Math.round((wastePowerKw / totalPowerKw) * 100 + 8)))
        : 0;

    const carbonCard = summaryCards.find((c) => c.title.toLowerCase().includes("carbon"));
    const carbonTonnes =
      classrooms.length > 0
        ? Math.round(((periodKwh * 0.82) / 1000) * 100) / 100
        : 0;

    const estSavedKwh = Math.round(periodKwh * (savingsPct / 100));
    const targetSaveKwh = Math.max(estSavedKwh + 60, Math.round(periodKwh * 0.25), 100);

    return {
      periodKwh,
      estCostInr,
      avgOccupancy,
      savingsPct,
      carbonTonnes,
      carbonCardLabel: carbonCard?.value || `${carbonTonnes} t`,
      estSavedKwh,
      targetSaveKwh,
      periodFactor,
    };
  }, [classrooms, dateFilter, summaryCards]);

  // Adapt chart series to selected horizon cleanly while keeping dailyEnergy dynamic source
  const overviewChartSeries = useMemo(() => {
    const base = chartData.dailyEnergy;
    if (chartPeriod === "daily") {
      return base.map((point) => ({
        label: point.hour,
        actual: point.actual,
        baseline: point.predicted,
      }));
    }
    if (chartPeriod === "weekly") {
      const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
      return days.map((day, idx) => {
        const src = base[idx % Math.max(base.length, 1)] || { actual: 18, predicted: 15 };
        const scale = day === "Sat" || day === "Sun" ? 4.2 : 8.5;
        return {
          label: day,
          actual: Math.round(src.actual * scale * 10) / 10,
          baseline: Math.round(src.predicted * scale * 10) / 10,
        };
      });
    }
    const weeks = ["Wk 1", "Wk 2", "Wk 3", "Wk 4"];
    return weeks.map((wk, idx) => {
      const src = base[(idx * 2) % Math.max(base.length, 1)] || { actual: 20, predicted: 17 };
      return {
        label: wk,
        actual: Math.round(src.actual * 42),
        baseline: Math.round(src.predicted * 42),
      };
    });
  }, [chartData.dailyEnergy, chartPeriod]);

  if (isLoading || !college) {
    return <DashboardSkeleton />;
  }

  const topRec = recommendations[0];
  const topAlert = alerts[0];
  const todayLabel = new Date().toLocaleDateString("en-IN", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  return (
    <div className="flex flex-col gap-lg animate-fade-in">
      {/* Editorial Dashboard Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-md">
        <div>
          <h1 className="font-display text-headline-lg-mobile md:text-headline-lg text-on-surface">
            {getGreeting()}, {firstName}.
          </h1>
          <p className="font-body text-body-md text-on-surface-muted mt-xs">
            Here&apos;s what&apos;s happening across your campus ·{" "}
            <span className="font-medium text-on-surface">{college.institution_name}</span>
            {college.campus_name ? ` (${college.campus_name})` : ""} · {todayLabel}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-sm shrink-0">
          <span
            className="inline-flex items-center gap-xs px-sm py-xs rounded-full bg-info-container text-on-info-container font-label text-label-md"
            title="Simulated IoT telemetry stream active. Hardware ESP32 ready."
          >
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
              sensors
            </span>
            Simulated Telemetry · {isRefreshing || secondsAgo === 0 ? "live" : `${secondsAgo}s`}
          </span>

          <select
            aria-label="Date filter"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value as "month" | "week")}
            className="px-md py-xs min-h-[40px] rounded-[10px] bg-surface-card border border-border font-label text-label-md text-on-surface focus:outline-none focus:border-primary"
          >
            <option value="month">This Month</option>
            <option value="week">This Week</option>
          </select>

          <button
            type="button"
            onClick={handleRefresh}
            disabled={isRefreshing || classrooms.length === 0}
            aria-label="Refresh telemetry"
            className="inline-flex items-center gap-xs px-md py-xs min-h-[40px] rounded-[10px] bg-surface-card border border-border font-label text-label-md text-on-surface hover:bg-pale-sky disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <RefreshCw className={cn("h-4 w-4", isRefreshing && "animate-spin")} />
            Refresh
          </button>
        </div>
      </div>

      {/* 6 KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-md">
        <article
          onClick={() => navigate("/analytics")}
          className="bg-primary text-on-primary rounded-lg p-md shadow-sm flex flex-col justify-between gap-sm cursor-pointer hover:bg-primary/95 transition-colors"
        >
          <span className="font-label text-label-md text-mist-blue">Total Energy</span>
          <div>
            <p className="font-title text-headline-md text-on-primary tabular-nums">
              {metrics.periodKwh.toLocaleString()} kWh
            </p>
            <p className="font-body text-body-sm text-mist-blue mt-xs">
              {dateFilter === "month" ? "Est. 30-day cycle" : "Est. 7-day cycle"}
            </p>
          </div>
        </article>

        <article className="bg-surface-card border border-border rounded-lg p-md shadow-sm flex flex-col justify-between gap-sm">
          <span className="font-label text-label-md text-on-surface-muted">Est. Energy Cost</span>
          <div>
            <p className="font-title text-headline-md text-on-surface tabular-nums">
              ₹{metrics.estCostInr.toLocaleString("en-IN")}
            </p>
            <p className="font-body text-body-sm text-on-surface-muted mt-xs">
              Illustrative @ ₹8/kWh
            </p>
          </div>
        </article>

        <article className="bg-surface-card border border-border rounded-lg p-md shadow-sm flex flex-col justify-between gap-sm">
          <span className="font-label text-label-md text-on-surface-muted">Avg Occupancy</span>
          <div>
            <p className="font-title text-headline-md text-on-surface tabular-nums">
              {metrics.avgOccupancy}%
            </p>
            <p className="font-body text-body-sm text-on-surface-muted mt-xs">
              Across {classrooms.length} {classrooms.length === 1 ? "room" : "rooms"}
            </p>
          </div>
        </article>

        <article
          onClick={() => setShowAIHealthModal(true)}
          className="bg-surface-card border border-border rounded-lg p-md shadow-sm flex flex-col justify-between gap-sm cursor-pointer hover:border-primary/40 transition-colors"
        >
          <span className="font-label text-label-md text-on-surface-muted">Potential Savings</span>
          <div>
            <p className="font-title text-headline-md text-efficient tabular-nums">
              {metrics.savingsPct}%
            </p>
            <p className="font-body text-body-sm text-on-surface-muted mt-xs">
              AI health & efficiency →
            </p>
          </div>
        </article>

        <article
          onClick={() => navigate("/reports")}
          className="bg-surface-card border border-border rounded-lg p-md shadow-sm flex flex-col justify-between gap-sm cursor-pointer hover:border-primary/40 transition-colors"
        >
          <span className="font-label text-label-md text-on-surface-muted">Est. Carbon Impact</span>
          <div>
            <p className="font-title text-headline-md text-efficient tabular-nums">
              {metrics.carbonTonnes} <span className="text-body-md font-normal">t</span>
            </p>
            <p className="font-body text-body-sm text-on-surface-muted mt-xs">
              Illustrative CO₂ footprint
            </p>
          </div>
        </article>

        <article
          onClick={() => navigate("/alerts")}
          className="bg-surface-card border border-border rounded-lg p-md shadow-sm flex flex-col justify-between gap-sm cursor-pointer hover:border-danger/40 transition-colors"
        >
          <span className="font-label text-label-md text-on-surface-muted">Active Alerts</span>
          <div>
            <p className="font-title text-headline-md text-on-danger-container tabular-nums">
              {alerts.length < 10 ? `0${alerts.length}` : alerts.length}
            </p>
            <p className="font-body text-body-sm text-on-surface-muted mt-xs">
              {alerts.length > 0 ? "Require attention" : "All spaces optimal"}
            </p>
          </div>
        </article>
      </section>

      {/* Empty State when 0 classrooms */}
      {classrooms.length === 0 ? (
        <section className="rounded-lg border border-dashed border-border bg-surface-card p-2xl text-center flex flex-col items-center justify-center gap-md">
          <div className="w-14 h-14 rounded-full bg-pale-sky border border-border flex items-center justify-center text-primary">
            <span className="material-symbols-outlined text-[28px]" aria-hidden="true">
              meeting_room
            </span>
          </div>
          <div className="max-w-md space-y-xs">
            <h2 className="font-display text-headline-md text-on-surface">
              No classrooms configured yet.
            </h2>
            <p className="font-body text-body-md text-on-surface-muted">
              Add your first classroom to {college.institution_name} to begin tracking simulated
              energy telemetry, occupancy ratios, alerts, and sustainability reports.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-xs px-lg py-sm min-h-[42px] rounded-[10px] bg-primary text-on-primary font-label text-label-lg hover:bg-slate-blue"
          >
            <Plus className="h-4 w-4" />
            Add First Classroom
          </button>
        </section>
      ) : (
        <>
          {/* Campus Energy Overview Chart + Editorial AI Insight */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-lg items-stretch">
            <article className="lg:col-span-8 bg-surface-card border border-border rounded-lg p-lg shadow-sm flex flex-col gap-md">
              <div className="flex flex-wrap items-center justify-between gap-sm">
                <div>
                  <h2 className="font-display text-headline-sm text-on-surface">
                    Campus Energy Overview
                  </h2>
                  <p className="font-body text-body-sm text-on-surface-muted">
                    Actual consumption vs expected baseline (kWh · Simulated Telemetry)
                  </p>
                </div>

                <div className="inline-flex rounded-full bg-surface border border-border p-xs">
                  {(["daily", "weekly", "monthly"] as const).map((period) => (
                    <button
                      key={period}
                      type="button"
                      onClick={() => setChartPeriod(period)}
                      className={cn(
                        "px-sm py-xs rounded-full font-label text-label-md capitalize transition-colors",
                        chartPeriod === period
                          ? "bg-primary text-on-primary"
                          : "text-on-surface-muted hover:text-on-surface"
                      )}
                    >
                      {period}
                    </button>
                  ))}
                </div>
              </div>

              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={overviewChartSeries}
                    margin={{ top: 10, right: 12, left: -12, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="stitchEnergyFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#DCE9EF" stopOpacity={0.85} />
                        <stop offset="95%" stopColor="#DCE9EF" stopOpacity={0.08} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="4 4" stroke="#E8E3DA" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fill: "#526E80", fontSize: 12 }}
                      axisLine={{ stroke: "#E8E3DA" }}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fill: "#526E80", fontSize: 12 }}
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
                      dataKey="baseline"
                      name="Baseline (kWh)"
                      stroke="#7897A9"
                      strokeWidth={2}
                      strokeDasharray="5 5"
                      fill="transparent"
                    />
                    <Area
                      type="monotone"
                      dataKey="actual"
                      name="Actual (kWh)"
                      stroke="#263B4A"
                      strokeWidth={2.5}
                      fill="url(#stitchEnergyFill)"
                      activeDot={{ r: 5, fill: "#B77B69", stroke: "#FFFFFF", strokeWidth: 2 }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </article>

            {/* Rule-Based Insight Card */}
            <article className="lg:col-span-4 bg-pale-sky border border-border rounded-lg p-lg shadow-sm flex flex-col justify-between gap-md">
              <div className="flex flex-col gap-md">
                <div className="flex items-center justify-between gap-sm">
                  <span className="font-label text-label-sm uppercase tracking-wider text-terracotta-deep">
                    Rule-Based Insight
                  </span>
                  <span
                    className={cn(
                      "px-sm py-xs rounded-full font-label text-label-sm",
                      topRec?.priority === "Critical" || topRec?.priority === "High"
                        ? "bg-danger-container text-on-danger-container"
                        : "bg-efficient-container text-on-efficient-container"
                    )}
                  >
                    {topRec ? `${topRec.priority} Priority` : "Campus Optimal"}
                  </span>
                </div>

                <h2 className="font-display text-headline-md text-on-surface">
                  {topRec
                    ? topRec.problem
                    : "All monitored rooms are operating within targets."}
                </h2>

                <p className="font-body text-body-md text-on-surface-muted">
                  {topRec
                    ? topRec.reason
                    : "Current campus occupancy and electrical fixture load remain balanced."}
                </p>

                <div className="rounded-lg bg-surface-card border border-border p-md">
                  <p className="font-label text-label-md text-on-surface">Suggested Action</p>
                  <p className="font-body text-body-sm text-on-surface-muted mt-xs">
                    {topRec
                      ? topRec.suggestedAction
                      : "Continue periodic classroom reviews and generate monthly reports."}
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
                <button
                  type="button"
                  onClick={() => setShowAIHealthModal(true)}
                  className="w-full py-xs font-label text-label-md text-primary hover:underline"
                >
                  Inspect AI Health Breakdown
                </button>
              </div>
            </article>
          </section>

          {/* Classroom Overview Table + Recent Alerts */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-lg items-start">
            <article className="lg:col-span-7 bg-surface-card border border-border rounded-lg shadow-sm overflow-hidden">
              <div className="p-lg border-b border-border flex items-center justify-between gap-sm">
                <h2 className="font-display text-headline-sm text-on-surface">
                  Classroom Overview
                </h2>
                <Link
                  to="/classrooms"
                  className="font-label text-label-md text-primary hover:underline"
                >
                  Manage All →
                </Link>
              </div>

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
                        Occupancy
                      </th>
                      <th className="px-md py-sm font-label text-label-md text-on-surface-muted">
                        Energy
                      </th>
                      <th className="px-md py-sm font-label text-label-md text-on-surface-muted">
                        Status
                      </th>
                      <th className="px-md py-sm font-label text-label-md text-on-surface-muted">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {classrooms.slice(0, 6).map((room) => {
                      const occPct =
                        room.capacity > 0
                          ? Math.min(100, Math.round((room.occupancy / room.capacity) * 100))
                          : 0;
                      const estDayKwh = Math.round(room.currentPower * 6.5 * 10) / 10;
                      const statusBadge =
                        room.status === "high-usage"
                          ? {
                              label: "High Load",
                              cls: "bg-danger-container text-on-danger-container",
                            }
                          : room.status === "warning"
                            ? {
                                label: "Idle Load",
                                cls: "bg-warning-container text-on-warning-container",
                              }
                            : {
                                label: "Efficient",
                                cls: "bg-efficient-container text-on-efficient-container",
                              };
                      return (
                        <tr key={room.id} className="hover:bg-pale-sky/40 transition-colors">
                          <td className="px-md py-md font-title text-title-md text-on-surface">
                            {room.name}
                          </td>
                          <td className="px-md py-md font-body text-body-md text-on-surface-muted">
                            {room.building}
                          </td>
                          <td className="px-md py-md font-body text-body-md tabular-nums">
                            {occPct}%
                          </td>
                          <td className="px-md py-md font-body text-body-md tabular-nums">
                            {estDayKwh} kWh
                          </td>
                          <td className="px-md py-md">
                            <span
                              className={cn(
                                "px-sm py-xs rounded-full font-label text-[11px] font-semibold whitespace-nowrap",
                                statusBadge.cls
                              )}
                            >
                              {statusBadge.label}
                            </span>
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
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </article>

            {/* Recent Alerts */}
            <article
              id="alerts-section"
              className="lg:col-span-5 bg-surface-card border border-border rounded-lg p-lg shadow-sm flex flex-col gap-md"
            >
              <div className="flex items-center justify-between gap-sm">
                <h2 className="font-display text-headline-sm text-on-surface">Recent Alerts</h2>
                <Link
                  to="/alerts"
                  className="font-label text-label-md text-primary hover:underline"
                >
                  View All →
                </Link>
              </div>

              {alerts.length > 0 ? (
                <div className="flex flex-col gap-sm">
                  {alerts.slice(0, 4).map((alert) => (
                    <Link
                      key={alert.id}
                      to={`/classrooms/${alert.roomId}`}
                      className="p-md rounded-lg bg-surface border border-border hover:border-primary/40 flex items-start justify-between gap-sm transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="font-title text-title-md text-on-surface line-clamp-2">
                          {alert.message}
                        </p>
                        <p className="font-body text-body-sm text-on-surface-muted mt-0.5">
                          {alert.roomName} · {getRelativeMinutes(alert.timestamp)}
                        </p>
                      </div>
                      <span
                        className={cn(
                          "px-sm py-xs rounded-full font-label text-[11px] font-semibold capitalize shrink-0",
                          alert.severity === "critical"
                            ? "bg-danger-container text-on-danger-container"
                            : alert.severity === "warning"
                              ? "bg-warning-container text-on-warning-container"
                              : "bg-info-container text-on-info-container"
                        )}
                      >
                        {alert.severity}
                      </span>
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="p-lg rounded-lg bg-surface border border-border text-center">
                  <p className="font-body text-body-md text-on-surface-muted">
                    No active energy alerts for {college.institution_name}.
                  </p>
                </div>
              )}
            </article>
          </section>

          {/* Sustainability Summary & Recent Activity */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-lg">
            <article className="lg:col-span-6 bg-surface-card border border-border rounded-lg p-lg shadow-sm flex flex-col gap-md">
              <div className="flex items-center justify-between gap-sm">
                <h2 className="font-display text-headline-sm text-on-surface">
                  Sustainability Summary
                </h2>
                <span className="font-label text-label-md text-efficient">
                  Illustrative Progress
                </span>
              </div>

              <div>
                <div className="flex justify-between font-label text-label-md mb-xs">
                  <span className="text-on-surface">Estimated Energy Saving Opportunity</span>
                  <span className="text-efficient tabular-nums">
                    {metrics.estSavedKwh} / {metrics.targetSaveKwh} kWh
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-efficient-container overflow-hidden">
                  <div
                    className="h-full bg-efficient rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.min(100, Math.round((metrics.estSavedKwh / Math.max(metrics.targetSaveKwh, 1)) * 100))}%`,
                    }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between font-label text-label-md mb-xs">
                  <span className="text-on-surface">Estimated Carbon Reduction Target</span>
                  <span className="text-efficient tabular-nums">
                    {metrics.carbonTonnes} / {(Math.max(metrics.carbonTonnes * 1.3, 0.5)).toFixed(2)} t CO₂
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-efficient-container overflow-hidden">
                  <div
                    className="h-full bg-efficient rounded-full transition-all duration-300"
                    style={{ width: "74%" }}
                  />
                </div>
              </div>
            </article>

            <article className="lg:col-span-6 bg-surface-card border border-border rounded-lg p-lg shadow-sm flex flex-col gap-sm">
              <h2 className="font-display text-headline-sm text-on-surface">Recent Activity</h2>
              <ul className="divide-y divide-border font-body text-body-md">
                {topAlert && (
                  <li className="py-sm flex justify-between gap-sm">
                    <span className="text-on-surface truncate">
                      Alert logged for {topAlert.roomName}
                    </span>
                    <span className="text-body-sm text-on-surface-muted shrink-0">
                      {getRelativeMinutes(topAlert.timestamp)}
                    </span>
                  </li>
                )}
                {classrooms.slice(0, 2).map((room) => (
                  <li key={room.id} className="py-sm flex justify-between gap-sm">
                    <span className="text-on-surface truncate">
                      Monitored {room.name} ({room.building})
                    </span>
                    <span className="text-body-sm text-on-surface-muted shrink-0">
                      {room.currentPower} kW live
                    </span>
                  </li>
                ))}
                <li className="py-sm flex justify-between gap-sm">
                  <span className="text-on-surface truncate">
                    Workspace synced for {college.institution_name}
                  </span>
                  <span className="text-body-sm text-on-surface-muted shrink-0">Active</span>
                </li>
              </ul>
            </article>
          </section>
        </>
      )}

      {showAIHealthModal && (
        <AIHealthModal onClose={() => setShowAIHealthModal(false)} />
      )}

      <ClassroomFormModal
        isOpen={showAddModal}
        isSubmitting={isAddingRoom}
        onSubmit={handleCreateFirstClassroom}
        onClose={() => setShowAddModal(false)}
      />
    </div>
  );
}
