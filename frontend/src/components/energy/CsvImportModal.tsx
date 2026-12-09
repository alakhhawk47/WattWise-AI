import { useState, useRef, useEffect } from "react";
import { Upload, Loader2, X, FileSpreadsheet, AlertCircle, CheckCircle2 } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { useToast } from "@/components/ui/Toast";
import {
  parseEnergyCsv,
  MAX_CSV_BYTES,
  MAX_CSV_ROWS,
  type CsvParseResult,
} from "@/services/csvImportService";

interface CsvImportModalProps {
  isOpen: boolean;
  defaultMeterId?: string | null;
  onClose: () => void;
}

const SAMPLE_CSV = `timestamp,interval_end,value,unit,measurement_type
2026-12-01T09:00:00+05:30,2026-12-01T10:00:00+05:30,14.2,kWh,hourly_kwh
2026-12-01T10:00:00+05:30,2026-12-01T11:00:00+05:30,15.8,kWh,hourly_kwh
2026-12-01T11:00:00+05:30,2026-12-01T12:00:00+05:30,16.1,kWh,hourly_kwh`;

export function CsvImportModal({
  isOpen,
  defaultMeterId = null,
  onClose,
}: CsvImportModalProps) {
  const { campusMeters, importCampusReadingsBatch } = useApp();
  const { showToast } = useToast();

  const [meterId, setMeterId] = useState(defaultMeterId || campusMeters[0]?.id || "");
  const [fileName, setFileName] = useState("");
  const [parseResult, setParseResult] = useState<CsvParseResult | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setMeterId(defaultMeterId || campusMeters[0]?.id || "");
      setFileName("");
      setParseResult(null);
      setFileError(null);
    }
  }, [isOpen, defaultMeterId, campusMeters]);

  if (!isOpen) return null;

  const selectedMeter = campusMeters.find((m) => m.id === meterId);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedMeter) return;

    setFileError(null);
    setParseResult(null);

    if (!file.name.toLowerCase().endsWith(".csv")) {
      setFileError("Only .csv files are supported right now (XLSX import will follow).");
      return;
    }
    if (file.size > MAX_CSV_BYTES) {
      setFileError("File exceeds 2 MB limit.");
      return;
    }

    setFileName(file.name);
    const text = await file.text();
    const parsed = parseEnergyCsv(text, {
      defaultMeterId: selectedMeter.id,
      defaultMeasurementType: selectedMeter.measurementType,
      meters: campusMeters,
    });
    setParseResult(parsed);
  };

  const handleImport = async () => {
    if (!selectedMeter || !parseResult || parseResult.validRows.length === 0) return;
    setIsImporting(true);
    try {
      const res = await importCampusReadingsBatch({
        sourceType: "csv_import",
        sourceName: `CSV Import: ${fileName}`,
        sourceReference: fileName,
        measurementType: selectedMeter.measurementType,
        measurementUnit: selectedMeter.unit,
        rows: parseResult.validRows,
        notes: `Imported ${parseResult.validRows.length} validated rows (${parseResult.errors.length} validation errors skipped, ${parseResult.duplicateInFileCount} in-file duplicates skipped).`,
      });
      showToast({
        title: "CSV Imported",
        message: `Inserted ${res.insertedCount} readings (${res.skippedDuplicatesCount} DB duplicates skipped).`,
        type: "success",
      });
      onClose();
    } catch (err) {
      setFileError(err instanceof Error ? err.message : "Failed to import CSV batch.");
    } finally {
      setIsImporting(false);
    }
  };

  const downloadSample = () => {
    const blob = new Blob([SAMPLE_CSV], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "wattwise-campus-sample.csv";
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 500);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-md modal-backdrop"
      onClick={(e) => !isImporting && e.target === e.currentTarget && onClose()}
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-2xl rounded-lg border border-border bg-surface-card p-lg shadow-2xl animate-scale-in space-y-md max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-sm border-b border-border pb-sm">
          <div className="flex items-center gap-sm">
            <div className="rounded-md bg-pale-sky border border-border p-2">
              <FileSpreadsheet className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h2 className="font-display text-headline-sm text-on-surface">
                Import Campus Readings (CSV)
              </h2>
              <p className="text-body-sm text-on-surface-muted">
                Validates timestamps, units, measurement types, duplicates, and max {MAX_CSV_ROWS}{" "}
                rows per upload.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isImporting}
            aria-label="Close modal"
            className="p-1.5 rounded-sm text-on-surface-muted hover:bg-pale-sky"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {campusMeters.length === 0 ? (
          <p className="font-body text-body-md text-on-surface-muted">
            Create at least one campus meter before importing CSV readings.
          </p>
        ) : (
          <div className="space-y-md">
            <div className="flex flex-wrap items-end justify-between gap-md">
              <label className="flex-1 min-w-[240px] flex flex-col gap-xs">
                <span className="font-label text-label-md text-on-surface">
                  Default Target Meter
                </span>
                <select
                  value={meterId}
                  onChange={(e) => {
                    setMeterId(e.target.value);
                    setParseResult(null);
                  }}
                  className="px-3.5 py-2 min-h-[40px] rounded-[10px] border border-border bg-surface text-body-md text-on-surface"
                >
                  {campusMeters.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.meterCode} · {m.buildingName} ({m.measurementType} / {m.unit})
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="button"
                onClick={downloadSample}
                className="px-md py-xs min-h-[40px] rounded-[10px] border border-border font-label text-label-md text-primary hover:bg-pale-sky"
              >
                Download Sample CSV
              </button>
            </div>

            <div className="rounded-lg border border-dashed border-border bg-surface p-lg text-center space-y-sm">
              <input
                ref={fileRef}
                type="file"
                accept=".csv,text/csv"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="px-lg py-sm rounded-[10px] bg-pale-sky border border-border font-label text-label-md text-on-surface hover:bg-mist-blue inline-flex items-center gap-xs"
              >
                <Upload className="h-4 w-4" />
                {fileName ? `Selected: ${fileName}` : "Choose .CSV File"}
              </button>
              <p className="text-body-sm text-on-surface-muted">
                Required columns: <code>timestamp</code> (or <code>interval_start</code>),{" "}
                <code>value</code>. Optional: <code>interval_end</code>, <code>unit</code>,{" "}
                <code>measurement_type</code>, <code>meter_code</code>.
              </p>
            </div>

            {fileError && (
              <div className="rounded-md bg-danger-container border border-danger/30 p-sm flex items-start gap-xs text-body-sm text-on-danger-container">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{fileError}</span>
              </div>
            )}

            {parseResult && (
              <div className="space-y-sm">
                <div className="grid grid-cols-3 gap-sm">
                  <div className="rounded-md border border-border bg-efficient-container/60 p-sm">
                    <p className="text-body-sm text-on-efficient-container">Valid Rows</p>
                    <p className="font-display text-headline-sm text-efficient tabular-nums">
                      {parseResult.validRows.length}
                    </p>
                  </div>
                  <div className="rounded-md border border-border bg-warning-container/60 p-sm">
                    <p className="text-body-sm text-on-warning-container">In-File Duplicates</p>
                    <p className="font-display text-headline-sm text-on-warning-container tabular-nums">
                      {parseResult.duplicateInFileCount}
                    </p>
                  </div>
                  <div className="rounded-md border border-border bg-danger-container/60 p-sm">
                    <p className="text-body-sm text-on-danger-container">Validation Errors</p>
                    <p className="font-display text-headline-sm text-on-danger-container tabular-nums">
                      {parseResult.errors.length}
                    </p>
                  </div>
                </div>

                {parseResult.errors.length > 0 && (
                  <div className="rounded-md border border-danger/30 bg-danger-container/40 p-sm max-h-40 overflow-y-auto space-y-1 text-body-sm text-on-danger-container">
                    {parseResult.errors.slice(0, 20).map((err, i) => (
                      <p key={i}>
                        <strong>Row {err.row}:</strong> {err.message}
                      </p>
                    ))}
                    {parseResult.errors.length > 20 && (
                      <p>...and {parseResult.errors.length - 20} more row errors.</p>
                    )}
                  </div>
                )}

                {parseResult.validRows.length > 0 && (
                  <div className="rounded-md bg-efficient-container/40 border border-efficient/30 p-sm flex items-center gap-xs text-body-sm text-on-efficient-container">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>
                      Ready to insert {parseResult.validRows.length} validated readings into Supabase
                      (existing DB timestamps will be safely deduplicated).
                    </span>
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-end gap-sm pt-sm border-t border-border">
              <button
                type="button"
                onClick={onClose}
                disabled={isImporting}
                className="px-md py-xs min-h-[40px] rounded-[10px] border border-border font-label text-label-md text-on-surface hover:bg-pale-sky"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleImport}
                disabled={isImporting || !parseResult || parseResult.validRows.length === 0}
                className="px-lg py-xs min-h-[40px] inline-flex items-center gap-xs rounded-[10px] bg-primary text-on-primary font-label text-label-md hover:bg-slate-blue disabled:opacity-50"
              >
                {isImporting && <Loader2 className="h-4 w-4 animate-spin" />}
                Import {parseResult?.validRows.length || 0} Validated Rows
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
