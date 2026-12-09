import { useState, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, Pencil, Trash2, Plus, Upload, ClipboardEdit, Users } from "lucide-react";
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
import { CampusMeterSetupModal } from "@/components/energy/CampusMeterSetupModal";
import { ManualReadingModal } from "@/components/energy/ManualReadingModal";
import { CsvImportModal } from "@/components/energy/CsvImportModal";
import { OccupancyLogModal } from "@/components/energy/OccupancyLogModal";
import type { ClassroomFormInput } from "@/types";

export function ClassroomDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const {
    getClassroomById,
    campusMeters,
    campusReadings,
    campusOccupancyLogs,
    deleteOccupancyLog,
    updateClassroom,
    deleteClassroom,
  } = useApp();
  const { showToast } = useToast();

  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const [showMeterModal, setShowMeterModal] = useState(false);
  const [showManualModal, setShowManualModal] = useState(false);
  const [showCsvModal, setShowCsvModal] = useState(false);
  const [showOccModal, setShowOccModal] = useState(false);

  const classroom = getClassroomById(id || "");

  const roomMeters = useMemo(
    () => (classroom ? campusMeters.filter((m) => m.classroomId === classroom.id) : []),
    [campusMeters, classroom]
  );

  const roomReadings = useMemo(
    () =>
      classroom
        ? campusReadings.filter(
            (r) =>
              r.classroomId === classroom.id ||
              roomMeters.some((m) => m.id === r.meterId)
          )
        : [],
    [campusReadings, classroom, roomMeters]
  );

  const roomOccLogs = useMemo(
    () => (classroom ? campusOccupancyLogs.filter((o) => o.classroomId === classroom.id) : []),
    [campusOccupancyLogs, classroom]
  );

  if (!classroom) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-md text-center animate-fade-in">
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

  const roomTrendData = computeRoomTrendData(classroom, roomReadings);
  const configuredLoadKw = classroom.expectedPower;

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
      <div className="flex flex-wrap items-center justify-between gap-sm">
        <button
          type="button"
          onClick={() => navigate("/classrooms")}
          className="inline-flex items-center gap-xs font-label text-label-md text-on-surface-muted hover:text-on-surface transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Classrooms
        </button>

        <span className="inline-flex items-center gap-xs px-sm py-xs rounded-full bg-pale-sky border border-border font-label text-label-sm text-on-surface-muted">
          Physical IoT Sensors: Not Connected
        </span>
      </div>

      {/* Room Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-md">
        <div>
          <h1 className="font-display text-headline-md md:text-headline-lg-mobile text-on-surface">
            {classroom.name}
          </h1>
          <p className="font-body text-body-md text-on-surface-muted mt-xs">
            {classroom.building} · Floor {classroom.floor} · {classroom.roomType} · Max Capacity{" "}
            {classroom.capacity}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-sm">
          <button
            type="button"
            onClick={() => setIsEditOpen(true)}
            className="px-md py-sm min-h-[40px] inline-flex items-center gap-xs rounded-[10px] border border-border bg-surface-card text-on-surface font-label text-label-md hover:bg-pale-sky"
          >
            <Pencil className="h-4 w-4" />
            Edit Room
          </button>
          <button
            type="button"
            onClick={() => setShowDeleteModal(true)}
            className="px-md py-sm min-h-[40px] inline-flex items-center gap-xs rounded-[10px] border border-danger/30 bg-danger-container text-on-danger-container font-label text-label-md hover:bg-danger/15"
          >
            <Trash2 className="h-4 w-4" />
            Delete
          </button>
        </div>
      </div>

      {/* 3 Metrics */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-md">
        <div className="bg-surface-card border border-border rounded-lg p-lg shadow-sm">
          <p className="font-label text-label-md text-on-surface-muted">Logged Occupancy</p>
          <p className="font-display text-headline-lg-mobile text-on-surface tabular-nums mt-xs">
            {classroom.hasOccupancyData
              ? `${classroom.occupancy} / ${classroom.capacity} seats`
              : "Unavailable"}
          </p>
          <p className="font-body text-body-sm text-on-surface-muted mt-xs">
            {roomOccLogs.length} timetable/headcount record(s)
          </p>
        </div>

        <div className="bg-surface-card border border-border rounded-lg p-lg shadow-sm">
          <p className="font-label text-label-md text-on-surface-muted">Latest Meter Reading</p>
          <p className="font-display text-headline-lg-mobile text-primary tabular-nums mt-xs">
            {classroom.hasMeterData
              ? `${classroom.latestReadingValue} ${classroom.latestReadingUnit}`
              : "No readings"}
          </p>
          <p className="font-body text-body-sm text-on-surface-muted mt-xs">
            {roomMeters.length} attached meter(s) · {roomReadings.length} total readings
          </p>
        </div>

        <div className="bg-surface-card border border-border rounded-lg p-lg shadow-sm">
          <p className="font-label text-label-md text-on-surface-muted">
            Configured Fixture Load
          </p>
          <p className="font-display text-headline-lg-mobile text-on-surface tabular-nums mt-xs">
            {configuredLoadKw} kW
          </p>
          <p className="font-body text-body-sm text-on-surface-muted mt-xs">
            {classroom.lightsCount} Lights · {classroom.fansCount} Fans · {classroom.acCount} AC
          </p>
        </div>
      </section>

      {/* Meter Data & Occupancy Controls */}
      <section className="flex flex-wrap items-center gap-sm">
        <button
          type="button"
          onClick={() => setShowMeterModal(true)}
          className="px-md py-xs min-h-[38px] inline-flex items-center gap-xs rounded-[10px] border border-border bg-surface-card font-label text-label-md text-on-surface hover:bg-pale-sky"
        >
          <Plus className="h-4 w-4 text-primary" />
          Attach Meter
        </button>
        <button
          type="button"
          onClick={() => setShowManualModal(true)}
          disabled={roomMeters.length === 0}
          className="px-md py-xs min-h-[38px] inline-flex items-center gap-xs rounded-[10px] border border-border bg-surface-card font-label text-label-md text-on-surface hover:bg-pale-sky disabled:opacity-50"
        >
          <ClipboardEdit className="h-4 w-4 text-primary" />
          Enter Reading
        </button>
        <button
          type="button"
          onClick={() => setShowCsvModal(true)}
          disabled={roomMeters.length === 0}
          className="px-md py-xs min-h-[38px] inline-flex items-center gap-xs rounded-[10px] bg-primary text-on-primary font-label text-label-md hover:bg-slate-blue disabled:opacity-50"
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
          Log Occupancy Window
        </button>
      </section>

      {/* Chart + Equipment Spec */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-lg">
        <article className="lg:col-span-8 bg-surface-card border border-border rounded-lg p-lg shadow-sm flex flex-col gap-md">
          <div className="flex flex-wrap items-center justify-between gap-sm">
            <h2 className="font-display text-headline-sm text-on-surface">
              Recorded Meter History ({classroom.name})
            </h2>
            <span className="font-label text-label-sm text-on-surface-muted">
              Latest 24 intervals
            </span>
          </div>

          {roomTrendData.length === 0 ? (
            <div className="h-56 rounded-lg border border-dashed border-border bg-surface flex flex-col items-center justify-center p-md text-center">
              <p className="font-title text-title-md text-on-surface">No meter readings recorded yet</p>
              <p className="font-body text-body-sm text-on-surface-muted mt-xs max-w-md">
                Attach a meter and enter manual readings or upload a CSV file to plot measured
                consumption for {classroom.name}.
              </p>
            </div>
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={roomTrendData} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="4 4" stroke="#E8E3DA" vertical={false} />
                  <XAxis dataKey="hour" tick={{ fill: "#526E80", fontSize: 12 }} axisLine={{ stroke: "#E8E3DA" }} tickLine={false} />
                  <YAxis tick={{ fill: "#526E80", fontSize: 12 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ backgroundColor: "#FFFFFF", borderColor: "#E8E3DA", borderRadius: "10px", fontSize: "12px" }} />
                  <Area type="monotone" dataKey="power" name={`Measured (${classroom.latestReadingUnit || "kWh"})`} stroke="#263B4A" strokeWidth={2.5} fill="#DCE9EF" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </article>

        <article className="lg:col-span-4 bg-surface-card border border-border rounded-lg p-lg shadow-sm flex flex-col gap-md">
          <h2 className="font-display text-headline-sm text-on-surface">
            Hardware & Fixtures
          </h2>
          <ul className="flex flex-col gap-sm">
            <li className="flex items-center justify-between p-sm rounded-md bg-surface border border-border">
              <span className="font-body text-body-md text-on-surface">LED Tube Lights</span>
              <span className="font-title text-title-md tabular-nums">{classroom.lightsCount} units</span>
            </li>
            <li className="flex items-center justify-between p-sm rounded-md bg-surface border border-border">
              <span className="font-body text-body-md text-on-surface">Ceiling Fans</span>
              <span className="font-title text-title-md tabular-nums">{classroom.fansCount} units</span>
            </li>
            <li className="flex items-center justify-between p-sm rounded-md bg-surface border border-border">
              <span className="font-body text-body-md text-on-surface">Split AC Units</span>
              <span className="font-title text-title-md tabular-nums">{classroom.acCount} units</span>
            </li>
            {classroom.otherEquipment && (
              <li className="flex items-center justify-between p-sm rounded-md bg-surface border border-border">
                <span className="font-body text-body-md text-on-surface">Other Equipment</span>
                <span className="font-body text-body-sm text-on-surface-muted">{classroom.otherEquipment}</span>
              </li>
            )}
          </ul>
          <p className="font-body text-body-sm text-on-surface-muted mt-auto">
            Live relay actuator controls are disabled because no physical ESP32 controller is
            connected to {classroom.name}.
          </p>
        </article>
      </section>

      {/* Occupancy Logs Table */}
      <section className="bg-surface-card border border-border rounded-lg shadow-sm overflow-hidden">
        <div className="p-lg border-b border-border flex items-center justify-between">
          <div>
            <h2 className="font-display text-headline-sm text-on-surface">
              Logged Occupancy & Timetable Intervals
            </h2>
            <p className="font-body text-body-sm text-on-surface-muted">
              Stored independently of meter readings and matched strictly by timestamp overlap.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowOccModal(true)}
            className="font-label text-label-md text-primary hover:underline"
          >
            + Log Window
          </button>
        </div>

        {roomOccLogs.length === 0 ? (
          <div className="p-lg text-center font-body text-body-md text-on-surface-muted">
            No occupancy logs recorded for {classroom.name}. Idle energy metrics remain unavailable
            until overlapping logs are added.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border bg-surface">
                  <th className="px-md py-sm font-label text-label-md text-on-surface-muted">Interval Start</th>
                  <th className="px-md py-sm font-label text-label-md text-on-surface-muted">Interval End</th>
                  <th className="px-md py-sm font-label text-label-md text-on-surface-muted">Occupants</th>
                  <th className="px-md py-sm font-label text-label-md text-on-surface-muted">Status</th>
                  <th className="px-md py-sm font-label text-label-md text-on-surface-muted">Notes</th>
                  <th className="px-md py-sm font-label text-label-md text-on-surface-muted text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {roomOccLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-pale-sky/40">
                    <td className="px-md py-sm font-mono text-[12px]">
                      {new Date(log.intervalStart).toLocaleString()}
                    </td>
                    <td className="px-md py-sm font-mono text-[12px]">
                      {new Date(log.intervalEnd).toLocaleString()}
                    </td>
                    <td className="px-md py-sm font-title text-title-md tabular-nums">
                      {log.occupantsCount}
                    </td>
                    <td className="px-md py-sm font-body text-body-sm capitalize">
                      {log.occupancyStatus}
                    </td>
                    <td className="px-md py-sm font-body text-body-sm text-on-surface-muted">
                      {log.scheduleLabel || "—"}
                    </td>
                    <td className="px-md py-sm text-right">
                      <button
                        type="button"
                        onClick={() => deleteOccupancyLog(log.id)}
                        className="font-label text-label-sm text-danger hover:underline"
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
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
      <CampusMeterSetupModal
        isOpen={showMeterModal}
        defaultClassroomId={classroom.id}
        onClose={() => setShowMeterModal(false)}
      />
      <ManualReadingModal
        isOpen={showManualModal}
        defaultMeterId={roomMeters[0]?.id ?? null}
        onClose={() => setShowManualModal(false)}
      />
      <CsvImportModal
        isOpen={showCsvModal}
        defaultMeterId={roomMeters[0]?.id ?? null}
        onClose={() => setShowCsvModal(false)}
      />
      <OccupancyLogModal
        isOpen={showOccModal}
        defaultClassroomId={classroom.id}
        onClose={() => setShowOccModal(false)}
      />
    </div>
  );
}
