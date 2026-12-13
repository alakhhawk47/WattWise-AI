import { useState, useEffect, useCallback, useMemo } from "react";
import { Loader2, Plus, Trash2, X, CheckCircle2 } from "lucide-react";
import { jsPDF } from "jspdf";
import { reportService } from "@/services/reportService";
import { storageService } from "@/services/storageService";
import { useToast } from "@/components/ui/Toast";
import { getDisplayBuildingName } from "@/utils/demoBuildingNames";
import { useAuth } from "@/hooks/useAuth";
import { useApp } from "@/context/AppContext";
import { isSupabaseConfigured } from "@/lib/supabase";
import type { College } from "@/types/database";
import type { Classroom, ReportItem, DataMode } from "@/types";
import type { StatisticalAnalysisResult } from "@/services/statisticalAnalyticsService";
import { cn } from "@/lib/utils";

const REPORT_TYPES: Array<"Weekly" | "Monthly" | "Carbon" | "Audit"> = [
  "Weekly",
  "Monthly",
  "Carbon",
  "Audit",
];

const downloadBlob = (blob: Blob, filename: string) => {
  const blobUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = blobUrl;
  link.download = filename;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
};

function generateReportPDF(
  report: ReportItem,
  college: College,
  classrooms: Classroom[],
  dataMode: DataMode,
  analysis: StatisticalAnalysisResult | null
): Blob {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();

  // Deep Slate Stitch Header Bar (#263B4A)
  doc.setFillColor(38, 59, 74);
  doc.rect(0, 0, pageWidth, 38, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.setFont("helvetica", "bold");
  doc.text("WattWise AI", 15, 16);
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.text(
    `${college.institution_name}${college.campus_name ? ` — ${college.campus_name}` : ""}`,
    15,
    25
  );
  doc.setFontSize(8.5);
  doc.text(
    [college.institution_type, college.city, college.state].filter(Boolean).join(" • "),
    15,
    32
  );

  doc.setTextColor(36, 40, 43);
  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  const titleLines = doc.splitTextToSize(report.title, pageWidth - 30);
  doc.text(titleLines, 15, 50);

  let yPos = 50 + titleLines.length * 6;

  doc.setFontSize(9.5);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(82, 110, 128);
  doc.text(`Institution: ${college.institution_name}`, 15, yPos + 4);
  doc.text(
    `View: ${dataMode === "reference" ? "Explore Demo (Historical Sample Dataset - BDG1)" : "My Campus (Institutional Meter Records)"}`,
    15,
    yPos + 10
  );
  doc.text(
    `Generated: ${report.generatedDate}   |   Category: ${report.category}`,
    15,
    yPos + 16
  );

  yPos += 24;
  doc.setDrawColor(232, 227, 218);
  doc.line(15, yPos, pageWidth - 15, yPos);
  yPos += 8;

  // Statistical Provenance & Metrics Table
  doc.setTextColor(36, 40, 43);
  doc.setFontSize(11);
  doc.setFont("helvetica", "bold");
  doc.text("Measured Energy & Statistical Baseline Summary", 15, yPos);
  yPos += 7;

  doc.setFillColor(234, 241, 244);
  doc.rect(15, yPos - 4, pageWidth - 30, 9, "F");
  doc.setFontSize(9);
  doc.setTextColor(82, 110, 128);
  doc.text("Metric", 20, yPos + 1);
  doc.text("Value", 110, yPos + 1);
  doc.text("Notes / Scope", 150, yPos + 1);
  yPos += 10;

  const metrics = [
    {
      metric: "Active Building / Meter",
      value: analysis?.buildingName
        ? dataMode === "reference"
          ? getDisplayBuildingName(analysis.buildingName)
          : analysis.buildingName
        : "None selected",
      status:
        dataMode === "reference" && analysis?.buildingName
          ? `${analysis.buildingName} (${analysis.timezone})`
          : analysis?.timezone || "UTC",
    },
    {
      metric: "Verified Readings Count",
      value: String(analysis?.totalReadings ?? 0),
      status: analysis?.measurementType || "N/A",
    },
    {
      metric: "Total Measured Energy",
      value:
        analysis?.totalConsumption != null
          ? `${analysis.totalConsumption.toLocaleString()} ${analysis.unit}`
          : "N/A",
      status: dataMode === "reference" ? "BDG1 Measured" : "Campus Entry",
    },
    {
      metric: "Historical Median / Peak",
      value:
        analysis && analysis.totalReadings > 0
          ? `${analysis.medianValue} / ${analysis.peakValue} ${analysis.unit}`
          : "No data",
      status: "Median + 1.5xIQR",
    },
    {
      metric: "IQR Outlier Flags",
      value: String(analysis?.anomalies.length ?? 0),
      status: "Min 7 samples/hr",
    },
    {
      metric: "Measurement Period (Local TZ)",
      value:
        analysis?.periodStart && analysis?.periodEnd
          ? `${new Date(analysis.periodStart).toLocaleDateString("en-GB", { timeZone: analysis.timezone })} - ${new Date(analysis.periodEnd).toLocaleDateString("en-GB", { timeZone: analysis.timezone })}`
          : "N/A",
      status: analysis?.timezone || "UTC",
    },
    {
      metric: "Vacant-Only Idle Energy (0 Occ.)",
      value: analysis?.idleReport.available
        ? `${analysis.idleReport.idleEnergyTotal} ${analysis.idleReport.unit}`
        : "Unavailable",
      status: analysis?.idleReport.available ? "0-Occ. Only (No low-occ.)" : "No Occ. Logs",
    },
    {
      metric: "Carbon Footprint & Utility Cost",
      value: "Unavailable",
      status: "No regional factor/tariff",
    },
    {
      metric: "Configured Campus Classrooms",
      value: String(classrooms.length),
      status: "Active Workspace",
    },
  ];

  doc.setFont("helvetica", "normal");
  doc.setTextColor(36, 40, 43);
  metrics.forEach((row, i) => {
    if (i % 2 === 0) {
      doc.setFillColor(247, 245, 240);
      doc.rect(15, yPos - 4, pageWidth - 30, 8, "F");
    }
    doc.text(row.metric, 20, yPos);
    doc.text(row.value.slice(0, 22), 110, yPos);
    doc.text(row.status.slice(0, 22), 150, yPos);
    yPos += 8;
  });

  // Top IQR Anomalies
  yPos += 8;
  doc.setFontSize(11);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(36, 40, 43);
  doc.text("Explainable Statistical Anomaly Flags (Top 5)", 15, yPos);
  yPos += 7;

  doc.setFontSize(8.5);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(82, 110, 128);

  const topAnomalies = analysis?.anomalies.slice(0, 5) || [];
  if (topAnomalies.length === 0) {
    doc.text("No anomalies detected or insufficient meter data for baseline scoring.", 18, yPos);
    yPos += 10;
  } else {
    topAnomalies.forEach((anom, idx) => {
      const lines = doc.splitTextToSize(`${idx + 1}. ${anom.explanation}`, pageWidth - 36);
      doc.text(lines, 18, yPos);
      yPos += lines.length * 4.5 + 3;
    });
  }

  const footerY = doc.internal.pageSize.getHeight() - 12;
  doc.setDrawColor(232, 227, 218);
  doc.line(15, footerY - 5, pageWidth - 15, footerY - 5);
  doc.setFontSize(8);
  doc.setTextColor(120, 151, 169);
  doc.text(`WattWise AI — ${college.institution_name}`, 15, footerY);
  doc.text("Page 1 of 1", pageWidth - 32, footerY);

  return doc.output("blob");
}

export function ReportsPage() {
  const { user, college } = useAuth();
  const { dataMode, classrooms, activeAnalysis } = useApp();
  const { showToast } = useToast();

  const [reports, setReports] = useState<ReportItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");

  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [selectedType, setSelectedType] = useState<"Weekly" | "Monthly" | "Carbon" | "Audit">("Monthly");
  const [isGenerating, setIsGenerating] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const loadReports = useCallback(async () => {
    if (!college?.id) {
      setReports([]);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    try {
      const data = await reportService.getReports(college.id, college.institution_name);
      setReports(data);
    } catch (err) {
      console.warn("⚠️ Failed to load college reports:", err);
      setReports([]);
    } finally {
      setIsLoading(false);
    }
  }, [college?.id, college?.institution_name]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const filteredReports = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return reports.filter((r) => {
      const okCat = categoryFilter === "all" || r.category === categoryFilter;
      const okSearch =
        !q ||
        r.title.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q);
      return okCat && okSearch;
    });
  }, [reports, searchQuery, categoryFilter]);

  const handleGenerateReport = async () => {
    if (!college?.id || !user?.id) return;
    setIsGenerating(true);
    try {
      const created = await reportService.createReport(
        college.id,
        user.id,
        selectedType,
        college.institution_name
      );
      setReports((prev) => [created, ...prev]);
      setShowGenerateModal(false);
      setStatusNotice(`Report "${created.title}" generated cleanly.`);
      window.setTimeout(() => setStatusNotice(null), 4000);
      showToast({
        title: "Report Generated",
        message: `${selectedType} report created for ${college.institution_name}.`,
        type: "success",
      });
    } catch (err) {
      showToast({
        title: "Generation Failed",
        message: err instanceof Error ? err.message : "Could not create report.",
        type: "error",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownload = async (report: ReportItem) => {
    if (!college) return;
    setDownloadingId(report.id);

    try {
      const pdfBlob = generateReportPDF(
        report,
        college,
        classrooms,
        dataMode,
        activeAnalysis
      );

      const isoDate = new Date().toISOString().slice(0, 10);
      const categorySlug = report.category.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      const collegeSlug = college.institution_name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "")
        .slice(0, 30);
      const filename = `wattwise-${collegeSlug}-${dataMode}-${categorySlug}-${isoDate}.pdf`;

      if (isSupabaseConfigured && user?.id) {
        try {
          await storageService.uploadReportBlob(`${user.id}/${filename}`, pdfBlob);
        } catch (uploadErr) {
          console.warn("⚠️ Optional report storage upload notice:", uploadErr);
        }
      }

      downloadBlob(pdfBlob, filename);
      setStatusNotice(`Downloaded PDF: ${report.title}`);
      window.setTimeout(() => setStatusNotice(null), 4000);

      showToast({
        title: "Report Downloaded",
        message: `"${report.title}" downloaded successfully.`,
        type: "success",
        duration: 3500,
      });
    } catch (e) {
      console.error("PDF download/generation error:", e);
      showToast({
        title: "Download Failed",
        message: "Failed to generate PDF report. Please try again.",
        type: "error",
        duration: 3500,
      });
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDeleteReport = async (report: ReportItem) => {
    if (!college?.id) return;
    try {
      await reportService.deleteReport(report.id, college.id);
      setReports((prev) => prev.filter((r) => r.id !== report.id));
      showToast({
        title: "Report Removed",
        message: `"${report.title}" deleted.`,
        type: "info",
      });
    } catch (err) {
      showToast({
        title: "Delete Failed",
        message: err instanceof Error ? err.message : "Could not delete report.",
        type: "error",
      });
    }
  };

  return (
    <div className="flex flex-col gap-lg animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-md">
        <div>
          <h1 className="font-display text-headline-md md:text-headline-lg-mobile text-on-surface">
            Reports
          </h1>
          <p className="font-body text-body-md text-on-surface-muted mt-xs">
            Download PDF energy reports for {college?.institution_name || "your campus"}{" "}
            ({dataMode === "reference" ? "Explore Demo" : "My Campus"}).
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowGenerateModal(true)}
          className="px-4 py-2 min-h-[42px] inline-flex items-center gap-2 rounded-xl bg-primary text-on-primary font-label text-label-md font-semibold hover:bg-primary/90 shadow-xs w-fit transition-colors cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Generate New Report
        </button>
      </div>

      {statusNotice && (
        <div
          role="status"
          className="rounded-2xl bg-efficient-container border border-efficient/40 p-4 flex items-center gap-3 animate-fade-in"
        >
          <CheckCircle2 className="h-5 w-5 text-efficient shrink-0" />
          <p className="font-body text-body-md text-on-efficient-container">{statusNotice}</p>
        </div>
      )}

      <section className="bg-surface-card border border-border rounded-2xl p-4 flex flex-wrap items-center gap-3 shadow-xs">
        <div className="relative flex-1 min-w-[200px]">
          <span
            className="material-symbols-outlined text-[18px] text-on-surface-muted absolute left-3.5 top-2.5 pointer-events-none"
            aria-hidden="true"
          >
            search
          </span>
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search reports..."
            className="w-full pl-10 pr-4 py-2 min-h-[40px] rounded-full bg-surface border border-border text-body-md text-on-surface focus:outline-none focus:border-primary"
          />
        </div>

        <select
          aria-label="Category filter"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3.5 py-2 min-h-[40px] rounded-xl bg-surface border border-border font-label text-label-md text-on-surface focus:outline-none focus:border-primary"
        >
          <option value="all">All Categories</option>
          {REPORT_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </section>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {[1, 2].map((n) => (
            <div key={n} className="h-48 rounded-2xl border border-border bg-surface-card p-6 shimmer" />
          ))}
        </div>
      ) : filteredReports.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-border bg-surface-card p-12 text-center space-y-2 shadow-sm">
          <p className="font-display text-headline-sm text-on-surface">No reports available</p>
          <p className="font-body text-body-md text-on-surface-muted">
            Click &ldquo;Generate New Report&rdquo; to export a PDF summary of your energy usage.
          </p>
        </section>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredReports.map((report) => {
            const isAudit = report.category === "Audit";
            const isDownloading = downloadingId === report.id;
            return (
              <article
                key={report.id}
                className="bg-surface-card border border-border rounded-2xl p-6 shadow-sm hover:shadow-md transition-all flex flex-col justify-between gap-4"
              >
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-3">
                    <span
                      className={cn(
                        "px-2.5 py-0.5 rounded-full font-label text-[11px] font-semibold",
                        isAudit
                          ? "bg-orange-container text-on-orange-container"
                          : "bg-info-container text-on-info-container"
                      )}
                    >
                      {report.category}
                    </span>
                    <span className="font-body text-body-sm text-on-surface-muted">
                      Generated: {report.generatedDate}
                    </span>
                  </div>

                  <h2 className="font-display text-headline-sm text-on-surface mt-1">
                    {report.title}
                  </h2>
                  <p className="font-body text-body-md text-on-surface-muted">
                    {report.description}
                  </p>
                  <p className="font-body text-body-sm text-on-surface-muted">
                    {dataMode === "reference" ? "Explore Demo" : "My Campus"} ·{" "}
                    {activeAnalysis?.totalReadings ?? 0} readings
                  </p>
                </div>

                <div className="flex items-center justify-between gap-3 pt-3 border-t border-border">
                  <button
                    type="button"
                    onClick={() => handleDownload(report)}
                    disabled={isDownloading}
                    className="px-4 py-2 min-h-[40px] inline-flex items-center gap-2 rounded-xl bg-primary text-on-primary font-label text-label-md font-semibold hover:bg-primary/90 shadow-xs disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    {isDownloading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                        picture_as_pdf
                      </span>
                    )}
                    {isDownloading ? "Preparing PDF..." : "Download PDF"}
                  </button>

                  {!report.id.startsWith("default-") && (
                    <button
                      type="button"
                      onClick={() => handleDeleteReport(report)}
                      aria-label={`Delete ${report.title}`}
                      className="p-2 rounded-sm text-on-surface-muted hover:text-danger hover:bg-danger-container/60 transition-colors"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </section>
      )}

      {showGenerateModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-md modal-backdrop"
          onClick={(e) => !isGenerating && e.target === e.currentTarget && setShowGenerateModal(false)}
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-surface-card border border-border rounded-2xl w-full max-w-md p-6 shadow-2xl animate-scale-in flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="font-display text-headline-sm text-on-surface">Generate New Report</h2>
              <button
                type="button"
                onClick={() => setShowGenerateModal(false)}
                disabled={isGenerating}
                aria-label="Close modal"
                className="p-1.5 rounded-lg text-on-surface-muted hover:bg-pale-sky cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">Report Category</span>
              <select
                value={selectedType}
                onChange={(e) =>
                  setSelectedType(e.target.value as "Weekly" | "Monthly" | "Carbon" | "Audit")
                }
                className="px-3.5 py-2.5 min-h-[42px] rounded-xl bg-surface border border-border text-body-md text-on-surface focus:outline-none focus:border-primary"
              >
                <option value="Weekly">Weekly Consumption Summary</option>
                <option value="Monthly">Monthly Energy &amp; Efficiency Summary</option>
                <option value="Carbon">Sustainability &amp; Metering Summary</option>
                <option value="Audit">Energy Audit &amp; Anomaly Log</option>
              </select>
            </label>

            <div className="flex justify-end gap-2.5 pt-3 border-t border-border">
              <button
                type="button"
                onClick={() => setShowGenerateModal(false)}
                disabled={isGenerating}
                className="px-4 py-2 min-h-[40px] rounded-xl border border-border font-label text-label-md text-on-surface hover:bg-pale-sky cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleGenerateReport}
                disabled={isGenerating}
                className="px-5 py-2 min-h-[40px] inline-flex items-center gap-2 rounded-xl bg-primary text-on-primary font-label text-label-md font-semibold hover:bg-primary/90 disabled:opacity-50 cursor-pointer"
              >
                {isGenerating && <Loader2 className="h-4 w-4 animate-spin" />}
                {isGenerating ? "Generating..." : "Create Report"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
