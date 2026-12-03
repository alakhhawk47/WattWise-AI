// Dashboard Page — Multi-User Dynamic Campus Energy Monitoring
// Displays authenticated user's college metadata, live simulated IoT telemetry, and classroom empty state

import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  RefreshCw,
  Building2,
  School,
  Users,
  Cpu,
  Plus,
  MapPin,
  Radio,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useDashboardData } from "@/hooks/useDashboardData";
import { useApp } from "@/context/AppContext";
import { useToast } from "@/components/ui/Toast";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import { SummaryCard } from "@/components/dashboard/SummaryCard";
import { ClassroomGrid } from "@/components/dashboard/ClassroomGrid";
import { EnergyLineChart } from "@/components/dashboard/EnergyLineChart";
import { PowerBarChart } from "@/components/dashboard/PowerBarChart";
import { ConsumptionPieChart } from "@/components/dashboard/ConsumptionPieChart";
import { AlertsPanel } from "@/components/dashboard/AlertsPanel";
import { RecommendationsPanel } from "@/components/dashboard/RecommendationsPanel";
import { AIHealthModal } from "@/components/dashboard/AIHealthModal";
import { ClassroomFormModal } from "@/components/classrooms/ClassroomFormModal";
import type { ClassroomFormInput } from "@/types";
import { cn } from "@/lib/utils";

export function DashboardPage() {
  const { college } = useAuth();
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

  const { settings, addClassroom } = useApp();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [showAIHealthModal, setShowAIHealthModal] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [isAddingRoom, setIsAddingRoom] = useState(false);
  const [secondsAgo, setSecondsAgo] = useState(0);

  useEffect(() => {
    setSecondsAgo(0);
    const timer = setInterval(() => {
      setSecondsAgo((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [lastUpdated]);

  const handleRefresh = () => {
    refresh();
    setTimeout(() => {
      showToast({
        title: "Telemetry Updated",
        message: "Simulated IoT readings and AI insights refreshed.",
        type: "success",
        duration: 2500,
      });
    }, 400);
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

  const cardClickHandlers: Record<string, () => void> = {
    "Today's Energy": () => navigate("/analytics"),
    "Carbon Saved": () => navigate("/reports"),
    "Active Alerts": () => {
      document.getElementById("alerts-section")?.scrollIntoView({ behavior: "smooth" });
    },
    "AI Health Score": () => setShowAIHealthModal(true),
  };

  if (isLoading || !college) {
    return <DashboardSkeleton />;
  }

  const totalCapacity = classrooms.reduce((sum, r) => sum + r.capacity, 0);
  const totalSimulatedDevices = classrooms.reduce(
    (sum, r) => sum + r.lightsCount + r.fansCount + r.acCount,
    0
  );
  const totalCurrentPower =
    Math.round(classrooms.reduce((sum, r) => sum + r.currentPower, 0) * 10) / 10;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Page Header with Dynamic Institution Info */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-primary/10 p-2.5 mt-0.5">
            <LayoutDashboard className="h-5 w-5 text-primary" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold text-foreground">
                {college.institution_name}
              </h1>
              <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
                {college.institution_type}
              </span>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
              {college.campus_name && (
                <span className="inline-flex items-center gap-1 font-medium text-foreground/80">
                  <Building2 className="h-3.5 w-3.5 text-primary" />
                  {college.campus_name}
                </span>
              )}
              {(college.city || college.state) && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" />
                  {[college.city, college.state].filter(Boolean).join(", ")}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Live Simulated IoT Indicator + Refresh */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-3 shrink-0">
          <div
            className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/25 bg-amber-500/10 px-2.5 py-1 text-[11px] font-medium text-amber-700 dark:text-amber-300"
            title="Simulated IoT telemetry is active. Hardware ESP32 integration is ready via TelemetryProvider."
          >
            <Radio className="h-3 w-3" />
            Simulated IoT
          </div>

          <div className="flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 shadow-sm">
            {settings.autoRefreshEnabled ? (
              <>
                <span className="relative flex h-2.5 w-2.5 shrink-0">
                  <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-75 animate-pulse-live" />
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
                </span>
                <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  LIVE
                </span>
                <span className="hidden text-xs text-muted-foreground font-mono sm:inline">
                  · {isRefreshing || secondsAgo === 0 ? "Updating..." : `${secondsAgo}s ago`}
                </span>
              </>
            ) : (
              <span className="text-xs font-medium text-muted-foreground font-mono">
                Updated{" "}
                {lastUpdated.toLocaleTimeString("en-IN", {
                  hour: "2-digit",
                  minute: "2-digit",
                  second: "2-digit",
                })}
              </span>
            )}
          </div>

          <button
            onClick={handleRefresh}
            disabled={isRefreshing || classrooms.length === 0}
            aria-label="Refresh dashboard data"
            className={cn(
              "rounded-lg border border-border bg-card p-2 text-muted-foreground",
              "hover:bg-muted hover:text-foreground transition-colors",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
              "disabled:opacity-50 disabled:cursor-not-allowed"
            )}
            title="Refresh simulated telemetry"
          >
            <RefreshCw className={cn("h-4 w-4", isRefreshing && "animate-spin")} />
          </button>
        </div>
      </div>

      {/* Campus Infrastructure Summary Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-border bg-card px-4 py-3 flex items-center gap-3">
          <div className="rounded-lg bg-primary/10 p-2">
            <School className="h-4 w-4 text-primary" />
          </div>
          <div>
            <p className="text-[11px] text-muted-foreground">Total Classrooms</p>
            <p className="text-lg font-bold text-foreground font-mono">{classrooms.length}</p>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card px-4 py-3 flex items-center gap-3">
          <div className="rounded-lg bg-emerald-500/10 p-2">
            <Users className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div>
            <p className="text-[11px] text-muted-foreground">Total Capacity</p>
            <p className="text-lg font-bold text-foreground font-mono">{totalCapacity}</p>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card px-4 py-3 flex items-center gap-3">
          <div className="rounded-lg bg-cyan-500/10 p-2">
            <Cpu className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />
          </div>
          <div>
            <p className="text-[11px] text-muted-foreground">Simulated Devices</p>
            <p className="text-lg font-bold text-foreground font-mono">{totalSimulatedDevices}</p>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card px-4 py-3 flex items-center gap-3">
          <div className="rounded-lg bg-amber-500/10 p-2">
            <Building2 className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div>
            <p className="text-[11px] text-muted-foreground">Live Campus Draw</p>
            <p className="text-lg font-bold text-foreground font-mono">{totalCurrentPower} kW</p>
          </div>
        </div>
      </div>

      {/* Empty State when College has 0 Classrooms */}
      {classrooms.length === 0 ? (
        <div className="flex min-h-[340px] flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card p-8 text-center space-y-4">
          <div className="rounded-2xl bg-primary/10 p-4">
            <School className="h-10 w-10 text-primary" />
          </div>
          <div className="space-y-1.5 max-w-md">
            <h2 className="text-xl font-bold text-foreground">No classrooms added yet.</h2>
            <p className="text-sm text-muted-foreground">
              Add classrooms to {college.institution_name} to start generating simulated IoT
              consumption metrics, alerts, and AI energy-saving insights.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground shadow-md shadow-primary/20 hover:bg-primary/90 transition-colors"
          >
            <Plus className="h-4 w-4" />
            Add Your First Classroom
          </button>
        </div>
      ) : (
        <>
          {/* Summary Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {summaryCards.map((card) => (
              <SummaryCard
                key={card.title}
                data={card}
                onClick={cardClickHandlers[card.title]}
              />
            ))}
          </div>

          {/* Charts Row */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <EnergyLineChart data={chartData.dailyEnergy} />
            <PowerBarChart data={chartData.powerDistribution} />
            <ConsumptionPieChart data={chartData.consumptionBreakdown} />
          </div>

          {/* Live Campus Overview */}
          <div>
            <div className="mb-4 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-semibold text-foreground">
                  Live Campus Overview
                </h2>
                <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary font-mono">
                  {classrooms.length} {classrooms.length === 1 ? "Room" : "Rooms"}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted transition-colors"
              >
                <Plus className="h-3.5 w-3.5 text-primary" />
                Add Classroom
              </button>
            </div>
            <ClassroomGrid classrooms={classrooms} />
          </div>

          {/* Alerts + AI Recommendations Row */}
          <div id="alerts-section" className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <AlertsPanel alerts={alerts} />
            <RecommendationsPanel recommendations={recommendations} />
          </div>
        </>
      )}

      {/* AI Health Modal */}
      {showAIHealthModal && (
        <AIHealthModal onClose={() => setShowAIHealthModal(false)} />
      )}

      {/* Add Classroom Modal */}
      <ClassroomFormModal
        isOpen={showAddModal}
        isSubmitting={isAddingRoom}
        onSubmit={handleCreateFirstClassroom}
        onClose={() => setShowAddModal(false)}
      />
    </div>
  );
}
