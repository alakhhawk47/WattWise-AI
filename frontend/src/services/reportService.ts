import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import type { DbReport } from "@/types/database";
import type { ReportItem } from "@/types";

function mapDbReportToItem(row: DbReport, institutionName?: string): ReportItem {
  const genDate = new Date(row.generated_at).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  const campusLabel = institutionName ? `${institutionName} ` : "";

  return {
    id: row.id,
    collegeId: row.college_id ?? undefined,
    title: row.title,
    description: `${campusLabel}${row.report_type} energy performance assessment, classroom load analysis, and sustainability breakdown.`,
    generatedDate: genDate,
    category: row.report_type,
    fileSize: "1.8 MB",
    downloadUrl: row.download_url,
  };
}

export const reportService = {
  /**
   * Fetch reports strictly belonging to the user's college.
   */
  async getReports(collegeId?: string | null, institutionName?: string): Promise<ReportItem[]> {
    if (!isSupabaseConfigured || !collegeId) {
      return [];
    }

    const { data, error } = await supabase
      .from("reports")
      .select("*")
      .eq("college_id", collegeId)
      .order("generated_at", { ascending: false });

    if (error) {
      console.error("❌ Failed to fetch reports:", error.message);
      throw new Error(error.message);
    }

    return ((data || []) as DbReport[]).map((row) => mapDbReportToItem(row, institutionName));
  },

  /**
   * Create and persist a new report record for the user's college.
   */
  async createReport(
    collegeId: string,
    userId: string,
    reportType: "Weekly" | "Monthly" | "Carbon" | "Audit",
    institutionName: string
  ): Promise<ReportItem> {
    if (!isSupabaseConfigured || !collegeId) {
      throw new Error("Missing college context or Supabase configuration.");
    }

    const titleMap: Record<"Weekly" | "Monthly" | "Carbon" | "Audit", string> = {
      Weekly: `${institutionName} — Weekly Energy Consumption Report`,
      Monthly: `${institutionName} — Monthly Sustainability & Efficiency Summary`,
      Carbon: `${institutionName} — Campus Carbon Offset & Emissions Report`,
      Audit: `${institutionName} — Classroom Energy Audit & Anomaly Log`,
    };

    const nowIso = new Date().toISOString();
    const { data, error } = await supabase
      .from("reports")
      .insert({
        college_id: collegeId,
        created_by: userId,
        title: titleMap[reportType],
        report_type: reportType,
        generated_at: nowIso,
        created_at: nowIso,
      })
      .select("*")
      .single();

    if (error || !data) {
      throw new Error(error?.message || "Failed to generate report record.");
    }

    return mapDbReportToItem(data as DbReport, institutionName);
  },

  async deleteReport(reportId: string, collegeId: string): Promise<void> {
    if (!isSupabaseConfigured || !reportId || !collegeId) return;
    const { error } = await supabase
      .from("reports")
      .delete()
      .eq("id", reportId)
      .eq("college_id", collegeId);

    if (error) {
      throw new Error(error.message || "Failed to delete report.");
    }
  },
};
