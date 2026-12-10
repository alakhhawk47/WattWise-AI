import { useState, useMemo } from "react";
import { CheckCheck, X } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useApp } from "@/context/AppContext";
import { useToast } from "@/components/ui/Toast";
import { getDisplayBuildingName, formatLocalDateAndTime } from "@/utils/demoBuildingNames";
import type { Alert } from "@/types";
import { cn } from "@/lib/utils";

export function AlertsPage() {
  const { college } = useAuth();
  const { dataMode, alerts, activeAnalysis, markAlertRead, markAllAlertsRead } = useApp();
  const { showToast } = useToast();

  const [search, setSearch] = useState("");
  const [severityFilter, setSeverityFilter] = useState<"all" | "critical" | "warning" | "info">("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "reviewed">("all");
  const [selectedAlert, setSelectedAlert] = useState<Alert | null>(null);

  const counts = useMemo(() => {
    const critical = alerts.filter((a) => a.severity === "critical" && !a.isRead).length;
    const warning = alerts.filter((a) => a.severity === "warning" && !a.isRead).length;
    const reviewed = alerts.filter((a) => a.isRead).length;
    return { total: alerts.length, critical, warning, reviewed };
  }, [alerts]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return alerts.filter((a) => {
      const okSeverity = severityFilter === "all" || a.severity === severityFilter;
      const okStatus =
        statusFilter === "all" || (statusFilter === "reviewed" ? Boolean(a.isRead) : !a.isRead);
      const okSearch =
        !q ||
        a.message.toLowerCase().includes(q) ||
        a.roomName.toLowerCase().includes(q) ||
        (a.explanation || "").toLowerCase().includes(q);
      return okSeverity && okStatus && okSearch;
    });
  }, [alerts, search, severityFilter, statusFilter]);

  const handleMarkAll = () => {
    markAllAlertsRead();
    showToast({
      title: "Alerts Marked Reviewed",
      message: "All visible statistical anomalies and alerts were marked reviewed.",
      type: "success",
    });
  };

  return (
    <div className="flex flex-col gap-lg animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-md">
        <div>
          <h1 className="font-display text-headline-md md:text-headline-lg-mobile text-on-surface">
            Energy Alerts
          </h1>
          <p className="font-body text-body-md text-on-surface-muted mt-xs">
            Unusual energy spikes detected in{" "}
            {dataMode === "reference"
              ? `Explore Demo (${getDisplayBuildingName(activeAnalysis?.buildingName) || "Sample Building"})`
              : college?.institution_name || "My Campus"}
            .
          </p>
        </div>

        {alerts.some((a) => !a.isRead) && (
          <button
            type="button"
            onClick={handleMarkAll}
            className="px-md py-xs min-h-[38px] inline-flex items-center gap-xs rounded-[10px] border border-border bg-surface-card font-label text-label-md text-on-surface hover:bg-pale-sky transition-colors w-fit"
          >
            <CheckCheck className="h-4 w-4 text-primary" />
            Mark All Reviewed
          </button>
        )}
      </div>

      {/* Summary Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-md">
        <div className="bg-surface-card border border-border rounded-lg p-md shadow-sm">
          <p className="font-label text-label-md text-on-surface-muted">Total Alerts</p>
          <p className="font-display text-headline-md text-on-surface tabular-nums mt-xs">
            {counts.total}
          </p>
        </div>
        <div className="bg-surface-card border border-border rounded-lg p-md shadow-sm">
          <p className="font-label text-label-md text-on-surface-muted">Critical Alerts</p>
          <p className="font-display text-headline-md text-on-danger-container tabular-nums mt-xs">
            {counts.critical}
          </p>
        </div>
        <div className="bg-surface-card border border-border rounded-lg p-md shadow-sm">
          <p className="font-label text-label-md text-on-surface-muted">Warnings</p>
          <p className="font-display text-headline-md text-on-warning-container tabular-nums mt-xs">
            {counts.warning}
          </p>
        </div>
        <div className="bg-surface-card border border-border rounded-lg p-md shadow-sm">
          <p className="font-label text-label-md text-on-surface-muted">Reviewed</p>
          <p className="font-display text-headline-md text-primary tabular-nums mt-xs">
            {counts.reviewed}
          </p>
        </div>
      </section>

      {/* Filters */}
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
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search alerts..."
            className="w-full pl-9 pr-md py-xs min-h-[40px] rounded-[10px] bg-surface border border-border text-body-md text-on-surface"
          />
        </div>

        <select
          aria-label="Severity filter"
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value as "all" | "critical" | "warning" | "info")}
          className="px-md py-xs min-h-[40px] rounded-[10px] bg-surface border border-border font-label text-label-md text-on-surface"
        >
          <option value="all">All Severities</option>
          <option value="critical">Critical</option>
          <option value="warning">Warning</option>
          <option value="info">Info</option>
        </select>

        <select
          aria-label="Status filter"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as "all" | "active" | "reviewed")}
          className="px-md py-xs min-h-[40px] rounded-[10px] bg-surface border border-border font-label text-label-md text-on-surface"
        >
          <option value="all">All Statuses</option>
          <option value="active">Active Only</option>
          <option value="reviewed">Reviewed Only</option>
        </select>
      </section>

      {/* Table */}
      <section className="bg-surface-card border border-border rounded-lg shadow-sm overflow-x-auto">
        {filtered.length === 0 ? (
          <div className="p-2xl text-center space-y-xs">
            <p className="font-display text-headline-sm text-on-surface">No alerts recorded</p>
            <p className="font-body text-body-md text-on-surface-muted">
              {dataMode === "campus"
                ? "No unusual energy spikes detected in My Campus yet."
                : "No alerts match your current filter."}
            </p>
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border bg-surface text-on-surface">
                <th className="px-md py-sm font-label text-label-md">Building / Space</th>
                <th className="px-md py-sm font-label text-label-md">Date &amp; Time</th>
                <th className="px-md py-sm font-label text-label-md">Measured Energy</th>
                <th className="px-md py-sm font-label text-label-md">Summary</th>
                <th className="px-md py-sm font-label text-label-md">Severity</th>
                <th className="px-md py-sm font-label text-label-md">Status</th>
                <th className="px-md py-sm font-label text-label-md">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.map((alert) => {
                const sevBadge = alert.isRead
                  ? { label: "Reviewed", cls: "bg-mist-blue text-on-mist-blue" }
                  : alert.severity === "critical"
                    ? { label: "Critical", cls: "bg-danger-container text-on-danger-container" }
                    : { label: "Warning", cls: "bg-warning-container text-on-warning-container" };

                const fallbackTime = formatLocalDateAndTime(alert.timestamp);
                const dateDisplay = alert.dateLabel || fallbackTime.date;
                const timeDisplay = alert.timeLabel || fallbackTime.time;

                return (
                  <tr key={alert.id} className="hover:bg-pale-sky/40 transition-colors">
                    <td className="px-md py-md font-title text-title-md text-on-surface whitespace-nowrap">
                      {alert.roomName}
                    </td>
                    <td className="px-md py-md font-body text-body-sm text-on-surface-muted whitespace-nowrap tabular-nums">
                      {dateDisplay} · {timeDisplay}
                    </td>
                    <td className="px-md py-md font-title text-title-md text-on-surface whitespace-nowrap tabular-nums">
                      {alert.measuredLabel || "—"}
                    </td>
                    <td className="px-md py-md max-w-md">
                      <p className="font-body text-body-md text-on-surface">
                        {alert.shortReason || alert.message}
                      </p>
                    </td>
                    <td className="px-md py-md whitespace-nowrap">
                      <span className={cn("px-sm py-xs rounded-full font-label text-label-sm", sevBadge.cls)}>
                        {sevBadge.label}
                      </span>
                    </td>
                    <td className="px-md py-md whitespace-nowrap">
                      <span
                        className={cn(
                          "font-label text-label-md",
                          alert.isRead ? "text-primary" : "text-on-danger-container"
                        )}
                      >
                        {alert.isRead ? "Reviewed" : "Active"}
                      </span>
                    </td>
                    <td className="px-md py-md whitespace-nowrap space-x-sm">
                      {alert.explanation && (
                        <button
                          type="button"
                          onClick={() => setSelectedAlert(alert)}
                          className="font-label text-label-md text-on-surface-muted hover:text-primary hover:underline"
                        >
                          Details
                        </button>
                      )}
                      {!alert.isRead && (
                        <button
                          type="button"
                          onClick={() => {
                            markAlertRead(alert.id);
                            showToast({
                              title: "Alert Reviewed",
                              message: "Alert marked as reviewed.",
                              type: "success",
                            });
                          }}
                          className="font-label text-label-md text-primary hover:underline"
                        >
                          Mark Reviewed
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>

      {/* Alert Detail Modal (preserves exact statistical calculation breakdown) */}
      {selectedAlert && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-md modal-backdrop"
          onClick={(e) => e.target === e.currentTarget && setSelectedAlert(null)}
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-surface-card border border-border rounded-lg w-full max-w-lg p-lg shadow-2xl animate-scale-in space-y-md">
            <div className="flex items-center justify-between border-b border-border pb-sm">
              <h2 className="font-display text-headline-sm text-on-surface">
                Alert Details — {selectedAlert.roomName}
              </h2>
              <button
                type="button"
                onClick={() => setSelectedAlert(null)}
                aria-label="Close modal"
                className="p-1.5 rounded-sm text-on-surface-muted hover:bg-pale-sky"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-sm text-body-sm text-on-surface-muted">
              {selectedAlert.dateLabel && (
                <p>
                  <strong className="text-on-surface">Date &amp; Time:</strong>{" "}
                  {selectedAlert.dateLabel} · {selectedAlert.timeLabel}
                </p>
              )}
              {selectedAlert.measuredLabel && (
                <p>
                  <strong className="text-on-surface">Measured Energy:</strong>{" "}
                  {selectedAlert.measuredLabel}
                </p>
              )}
              {selectedAlert.shortReason && (
                <p>
                  <strong className="text-on-surface">Summary:</strong> {selectedAlert.shortReason}
                </p>
              )}
              <div className="rounded-md bg-surface border border-border p-sm">
                <p className="font-label text-label-sm text-on-surface mb-1">
                  Detailed Statistical Calculation
                </p>
                <p className="text-body-sm text-on-surface-muted leading-relaxed">
                  {selectedAlert.explanation || selectedAlert.message}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
