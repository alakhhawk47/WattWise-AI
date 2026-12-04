import { useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { ArrowLeft, Pencil, Trash2, Lightbulb, Fan, Wind } from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { useApp } from "@/context/AppContext";
import { useToast } from "@/components/ui/Toast";
import { computeRoomTrendData } from "@/services/campusAnalyticsService";
import { ClassroomFormModal } from "@/components/classrooms/ClassroomFormModal";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import type { ClassroomFormInput } from "@/types";
import { cn } from "@/lib/utils";

export function ClassroomDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const {
    getClassroomById,
    toggleDevice,
    updateClassroom,
    deleteClassroom,
    alerts,
    recommendations,
  } = useApp();
  const { showToast } = useToast();

  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const classroom = getClassroomById(id || "");

  if (!classroom) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-md text-center animate-fade-in">
        <div className="w-14 h-14 rounded-full bg-pale-sky border border-border flex items-center justify-center text-primary">
          <span className="material-symbols-outlined text-[28px]" aria-hidden="true">
            meeting_room
          </span>
        </div>
        <h2 className="font-display text-headline-md text-on-surface">Classroom Not Found</h2>
        <p className="font-body text-body-md text-on-surface-muted max-w-md">
          The requested classroom could not be found in your institution.
        </p>
        <button
          type="button"
          onClick={() => navigate("/classrooms")}
          className="rounded-[10px] bg-primary px-lg py-sm font-label text-label-md text-on-primary hover:bg-slate-blue"
        >
          Back to Classrooms
        </button>
      </div>
    );
  }

  const roomTrendData = computeRoomTrendData(classroom);
  const occPct =
    classroom.capacity > 0
      ? Math.min(100, Math.round((classroom.occupancy / classroom.capacity) * 100))
      : 0;
  const dailyEstKwh = Math.round(classroom.currentPower * 6.5 * 10) / 10;
  const powerCapacityKw =
    classroom.estimatedPowerCapacity ?? Math.max(2, Math.round(classroom.expectedPower * 1.4 * 10) / 10);

  const roomAlerts = alerts.filter(
    (a) => a.roomId === classroom.id || a.roomName === classroom.name
  );
  const roomRecs = recommendations.filter(
    (r) => r.roomId === classroom.id || r.message.includes(classroom.name)
  );

  const isHighUsage = classroom.status === "high-usage";
  const statusPill =
    classroom.status === "high-usage"
      ? { label: "High Consumption", cls: "bg-danger-container text-on-danger-container" }
      : classroom.status === "warning"
        ? { label: "Potential Wastage", cls: "bg-warning-container text-on-warning-container" }
        : { label: "Normal", cls: "bg-efficient-container text-on-efficient-container" };

  const handleEditSubmit = async (input: ClassroomFormInput) => {
    setIsUpdating(true);
    try {
      const updated = await updateClassroom(classroom.id, input);
      setIsEditOpen(false);
      showToast({
        title: "Classroom Updated",
        message: `${updated.name} configuration updated in Supabase.`,
        type: "success",
      });
    } catch (err) {
      showToast({
        title: "Update Failed",
        message: err instanceof Error ? err.message : "Failed to update classroom.",
        type: "error",
      });
    } finally {
      setIsUpdating(false);
    }
  };

  const handleConfirmDelete = async () => {
    setIsDeleting(true);
    try {
      await deleteClassroom(classroom.id);
      showToast({
        title: "Classroom Deleted",
        message: `${classroom.name} has been removed.`,
        type: "info",
      });
      navigate("/classrooms", { replace: true });
    } catch (err) {
      showToast({
        title: "Delete Failed",
        message: err instanceof Error ? err.message : "Failed to delete classroom.",
        type: "error",
      });
      setIsDeleting(false);
    }
  };

  return (
    <div className="flex flex-col gap-lg animate-fade-in">
      {/* Contextual Top Actions */}
      <div className="flex flex-wrap items-center justify-between gap-sm">
        <button
          type="button"
          onClick={() => navigate("/classrooms")}
          className="inline-flex items-center gap-xs font-label text-label-md text-on-surface-muted hover:text-on-surface transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Classrooms
        </button>

        <span className="inline-flex items-center gap-xs px-sm py-xs rounded-full bg-info-container text-on-info-container font-label text-label-sm">
          <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
            sensors
          </span>
          Simulated Sensor Readings
        </span>
      </div>

      {/* Room Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-md">
        <div>
          <div className="flex flex-wrap items-center gap-sm">
            <h1 className="font-display text-headline-md md:text-headline-lg-mobile text-on-surface">
              {classroom.name}
            </h1>
            <span className={cn("px-sm py-xs rounded-full font-label text-label-md", statusPill.cls)}>
              {statusPill.label}
            </span>
          </div>
          <p className="font-body text-body-md text-on-surface-muted mt-xs">
            {classroom.building} · Floor {classroom.floor} · {classroom.roomType} · Max Capacity{" "}
            {classroom.capacity}
          </p>
        </div>

        <div className="flex items-center gap-sm">
          <button
            type="button"
            onClick={() => setIsEditOpen(true)}
            className="px-md py-sm min-h-[42px] inline-flex items-center gap-xs rounded-[10px] border border-border bg-surface-card text-on-surface font-label text-label-md hover:bg-pale-sky transition-colors"
          >
            <Pencil className="h-4 w-4" />
            Edit Configuration
          </button>
          <button
            type="button"
            onClick={() => setShowDeleteModal(true)}
            className="px-md py-sm min-h-[42px] inline-flex items-center gap-xs rounded-[10px] border border-danger/30 bg-danger-container text-on-danger-container font-label text-label-md hover:bg-danger/15 transition-colors"
          >
            <Trash2 className="h-4 w-4" />
            Delete
          </button>
        </div>
      </div>

      {/* 3 Key Metrics */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-md">
        <div className="bg-surface-card border border-border rounded-lg p-lg shadow-sm">
          <p className="font-label text-label-md text-on-surface-muted">
            Current Occupancy (Simulated)
          </p>
          <p className="font-display text-headline-lg-mobile text-on-surface tabular-nums mt-xs">
            {occPct}%{" "}
            <span className="font-body text-body-md text-on-surface-muted font-normal">
              ({classroom.occupancy} / {classroom.capacity} seats)
            </span>
          </p>
        </div>

        <div className="bg-surface-card border border-border rounded-lg p-lg shadow-sm">
          <p className="font-label text-label-md text-on-surface-muted">
            Daily Energy Consumption
          </p>
          <p
            className={cn(
              "font-display text-headline-lg-mobile tabular-nums mt-xs",
              isHighUsage ? "text-on-danger-container" : "text-primary"
            )}
          >
            {dailyEstKwh} kWh{" "}
            <span className="font-body text-body-sm text-on-surface-muted font-normal">
              ({classroom.currentPower} kW live)
            </span>
          </p>
        </div>

        <div className="bg-surface-card border border-border rounded-lg p-lg shadow-sm">
          <p className="font-label text-label-md text-on-surface-muted">
            Estimated Power Capacity
          </p>
          <p className="font-display text-headline-lg-mobile text-on-surface tabular-nums mt-xs">
            {powerCapacityKw} kW
          </p>
        </div>
      </section>

      {/* Hourly Consumption Chart + Device Configuration & Simulator */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-lg">
        <article className="lg:col-span-8 bg-surface-card border border-border rounded-lg p-lg shadow-sm flex flex-col gap-md">
          <div className="flex flex-wrap items-center justify-between gap-sm">
            <h2 className="font-display text-headline-sm text-on-surface">
              Hourly Energy Consumption (kW)
            </h2>
            <span className="font-label text-label-sm text-on-surface-muted">
              Simulated Telemetry · Today
            </span>
          </div>

          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={roomTrendData}
                margin={{ top: 10, right: 12, left: -12, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="roomTrendFill" x1="0" y1="0" x2="0" y2="1">
                    <stop
                      offset="5%"
                      stopColor={isHighUsage ? "#F9EAEA" : "#DCE9EF"}
                      stopOpacity={0.9}
                    />
                    <stop
                      offset="95%"
                      stopColor={isHighUsage ? "#F9EAEA" : "#DCE9EF"}
                      stopOpacity={0.1}
                    />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="4 4" stroke="#E8E3DA" vertical={false} />
                <XAxis
                  dataKey="hour"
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
                  dataKey="expected"
                  name="Baseline (kW)"
                  stroke="#7897A9"
                  strokeWidth={2}
                  strokeDasharray="4 4"
                  fill="transparent"
                />
                <Area
                  type="monotone"
                  dataKey="power"
                  name="Power (kW)"
                  stroke={isHighUsage ? "#B94A48" : "#263B4A"}
                  strokeWidth={2.5}
                  fill="url(#roomTrendFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </article>

        {/* Device Configuration & Simulated Controls */}
        <article className="lg:col-span-4 bg-surface-card border border-border rounded-lg p-lg shadow-sm flex flex-col gap-md">
          <h2 className="font-display text-headline-sm text-on-surface">
            Device Configuration
          </h2>

          <ul className="flex flex-col gap-sm">
            {/* Lights */}
            <li className="flex items-center justify-between p-sm rounded-md bg-surface border border-border gap-sm">
              <div className="flex items-center gap-sm min-w-0">
                <Lightbulb className={cn("h-4 w-4 shrink-0", classroom.lightsOn ? "text-warning" : "text-on-surface-muted")} />
                <div className="min-w-0">
                  <p className="font-body text-body-md text-on-surface truncate">
                    LED Tube Lights
                  </p>
                  <p className="font-body text-body-sm text-on-surface-muted tabular-nums">
                    {classroom.lightsCount} units · {classroom.lightsOn ? "ON" : "OFF"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => toggleDevice(classroom.id, "lightsOn")}
                disabled={classroom.lightsCount === 0}
                aria-label={`Toggle lights ${classroom.lightsOn ? "Off" : "On"}`}
                className={cn(
                  "relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors disabled:opacity-40",
                  classroom.lightsOn ? "bg-primary" : "bg-on-surface-muted/30"
                )}
              >
                <span
                  className={cn(
                    "pointer-events-none inline-block h-5 w-5 rounded-full bg-surface-card shadow transition-transform",
                    classroom.lightsOn ? "translate-x-5" : "translate-x-0"
                  )}
                />
              </button>
            </li>

            {/* Fans */}
            <li className="flex items-center justify-between p-sm rounded-md bg-surface border border-border gap-sm">
              <div className="flex items-center gap-sm min-w-0">
                <Fan className={cn("h-4 w-4 shrink-0", classroom.fansOn ? "text-primary animate-spin" : "text-on-surface-muted")} style={{ animationDuration: "3s" }} />
                <div className="min-w-0">
                  <p className="font-body text-body-md text-on-surface truncate">Ceiling Fans</p>
                  <p className="font-body text-body-sm text-on-surface-muted tabular-nums">
                    {classroom.fansCount} units · {classroom.fansOn ? "ON" : "OFF"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => toggleDevice(classroom.id, "fansOn")}
                disabled={classroom.fansCount === 0}
                aria-label={`Toggle fans ${classroom.fansOn ? "Off" : "On"}`}
                className={cn(
                  "relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors disabled:opacity-40",
                  classroom.fansOn ? "bg-primary" : "bg-on-surface-muted/30"
                )}
              >
                <span
                  className={cn(
                    "pointer-events-none inline-block h-5 w-5 rounded-full bg-surface-card shadow transition-transform",
                    classroom.fansOn ? "translate-x-5" : "translate-x-0"
                  )}
                />
              </button>
            </li>

            {/* AC */}
            <li className="flex items-center justify-between p-sm rounded-md bg-surface border border-border gap-sm">
              <div className="flex items-center gap-sm min-w-0">
                <Wind className={cn("h-4 w-4 shrink-0", classroom.acOn ? "text-efficient" : "text-on-surface-muted")} />
                <div className="min-w-0">
                  <p className="font-body text-body-md text-on-surface truncate">Split AC Units</p>
                  <p className="font-body text-body-sm text-on-surface-muted tabular-nums">
                    {classroom.acCount} units · {classroom.acOn ? "ON" : "OFF"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => toggleDevice(classroom.id, "acOn")}
                disabled={classroom.acCount === 0}
                aria-label={`Toggle AC ${classroom.acOn ? "Off" : "On"}`}
                className={cn(
                  "relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors disabled:opacity-40",
                  classroom.acOn ? "bg-primary" : "bg-on-surface-muted/30"
                )}
              >
                <span
                  className={cn(
                    "pointer-events-none inline-block h-5 w-5 rounded-full bg-surface-card shadow transition-transform",
                    classroom.acOn ? "translate-x-5" : "translate-x-0"
                  )}
                />
              </button>
            </li>

            {classroom.otherEquipment && (
              <li className="flex items-center justify-between p-sm rounded-md bg-surface border border-border gap-sm">
                <span className="font-body text-body-md text-on-surface">Other Equipment</span>
                <span className="font-body text-body-sm text-on-surface-muted text-right">
                  {classroom.otherEquipment}
                </span>
              </li>
            )}
          </ul>

          <p className="font-body text-body-sm text-on-surface-muted mt-auto">
            Toggle controls simulate live fixture load changes. ESP32 hardware integration coming soon.
          </p>
        </article>
      </section>

      {/* Recent Alerts & Recommendations */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-lg">
        <article className="bg-surface-card border border-border rounded-lg p-lg shadow-sm flex flex-col gap-sm">
          <h2 className="font-display text-headline-sm text-on-surface">
            Recent Alerts for {classroom.name}
          </h2>
          {roomAlerts.length > 0 ? (
            roomAlerts.slice(0, 3).map((alert) => (
              <div
                key={alert.id}
                className="p-md rounded-lg bg-danger-container/50 border border-border flex items-center justify-between gap-sm"
              >
                <div className="min-w-0">
                  <p className="font-title text-title-md text-on-surface">{alert.message}</p>
                  <p className="font-body text-body-sm text-on-surface-muted capitalize">
                    Severity: {alert.severity}
                  </p>
                </div>
                <Link to="/alerts" className="font-label text-label-md text-primary hover:underline shrink-0">
                  Review
                </Link>
              </div>
            ))
          ) : (
            <p className="font-body text-body-md text-on-surface-muted">
              No active energy alerts recorded for {classroom.name}.
            </p>
          )}
        </article>

        <article className="bg-surface-card border border-border rounded-lg p-lg shadow-sm flex flex-col gap-sm">
          <h2 className="font-display text-headline-sm text-on-surface">Recommendation</h2>
          <p className="font-body text-body-md text-on-surface-muted">
            {roomRecs[0]?.suggestedAction ||
              `${classroom.name} equipment utilization is balanced for ${classroom.roomType} occupancy thresholds.`}
          </p>
          <Link
            to="/recommendations"
            className="font-label text-label-md text-primary hover:underline w-fit mt-auto"
          >
            Open AI Recommendations →
          </Link>
        </article>
      </section>

      <ClassroomFormModal
        isOpen={isEditOpen}
        initialClassroom={classroom}
        isSubmitting={isUpdating}
        onSubmit={handleEditSubmit}
        onClose={() => setIsEditOpen(false)}
      />

      {showDeleteModal && (
        <ConfirmModal
          title={`Delete ${classroom.name}?`}
          description={`Are you sure you want to permanently remove ${classroom.name} (${classroom.building})?`}
          confirmLabel="Delete Classroom"
          isLoading={isDeleting}
          onConfirm={handleConfirmDelete}
          onCancel={() => setShowDeleteModal(false)}
        />
      )}
    </div>
  );
}
