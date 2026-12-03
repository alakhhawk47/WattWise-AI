// Reports Page — Dynamic College-Scoped Energy & Sustainability PDF Reports
// Generates downloadable PDF reports containing actual college and classroom data from Supabase

import { useState, useEffect, useCallback } from "react";
import {
  FileText,
  Download,
  Calendar,
  HardDrive,
  CheckCircle,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";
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

  window.setTimeout(() => {
    URL.revokeObjectURL(blobUrl);
  }, 1000);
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
  const totalPower =
    Math.round(classrooms.reduce((s, r) => s + r.currentPower, 0) * 10) / 10;
  const resolvedAlerts = alerts.filter((a) => a.isRead).length;

  // Header bar
  doc.setFillColor(22, 78, 46);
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
  doc.setTextColor(30, 30, 30);
  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  const titleLines = doc.splitTextToSize(report.title, pageWidth - 30);
  doc.text(titleLines, 15, 50);

  let yPos = 50 + titleLines.length * 6;

  // Report metadata
  doc.setFontSize(9.5);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(100, 100, 100);
  doc.text(`Institution: ${college.institution_name}`, 15, yPos + 4);
  doc.text(`Generated: ${report.generatedDate}   |   Category: ${report.category}`, 15, yPos + 10);
  doc.text(`Telemetry Source: Simulated IoT Engine (MVP)`, 15, yPos + 16);

  yPos += 22;
  doc.setDrawColor(200, 200, 200);
  doc.line(15, yPos, pageWidth - 15, yPos);
  yPos += 8;

  // Summary Metrics Table
  doc.setTextColor(30, 30, 30);
  doc.setFontSize(11);
  doc.setFont("helvetica", "bold");
  doc.text("Campus Key Metrics", 15, yPos);
  yPos += 7;

  doc.setFillColor(240, 240, 240);
  doc.rect(15, yPos - 4, pageWidth - 30, 9, "F");
  doc.setFontSize(9);
  doc.setTextColor(60, 60, 60);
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
    { metric: "Alerts Resolved / Total", value: `${resolvedAlerts} / ${alerts.length}`, status: alerts.length > 0 ? "Tracked" : "Clear" },
  ];

  doc.setFont("helvetica", "normal");
  doc.setTextColor(50, 50, 50);
  metrics.forEach((row, i) => {
    if (i % 2 === 0) {
      doc.setFillColor(248, 248, 248);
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
  doc.setTextColor(30, 30, 30);
  doc.text("Classroom Breakdown", 15, yPos);
  yPos += 7;

  if (classrooms.length === 0) {
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(100, 100, 100);
    doc.text("No classrooms configured yet for this institution.", 20, yPos);
    yPos += 10;
  } else {
    doc.setFillColor(240, 240, 240);
    doc.rect(15, yPos - 4, pageWidth - 30, 8, "F");
    doc.setFontSize(8.5);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(60, 60, 60);
    doc.text("Classroom", 18, yPos + 1);
    doc.text("Building", 62, yPos + 1);
    doc.text("Cap.", 105, yPos + 1);
    doc.text("Draw (kW)", 125, yPos + 1);
    doc.text("Devices", 155, yPos + 1);
    yPos += 9;

    doc.setFont("helvetica", "normal");
    doc.setTextColor(50, 50, 50);
    classrooms.slice(0, 10).forEach((room, idx) => {
      if (idx % 2 === 0) {
        doc.setFillColor(248, 248, 248);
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
    doc.setTextColor(30, 30, 30);
    doc.text("AI Recommendations", 15, yPos);
    yPos += 7;

    doc.setFontSize(8.5);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(60, 60, 60);
    const recItems =
      recommendations.length > 0
        ? recommendations.slice(0, 3).map((r) => r.message)
        : [`Add classrooms in ${college.institution_name} to receive tailored energy-saving recommendations.`];

    recItems.forEach((rec, i) => {
      const lines = doc.splitTextToSize(`${i + 1}. ${rec}`, pageWidth - 36);
      doc.text(lines, 18, yPos);
      yPos += lines.length * 5 + 2;
    });
  }

  // Footer
  const footerY = doc.internal.pageSize.getHeight() - 12;
  doc.setDrawColor(200, 200, 200);
  doc.line(15, footerY - 5, pageWidth - 15, footerY - 5);
  doc.setFontSize(8);
  doc.setTextColor(140, 140, 140);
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
  const [selectedType, setSelectedType] = useState<"Weekly" | "Monthly" | "Carbon" | "Audit">("Weekly");
  const [isGenerating, setIsGenerating] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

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

  const handleGenerateReport = async (
    reportType: "Weekly" | "Monthly" | "Carbon" | "Audit" = selectedType
  ) => {
    if (!college?.id || !user?.id) return;
    setIsGenerating(true);
    try {
      const created = await reportService.createReport(
        college.id,
        user.id,
        reportType,
        college.institution_name
      );
      setReports((prev) => [created, ...prev]);
      showToast({
        title: "Report Generated",
        message: `${reportType} report created for ${college.institution_name}.`,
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
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-primary/10 p-2.5">
            <FileText className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-foreground">Energy & Sustainability Reports</h1>
            <p className="text-sm text-muted-foreground">
              Generate and download institution-specific PDF audits for{" "}
              <span className="font-semibold text-foreground">
                {college?.institution_name || "your campus"}
              </span>
              .
            </p>
          </div>
        </div>

        {/* Generate New Report Controls */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <select
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value as typeof selectedType)}
            aria-label="Select report type"
            className="h-11 rounded-xl border border-input bg-card px-3 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
          >
            {REPORT_TYPES.map((t) => (
              <option key={t} value={t}>
                {t} Report
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => handleGenerateReport(selectedType)}
            disabled={isGenerating}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground shadow hover:bg-primary/90 transition-colors disabled:opacity-50"
          >
            {isGenerating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
            Generate Report
          </button>
        </div>
      </div>

      {/* Reports Grid or Empty State */}
      {isLoading ? (
        <div className="flex min-h-[240px] items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : reports.length === 0 ? (
        <div className="flex min-h-[280px] flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card p-8 text-center space-y-4">
          <div className="rounded-2xl bg-primary/10 p-4">
            <FileText className="h-10 w-10 text-primary" />
          </div>
          <div className="space-y-1 max-w-md">
            <h2 className="text-lg font-bold text-foreground">No reports generated yet.</h2>
            <p className="text-xs text-muted-foreground">
              Generate your first PDF sustainability report for {college?.institution_name} using
              your {classrooms.length} configured {classrooms.length === 1 ? "classroom" : "classrooms"}.
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleGenerateReport("Weekly")}
            disabled={isGenerating}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-xs font-semibold text-primary-foreground shadow hover:bg-primary/90 transition-colors disabled:opacity-50"
          >
            {isGenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            Generate Weekly Report
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {reports.map((report) => (
            <div
              key={report.id}
              className="flex flex-col justify-between rounded-2xl border border-border bg-card p-5 sm:p-6 shadow-sm card-hover space-y-4"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary font-mono">
                    {report.category}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleDeleteReport(report)}
                      aria-label={`Delete ${report.title}`}
                      className="rounded-lg p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <h3 className="text-base font-bold text-foreground">{report.title}</h3>
                <p className="text-xs leading-relaxed text-muted-foreground">{report.description}</p>
              </div>

              <div className="pt-4 border-t border-border flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-4 text-xs text-muted-foreground">
                  <div className="flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-muted-foreground/70" />
                    <span>{report.generatedDate}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <HardDrive className="h-3.5 w-3.5 text-muted-foreground/70" />
                    <span className="font-mono">{report.fileSize}</span>
                  </div>
                </div>

                <button
                  onClick={() => handleDownload(report)}
                  disabled={downloadingId === report.id}
                  aria-label={`Download ${report.title} PDF`}
                  className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-semibold text-primary-foreground shadow hover:bg-primary/90 transition-colors focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {downloadingId === report.id ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Generating PDF…
                    </>
                  ) : (
                    <>
                      <Download className="h-3.5 w-3.5" />
                      Download PDF
                    </>
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Report Generation Banner */}
      <div className="rounded-2xl border border-border bg-muted/30 p-5 sm:p-6 flex flex-col sm:flex-row items-center justify-between gap-4 card-hover">
        <div className="flex items-center gap-3">
          <CheckCircle className="h-6 w-6 text-emerald-500 shrink-0" />
          <div>
            <h4 className="text-sm font-semibold text-foreground">
              On-Demand Audit Generation
            </h4>
            <p className="text-xs text-muted-foreground">
              Every PDF reflects live classroom metrics and equipment for{" "}
              {college?.institution_name}.
            </p>
          </div>
        </div>
        <button
          onClick={() => handleGenerateReport("Audit")}
          disabled={isGenerating}
          aria-label="Generate Energy Audit Report"
          className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center rounded-xl border border-border bg-card px-4 py-2 text-xs font-medium text-foreground hover:bg-muted transition-colors shrink-0 focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50"
        >
          Generate Audit Now
        </button>
      </div>
    </div>
  );
}
