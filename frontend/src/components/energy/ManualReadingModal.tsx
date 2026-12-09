import { useState, useEffect } from "react";
import { Loader2, X, ClipboardEdit } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { useToast } from "@/components/ui/Toast";

interface ManualReadingModalProps {
  isOpen: boolean;
  defaultMeterId?: string | null;
  onClose: () => void;
}

function toLocalDateTimeInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:00`;
}

export function ManualReadingModal({
  isOpen,
  defaultMeterId = null,
  onClose,
}: ManualReadingModalProps) {
  const { campusMeters, insertManualReading } = useApp();
  const { showToast } = useToast();

  const [meterId, setMeterId] = useState(defaultMeterId || campusMeters[0]?.id || "");
  const [timestamp, setTimestamp] = useState(() => toLocalDateTimeInput(new Date()));
  const [intervalEnd, setIntervalEnd] = useState(() =>
    toLocalDateTimeInput(new Date(Date.now() + 3600 * 1000))
  );
  const [value, setValue] = useState("");
  const [isHistorical, setIsHistorical] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setMeterId(defaultMeterId || campusMeters[0]?.id || "");
      setError(null);
      setValue("");
    }
  }, [isOpen, defaultMeterId, campusMeters]);

  if (!isOpen) return null;

  const selectedMeter = campusMeters.find((m) => m.id === meterId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMeter) {
      setError("Please create and select a campus meter first.");
      return;
    }

    const numVal = Number(value);
    if (!value.trim() || !Number.isFinite(numVal) || numVal < 0) {
      setError("Enter a valid non-negative measurement value.");
      return;
    }

    const tsMs = Date.parse(timestamp);
    if (!Number.isFinite(tsMs)) {
      setError("Enter a valid timestamp.");
      return;
    }

    let resolvedIntervalStart: string | null = null;
    let resolvedIntervalEnd: string | null = null;
    if (selectedMeter.measurementType === "hourly_kwh") {
      const endMs = Date.parse(intervalEnd);
      if (!Number.isFinite(endMs) || endMs <= tsMs) {
        setError("For hourly kWh readings, interval end must be after interval start.");
        return;
      }
      resolvedIntervalStart = new Date(tsMs).toISOString();
      resolvedIntervalEnd = new Date(endMs).toISOString();
    }

    setIsSaving(true);
    setError(null);
    try {
      await insertManualReading({
        meterId: selectedMeter.id,
        classroomId: selectedMeter.classroomId,
        measurementType: selectedMeter.measurementType,
        timestamp: new Date(tsMs).toISOString(),
        intervalStart: resolvedIntervalStart,
        intervalEnd: resolvedIntervalEnd,
        value: numVal,
        isHistorical,
      });
      showToast({
        title: "Reading Saved",
        message: `Recorded ${numVal} ${selectedMeter.unit} on ${selectedMeter.meterCode}.`,
        type: "success",
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save reading.");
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
              <ClipboardEdit className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h2 className="font-display text-headline-sm text-on-surface">
                Enter Manual Meter Reading
              </h2>
              <p className="text-body-sm text-on-surface-muted">
                Recorded with source_type=&ldquo;manual_entry&rdquo; and full provenance metadata.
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

        {campusMeters.length === 0 ? (
          <p className="font-body text-body-md text-on-surface-muted">
            No campus meters configured yet. Register a meter first before entering readings.
          </p>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-md">
            <label className="flex flex-col gap-xs">
              <span className="font-label text-label-md text-on-surface">
                Target Campus Meter <span className="text-terracotta-deep">*</span>
              </span>
              <select
                value={meterId}
                onChange={(e) => setMeterId(e.target.value)}
                className="px-3.5 py-2 min-h-[40px] rounded-[10px] border border-border bg-surface text-body-md text-on-surface"
              >
                {campusMeters.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.meterCode} · {m.buildingName} ({m.measurementType} / {m.unit})
                  </option>
                ))}
              </select>
            </label>

            {selectedMeter && (
              <div className="rounded-md bg-pale-sky/70 border border-border px-md py-sm text-body-sm text-on-surface-muted">
                Unit locked to <strong className="text-on-surface">{selectedMeter.unit}</strong> (
                {selectedMeter.measurementType}) · Timezone:{" "}
                <strong className="text-on-surface">{selectedMeter.timezone}</strong>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-md">
              <label className="flex flex-col gap-xs">
                <span className="font-label text-label-md text-on-surface">
                  {selectedMeter?.measurementType === "hourly_kwh"
                    ? "Interval Start"
                    : "Reading Timestamp"}{" "}
                  <span className="text-terracotta-deep">*</span>
                </span>
                <input
                  type="datetime-local"
                  value={timestamp}
                  onChange={(e) => setTimestamp(e.target.value)}
                  className="px-3.5 py-2 min-h-[40px] rounded-[10px] border border-border bg-surface text-body-md text-on-surface"
                />
              </label>

              {selectedMeter?.measurementType === "hourly_kwh" && (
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
              )}

              <label className="flex flex-col gap-xs sm:col-span-2">
                <span className="font-label text-label-md text-on-surface">
                  Measured Value ({selectedMeter?.unit || "kWh"}){" "}
                  <span className="text-terracotta-deep">*</span>
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  placeholder={`e.g., 14.8 (${selectedMeter?.unit || "kWh"})`}
                  className="px-3.5 py-2 min-h-[40px] rounded-[10px] border border-border bg-surface text-body-md text-on-surface tabular-nums"
                />
              </label>
            </div>

            <label className="flex items-center gap-sm cursor-pointer">
              <input
                type="checkbox"
                checked={isHistorical}
                onChange={(e) => setIsHistorical(e.target.checked)}
                className="w-4 h-4 rounded accent-primary"
              />
              <span className="text-body-sm text-on-surface-muted">
                Mark as historical meter log (recommended for manually logged past readings)
              </span>
            </label>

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
                className="px-lg py-xs min-h-[40px] inline-flex items-center gap-xs rounded-[10px] bg-primary text-on-primary font-label text-label-md hover:bg-slate-blue disabled:opacity-50"
              >
                {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                Save Reading
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
