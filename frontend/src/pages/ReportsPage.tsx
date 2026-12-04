import { useState, useEffect, useCallback, useMemo } from "react";
import { Loader2, Plus, Trash2, X, CheckCircle2 } from "lucide-react";
import { jsPDF } from "jspdf";
import { reportService } from "@/services/reportService";
import { storageService } from "@/services/storageService";
import { computeAnalyticsFromClassrooms } from "@/services/campusAnalyticsService";
import { useToast } from "@/components/ui/Toast";
import { useAuth } from "@/hooks/useAuth";
import { useApp } from "@/context/AppContext";
import { isSupabaseConfigured } from "@/lib/supabase";
import type { College } from "@/types/database";
import type { Classroom, Recommendation, Alert, ReportItem } from "@/types";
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
  alerts: Alert[],
  recommendations: Recommendation[]
): Blob {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const analytics = computeAnalyticsFromClassrooms(classrooms);
  const totalPower = Math.round(classrooms.reduce((s, r) => s + r.currentPower, 0) * 10) / 10;
  const resolvedAlerts = alerts.filter((a) => a.isRead).length;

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

  // Report title
  doc.setTextColor(36, 40, 43);
  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  const titleLines = doc.splitTextToSize(report.title, pageWidth - 30);
  doc.text(titleLines, 15, 50);

  let yPos = 50 + titleLines.length * 6;

  // Metadata
  doc.setFontSize(9.5);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(82, 110, 128);
  doc.text(`Institution: ${college.institution_name}`, 15, yPos + 4);
  doc.text(`Generated: ${report.generatedDate}   |   Category: ${report.category}`, 15, yPos + 10);
  doc.text("Telemetry Source: Simulated IoT Engine (ESP32 Hardware Roadmap Ready)", 15, yPos + 16);

  yPos += 22;
  doc.setDrawColor(232, 227, 218);
  doc.line(15, yPos, pageWidth - 15, yPos);
  yPos += 8;

  // Summary Metrics Table
  doc.setTextColor(36, 40, 43);
  doc.setFontSize(11);
  doc.setFont("helvetica", "bold");
  doc.text("Campus Key Metrics", 15, yPos);
  yPos += 7;

  doc.setFillColor(234, 241, 244);
  doc.rect(15, yPos - 4, pageWidth - 30, 9, "F");
  doc.setFontSize(9);
  doc.setTextColor(82, 110, 128);
  doc.text("Metric", 20, yPos + 1);
  doc.text("Value", 105, yPos + 1);
  doc.text("Status", 150, yPos + 1);
  yPos += 10;

  const metrics = [
    { metric: "Total Classrooms Monitored", value: String(classrooms.length), status: classrooms.length > 0 ? "Active" : "Empty" },
    { metric: "Total Student Capacity", value: `${analytics.totalCapacity} seats`, status: "Configured" },
    { metric: "Simulated Devices (Lights/Fans/AC)", value: String(analytics.totalDevices), status: "Simulated" },
    { metric: "Current Campus Power Draw", value: `${totalPower} kW`, status: "Monitored" },
    { metric: "Peak Projected Demand", value: `${analytics.peakPower} kW`, status: "Monitored" },
    { metric: "Est. Weekly Carbon Saved", value: `${analytics.carbonSavedTotal} kg CO2`, status: "Positive" },
    { metric: "Alerts Reviewed / Total", value: `${resolvedAlerts} / ${alerts.length}`, status: alerts.length > 0 ? "Tracked" : "Clear" },
  ];

  doc.setFont("helvetica", "normal");
  doc.setTextColor(36, 40, 43);
  metrics.forEach((row, i) => {
    if (i % 2 === 0) {
      doc.setFillColor(247, 245, 240);
      doc.rect(15, yPos - 4, pageWidth - 30, 8, "F");
    }
    doc.text(row.metric, 20, yPos);
    doc.text(row.value, 105, yPos);
    doc.text(row.status, 150, yPos);
    yPos += 8;
  });

  // Classrooms Breakdown Table
  yPos += 6;
  doc.setFontSize(11);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(36, 40, 43);
  doc.text("Classroom Breakdown", 15, yPos);
  yPos += 7;

  if (classrooms.length === 0) {
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(82, 110, 128);
    doc.text("No classrooms configured yet for this institution.", 20, yPos);
    yPos += 10;
  } else {
    doc.setFillColor(234, 241, 244);
    doc.rect(15, yPos - 4, pageWidth - 30, 8, "F");
    doc.setFontSize(8.5);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(82, 110, 128);
    doc.text("Classroom", 18, yPos + 1);
    doc.text("Building", 62, yPos + 1);
    doc.text("Cap.", 105, yPos + 1);
    doc.text("Draw (kW)", 125, yPos + 1);
    doc.text("Devices", 155, yPos + 1);
    yPos += 9;

    doc.setFont("helvetica", "normal");
    doc.setTextColor(36, 40, 43);
    classrooms.slice(0, 10).forEach((room, idx) => {
      if (idx % 2 === 0) {
        doc.setFillColor(247, 245, 240);
        doc.rect(15, yPos - 4, pageWidth - 30, 7, "F");
      }
      doc.text(room.name.slice(0, 22), 18, yPos);
      doc.text(room.building.slice(0, 20), 62, yPos);
      doc.text(String(room.capacity), 105, yPos);
      doc.text(`${room.currentPower} / ${room.expectedPower}`, 125, yPos);
      doc.text(`${room.lightsCount}L ${room.fansCount}F ${room.acCount}AC`, 155, yPos);
      yPos += 7;
    });
  }

  // Dynamic AI Recommendations
  if (yPos < 245) {
    yPos += 6;
    doc.setFontSize(11);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(36, 40, 43);
    doc.text("AI Recommendations", 15, yPos);
    yPos += 7;

    doc.setFontSize(8.5);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(82, 110, 128);
    const recItems =
      recommendations.length > 0
        ? recommendations.slice(0, 3).map((r) => r.message)
        : [
            `Add classrooms in ${college.institution_name} to receive tailored energy-saving recommendations.`,
          ];

    recItems.forEach((rec, i) => {
      const lines = doc.splitTextToSize(`${i + 1}. ${rec}`, pageWidth - 36);
      doc.text(lines, 18, yPos);
      yPos += lines.length * 5 + 2;
    });
  }

  // Footer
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
  const { classrooms, alerts, recommendations } = useApp();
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
      const pdfBlob = generateReportPDF(report, college, classrooms, alerts, recommendations);

      const isoDate = new Date().toISOString().slice(0, 10);
      const categorySlug = report.category.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      const collegeSlug = college.institution_name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "")
        .slice(0, 30);
      const filename = `wattwise-${collegeSlug}-${categorySlug}-${isoDate}.pdf`;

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
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-md">
        <div>
          <h1 className="font-display text-headline-md md:text-headline-lg-mobile text-on-surface">
            Reports & Sustainability
          </h1>
          <p className="font-body text-body-md text-on-surface-muted mt-xs">
            Generate and download PDF reports for {college?.institution_name || "your campus"} (
            {classrooms.length} {classrooms.length === 1 ? "Classroom" : "Classrooms"}).
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowGenerateModal(true)}
          className="px-md py-sm min-h-[42px] inline-flex items-center gap-xs rounded-[10px] bg-primary text-on-primary font-label text-label-lg hover:bg-slate-blue w-fit transition-colors"
        >
          <Plus className="h-4 w-4" />
          Generate New Report
        </button>
      </div>

      {statusNotice && (
        <div
          role="status"
          className="rounded-lg bg-efficient-container border border-efficient/40 p-md flex items-center gap-sm animate-fade-in"
        >
          <CheckCircle2 className="h-5 w-5 text-efficient shrink-0" />
          <p className="font-body text-body-md text-on-efficient-container">{statusNotice}</p>
        </div>
      )}

      {/* Search & Category Filter */}
      <section className="bg-surface-card border border-border rounded-lg p-md flex flex-wrap items-center gap-sm">
        <div className="relative flex-1 min-w-[200px]">
          <span
            className="material-symbols-outlined text-[18px] text-on-surface-muted absolute left-3 top-2.5 pointer-events-none"
            aria-hidden="true"
          >
            search
          </span>
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search reports..."
            className="w-full pl-9 pr-md py-xs min-h-[40px] rounded-[10px] bg-surface border border-border text-body-md text-on-surface placeholder:text-on-surface-muted focus:border-primary focus:outline-none"
          />
        </div>

        <select
          aria-label="Category filter"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-md py-xs min-h-[40px] rounded-[10px] bg-surface border border-border font-label text-label-md text-on-surface"
        >
          <option value="all">All Categories</option>
          {REPORT_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </section>

      {/* Report Cards */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-lg">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-48 rounded-lg border border-border bg-surface-card p-lg shimmer"
            />
          ))}
        </div>
      ) : filteredReports.length === 0 ? (
        <section className="rounded-lg border border-dashed border-border bg-surface-card p-2xl text-center space-y-sm">
          <p className="font-display text-headline-sm text-on-surface">No reports available</p>
          <p className="font-body text-body-md text-on-surface-muted">
            Click &ldquo;Generate New Report&rdquo; to create a downloadable PDF snapshot for your campus.
          </p>
        </section>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-lg">
          {filteredReports.map((report) => {
            const isAudit = report.category === "Audit";
            const isDownloading = downloadingId === report.id;
            return (
              <article
                key={report.id}
                className="bg-surface-card border border-border rounded-lg p-lg shadow-sm flex flex-col justify-between gap-md"
              >
                <div className="flex flex-col gap-xs">
                  <div className="flex items-center justify-between gap-sm">
                    <span
                      className={cn(
                        "px-sm py-xs rounded-full font-label text-label-sm",
                        isAudit
                          ? "bg-warning-container text-on-warning-container"
                          : "bg-mist-blue text-on-mist-blue"
                      )}
                    >
                      {report.category}
                    </span>
                    <span className="font-body text-body-sm text-on-surface-muted">
                      Generated: {report.generatedDate}
                    </span>
                  </div>

                  <h2 className="font-display text-headline-sm text-on-surface mt-xs">
                    {report.title}
                  </h2>
                  <p className="font-body text-body-md text-on-surface-muted">
                    {report.description}
                  </p>
                  <p className="font-body text-body-sm text-on-surface-muted">
                    {college?.institution_name} · {classrooms.length} Classrooms · Simulated Telemetry
                  </p>
                </div>

                <div className="flex items-center justify-between gap-sm pt-sm border-t border-border">
                  <button
                    type="button"
                    onClick={() => handleDownload(report)}
                    disabled={isDownloading}
                    className="px-md py-sm min-h-[40px] inline-flex items-center gap-xs rounded-[10px] bg-primary text-on-primary font-label text-label-md hover:bg-slate-blue disabled:opacity-50"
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

      {/* Generate New Report Modal */}
      {showGenerateModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-md modal-backdrop"
          onClick={(e) => !isGenerating && e.target === e.currentTarget && setShowGenerateModal(false)}
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-surface-card border border-border rounded-lg w-full max-w-md p-lg shadow-2xl animate-scale-in flex flex-col gap-md">
            <div className="flex items-center justify-between border-b border-border pb-sm">
              <h2 className="font-display text-headline-sm text-on-surface">Generate New Report</h2>
              <button
                type="button"
                onClick={() => setShowGenerateModal(false)}
                disabled={isGenerating}
                aria-label="Close modal"
                className="p-1.5 rounded-sm text-on-surface-muted hover:bg-pale-sky"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <label className="flex flex-col gap-xs">
              <span className="font-label text-label-md text-on-surface">Report Category</span>
              <select
                value={selectedType}
                onChange={(e) =>
                  setSelectedType(e.target.value as "Weekly" | "Monthly" | "Carbon" | "Audit")
                }
                className="px-md py-sm min-h-[42px] rounded-[10px] bg-surface border border-border text-body-md text-on-surface"
              >
                <option value="Weekly">Weekly Campus Consumption Breakdown</option>
                <option value="Monthly">Monthly Sustainability Summary</option>
                <option value="Carbon">Campus Carbon & Savings Impact</option>
                <option value="Audit">Energy Anomaly Audit & Resolution Log</option>
              </select>
            </label>

            <p className="font-body text-body-sm text-on-surface-muted">
              Generates a persistent report record for{" "}
              <strong className="text-on-surface">{college?.institution_name}</strong> ready for PDF
              download.
            </p>

            <div className="flex justify-end gap-sm pt-sm border-t border-border">
              <button
                type="button"
                onClick={() => setShowGenerateModal(false)}
                disabled={isGenerating}
                className="px-md py-sm min-h-[40px] rounded-[10px] border border-border font-label text-label-md text-on-surface hover:bg-pale-sky"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleGenerateReport}
                disabled={isGenerating}
                className="px-lg py-sm min-h-[40px] inline-flex items-center gap-xs rounded-[10px] bg-primary text-on-primary font-label text-label-md hover:bg-slate-blue disabled:opacity-50"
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
