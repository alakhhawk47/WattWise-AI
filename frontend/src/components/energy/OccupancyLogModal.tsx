import { useState, useEffect } from "react";
import { Loader2, X, Users, Upload } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { useToast } from "@/components/ui/Toast";
import { parseOccupancyCsv } from "@/services/occupancyService";
import type { OccupancyStatus } from "@/types/database";

interface OccupancyLogModalProps {
  isOpen: boolean;
  defaultClassroomId?: string | null;
  onClose: () => void;
}

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function toInputDt(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:00`;
}

export function OccupancyLogModal({
  isOpen,
  defaultClassroomId = null,
  onClose,
}: OccupancyLogModalProps) {
  const { classrooms, createOccupancyLog, importOccupancyBatch } = useApp();
  const { showToast } = useToast();

  const [classroomId, setClassroomId] = useState(defaultClassroomId || classrooms[0]?.id || "");
  const [intervalStart, setIntervalStart] = useState(() => toInputDt(new Date()));
  const [intervalEnd, setIntervalEnd] = useState(() =>
    toInputDt(new Date(Date.now() + 3600 * 1000))
  );
  const [occupantsCount, setOccupantsCount] = useState("0");
  const [status, setStatus] = useState<OccupancyStatus>("vacant");
  const [scheduleLabel, setScheduleLabel] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setClassroomId(defaultClassroomId || classrooms[0]?.id || "");
      setError(null);
    }
  }, [isOpen, defaultClassroomId, classrooms]);

  if (!isOpen) return null;

  const selectedRoom = classrooms.find((c) => c.id === classroomId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const sMs = Date.parse(intervalStart);
    const eMs = Date.parse(intervalEnd);
    if (!Number.isFinite(sMs) || !Number.isFinite(eMs) || eMs <= sMs) {
      setError("Interval end must be strictly after interval start.");
      return;
    }
    const occ = Number(occupantsCount);
    if (!Number.isInteger(occ) || occ < 0) {
      setError("Occupants count must be an integer >= 0.");
      return;
    }

    setIsSaving(true);
    setError(null);
    try {
      await createOccupancyLog({
        classroomId: classroomId || null,
        buildingName: selectedRoom?.building || null,
        intervalStart: new Date(sMs).toISOString(),
        intervalEnd: new Date(eMs).toISOString(),
        occupantsCount: occ,
        capacitySnapshot: selectedRoom?.capacity ?? null,
        occupancyStatus: status,
        scheduleLabel,
        sourceType: "manual_log",
        sourceReference: "manual_occupancy_entry",
      });
      showToast({
        title: "Occupancy Log Saved",
        message: `Logged ${occ} occupant(s) for ${selectedRoom?.name || "Campus"}.`,
        type: "success",
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save occupancy log.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleOccCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setIsSaving(true);
    try {
      const txt = await file.text();
      const { validRows, errors } = parseOccupancyCsv(txt, classrooms, file.name);
      if (errors.length > 0 && validRows.length === 0) {
        setError(errors[0].message);
        return;
      }
      const inserted = await importOccupancyBatch(validRows);
      showToast({
        title: "Occupancy CSV Imported",
        message: `Imported ${inserted} timetable/occupancy intervals${errors.length > 0 ? ` (${errors.length} skipped)` : ""}.`,
        type: "success",
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed importing occupancy CSV.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-md modal-backdrop"
      onClick={(e) => !isSaving && e.target === e.currentTarget && onClose()}
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-lg rounded-lg border border-border bg-surface-card p-lg shadow-2xl animate-scale-in space-y-md">
        <div className="flex items-start justify-between gap-sm border-b border-border pb-sm">
          <div className="flex items-center gap-sm">
            <div className="rounded-md bg-pale-sky border border-border p-2">
              <Users className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h2 className="font-display text-headline-sm text-on-surface">
                Log Occupancy or Schedule
              </h2>
              <p className="text-body-sm text-on-surface-muted">
                Record occupied or vacant hours to measure unoccupied energy use.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            aria-label="Close modal"
            className="p-1.5 rounded-sm text-on-surface-muted hover:bg-pale-sky"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && (
          <div className="rounded-md bg-danger-container border border-danger/30 p-sm text-body-sm text-on-danger-container">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-md">
          <label className="flex flex-col gap-xs">
            <span className="font-label text-label-md text-on-surface">Classroom</span>
            <select
              value={classroomId}
              onChange={(e) => setClassroomId(e.target.value)}
              className="px-3.5 py-2 min-h-[40px] rounded-[10px] border border-border bg-surface text-body-md text-on-surface"
            >
              <option value="">Campus-wide / Building log</option>
              {classrooms.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.building} · Cap {c.capacity})
                </option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-md">
            <label className="flex flex-col gap-xs">
              <span className="font-label text-label-md text-on-surface">
                Interval Start <span className="text-terracotta-deep">*</span>
              </span>
              <input
                type="datetime-local"
                value={intervalStart}
                onChange={(e) => setIntervalStart(e.target.value)}
                className="px-3.5 py-2 min-h-[40px] rounded-[10px] border border-border bg-surface text-body-md text-on-surface"
              />
            </label>

            <label className="flex flex-col gap-xs">
              <span className="font-label text-label-md text-on-surface">
                Interval End <span className="text-terracotta-deep">*</span>
              </span>
              <input
                type="datetime-local"
                value={intervalEnd}
                onChange={(e) => setIntervalEnd(e.target.value)}
                className="px-3.5 py-2 min-h-[40px] rounded-[10px] border border-border bg-surface text-body-md text-on-surface"
              />
            </label>

            <label className="flex flex-col gap-xs">
              <span className="font-label text-label-md text-on-surface">
                Occupants Count <span className="text-terracotta-deep">*</span>
              </span>
              <input
                type="number"
                min="0"
                value={occupantsCount}
                onChange={(e) => {
                  setOccupantsCount(e.target.value);
                  if (Number(e.target.value) === 0) setStatus("vacant");
                  else setStatus("occupied");
                }}
                className="px-3.5 py-2 min-h-[40px] rounded-[10px] border border-border bg-surface text-body-md text-on-surface tabular-nums"
              />
            </label>

            <label className="flex flex-col gap-xs">
              <span className="font-label text-label-md text-on-surface">Status</span>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as OccupancyStatus)}
                className="px-3.5 py-2 min-h-[40px] rounded-[10px] border border-border bg-surface text-body-md text-on-surface"
              >
                <option value="vacant">Vacant (0 occupants)</option>
                <option value="occupied">Occupied</option>
                <option value="scheduled">Scheduled Session</option>
                <option value="holiday">Holiday / Off-Hours</option>
              </select>
            </label>

            <label className="flex flex-col gap-xs sm:col-span-2">
              <span className="font-label text-label-md text-on-surface">
                Timetable / Notes (Optional)
              </span>
              <input
                type="text"
                value={scheduleLabel}
                onChange={(e) => setScheduleLabel(e.target.value)}
                placeholder="e.g., After-hours vacant window / CS301 Lecture"
                className="px-3.5 py-2 min-h-[40px] rounded-[10px] border border-border bg-surface text-body-md text-on-surface"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-sm pt-sm border-t border-border">
            <label className="cursor-pointer inline-flex items-center gap-xs font-label text-label-md text-primary hover:underline">
              <Upload className="h-4 w-4" />
              Import Occupancy CSV
              <input type="file" accept=".csv" onChange={handleOccCsv} className="hidden" />
            </label>

            <div className="flex items-center gap-sm">
              <button
                type="button"
                onClick={onClose}
                disabled={isSaving}
                className="px-md py-xs min-h-[40px] rounded-[10px] border border-border font-label text-label-md text-on-surface hover:bg-pale-sky"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="px-4 py-2 min-h-[40px] inline-flex items-center gap-2 rounded-xl bg-primary text-on-primary font-label text-label-md font-semibold hover:bg-primary/90 disabled:opacity-50 transition-colors cursor-pointer"
              >
                {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                Save Log
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
