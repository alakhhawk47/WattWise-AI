import { useState, useEffect } from "react";
import { Loader2, X, Gauge } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { useToast } from "@/components/ui/Toast";
import type { MeasurementType } from "@/types/database";
import { cn } from "@/lib/utils";

interface CampusMeterSetupModalProps {
  isOpen: boolean;
  defaultClassroomId?: string | null;
  onClose: () => void;
}

const COMMON_TIMEZONES = [
  "Asia/Kolkata",
  "UTC",
  "America/New_York",
  "America/Chicago",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Zurich",
];

export function CampusMeterSetupModal({
  isOpen,
  defaultClassroomId = null,
  onClose,
}: CampusMeterSetupModalProps) {
  const { classrooms, createCampusMeter } = useApp();
  const { showToast } = useToast();

  const [meterCode, setMeterCode] = useState("");
  const [buildingName, setBuildingName] = useState("");
  const [classroomId, setClassroomId] = useState<string>(defaultClassroomId || "");
  const [timezone, setTimezone] = useState("Asia/Kolkata");
  const [measurementType, setMeasurementType] = useState<MeasurementType>("hourly_kwh");
  const [spaceUse, setSpaceUse] = useState("Academic Classroom Meter");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setClassroomId(defaultClassroomId || "");
      const matched = classrooms.find((c) => c.id === defaultClassroomId);
      if (matched) {
        setBuildingName(matched.building);
      }
      setError(null);
    }
  }, [isOpen, defaultClassroomId, classrooms]);

  if (!isOpen) return null;

  const handleClassroomChange = (nextId: string) => {
    setClassroomId(nextId);
    const matched = classrooms.find((c) => c.id === nextId);
    if (matched && !buildingName.trim()) {
      setBuildingName(matched.building);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!meterCode.trim()) {
      setError("Meter Code is required (e.g. MAIN-BLOCK-A).");
      return;
    }
    if (!buildingName.trim()) {
      setError("Building Name is required.");
      return;
    }

    setIsSaving(true);
    setError(null);
    try {
      const created = await createCampusMeter({
        meterCode: meterCode.trim(),
        buildingName: buildingName.trim(),
        classroomId: classroomId || null,
        primarySpaceUse: spaceUse.trim(),
        timezone,
        measurementType,
      });
      showToast({
        title: "Campus Meter Registered",
        message: `${created.meterCode} (${created.measurementType}) is ready for readings.`,
        type: "success",
      });
      setMeterCode("");
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create meter.");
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
              <Gauge className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h2 className="font-display text-headline-sm text-on-surface">
                Add Electricity Meter
              </h2>
              <p className="text-body-sm text-on-surface-muted">
                Set up a building or classroom meter with its measurement unit and local timezone.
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
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-md">
            <label className="flex flex-col gap-xs">
              <span className="font-label text-label-md text-on-surface">
                Meter Code <span className="text-terracotta-deep">*</span>
              </span>
              <input
                type="text"
                value={meterCode}
                onChange={(e) => setMeterCode(e.target.value)}
                placeholder="e.g., SUB-CS-101"
                className="px-3.5 py-2 min-h-[40px] rounded-[10px] border border-border bg-surface text-body-md text-on-surface"
              />
            </label>

            <label className="flex flex-col gap-xs">
              <span className="font-label text-label-md text-on-surface">
                Building Name <span className="text-terracotta-deep">*</span>
              </span>
              <input
                type="text"
                value={buildingName}
                onChange={(e) => setBuildingName(e.target.value)}
                placeholder="e.g., Block A"
                className="px-3.5 py-2 min-h-[40px] rounded-[10px] border border-border bg-surface text-body-md text-on-surface"
              />
            </label>

            <label className="flex flex-col gap-xs sm:col-span-2">
              <span className="font-label text-label-md text-on-surface">
                Linked Classroom (Optional)
              </span>
              <select
                value={classroomId}
                onChange={(e) => handleClassroomChange(e.target.value)}
                className="px-3.5 py-2 min-h-[40px] rounded-[10px] border border-border bg-surface text-body-md text-on-surface"
              >
                <option value="">Building-wide / Unassigned</option>
                {classrooms.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.building} · Floor {c.floor})
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-xs">
              <span className="font-label text-label-md text-on-surface">
                Measurement Type <span className="text-terracotta-deep">*</span>
              </span>
              <select
                value={measurementType}
                onChange={(e) => setMeasurementType(e.target.value as MeasurementType)}
                className="px-3.5 py-2 min-h-[40px] rounded-[10px] border border-border bg-surface text-body-md text-on-surface"
              >
                <option value="hourly_kwh">Hourly Energy (kWh)</option>
                <option value="power_kw">Instantaneous Power (kW)</option>
                <option value="cumulative_kwh">Cumulative Meter Register (kWh)</option>
              </select>
            </label>

            <label className="flex flex-col gap-xs">
              <span className="font-label text-label-md text-on-surface">
                Building Local Timezone
              </span>
              <select
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="px-3.5 py-2 min-h-[40px] rounded-[10px] border border-border bg-surface text-body-md text-on-surface"
              >
                {COMMON_TIMEZONES.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-xs sm:col-span-2">
              <span className="font-label text-label-md text-on-surface">Space Description</span>
              <input
                type="text"
                value={spaceUse}
                onChange={(e) => setSpaceUse(e.target.value)}
                className="px-3.5 py-2 min-h-[40px] rounded-[10px] border border-border bg-surface text-body-md text-on-surface"
              />
            </label>
          </div>

          <div className="flex justify-end gap-sm pt-sm border-t border-border">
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
              className={cn(
                "px-4 py-2 min-h-[40px] inline-flex items-center gap-2 rounded-xl bg-primary text-on-primary font-label text-label-md font-semibold hover:bg-primary/90 disabled:opacity-50 transition-colors cursor-pointer"
              )}
            >
              {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
              Create Meter
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
