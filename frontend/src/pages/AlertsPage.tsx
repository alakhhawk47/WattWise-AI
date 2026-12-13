import { useState, useMemo } from "react";
import { AlertTriangle, Bell, CheckCheck, CheckCircle2, Search, ShieldAlert, X } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useApp } from "@/context/AppContext";
import { useToast } from "@/components/ui/Toast";
import { AlertNotificationCard } from "@/components/alerts/AlertNotificationCard";
import { getDisplayBuildingName } from "@/utils/demoBuildingNames";
import type { Alert } from "@/types";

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
            className="px-4 py-2 min-h-[40px] inline-flex items-center gap-2 rounded-xl border border-border bg-surface-card font-label text-label-md text-on-surface hover:bg-pale-sky transition-colors w-fit shadow-xs cursor-pointer"
          >
            <CheckCheck className="h-4 w-4 text-primary" />
            Mark All Reviewed
          </button>
        )}
      </div>

      {/* Summary Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-surface-card border border-border rounded-2xl p-5 shadow-sm flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <p className="font-label text-label-md text-on-surface-muted">Total Alerts</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-pale-sky text-primary">
              <Bell className="h-4 w-4" />
            </span>
          </div>
          <p className="font-display text-2xl font-bold text-on-surface tabular-nums">
            {counts.total}
          </p>
        </div>
        <div className="bg-surface-card border border-border rounded-2xl p-5 shadow-sm flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <p className="font-label text-label-md text-on-surface-muted">Critical Alerts</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-danger-container text-danger">
              <ShieldAlert className="h-4 w-4" />
            </span>
          </div>
          <p className="font-display text-2xl font-bold text-danger tabular-nums">
            {counts.critical}
          </p>
        </div>
        <div className="bg-surface-card border border-border rounded-2xl p-5 shadow-sm flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <p className="font-label text-label-md text-on-surface-muted">Warnings</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-orange-container text-brand-orange">
              <AlertTriangle className="h-4 w-4" />
            </span>
          </div>
          <p className="font-display text-2xl font-bold text-brand-orange tabular-nums">
            {counts.warning}
          </p>
        </div>
        <div className="bg-surface-card border border-border rounded-2xl p-5 shadow-sm flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <p className="font-label text-label-md text-on-surface-muted">Reviewed</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-efficient-container text-efficient">
              <CheckCircle2 className="h-4 w-4" />
            </span>
          </div>
          <p className="font-display text-2xl font-bold text-primary tabular-nums">
            {counts.reviewed}
          </p>
        </div>
      </section>

      {/* Filters */}
      <section className="bg-surface-card border border-border rounded-2xl p-4 flex flex-wrap items-center gap-3 shadow-xs">
        <div className="relative flex-1 min-w-[200px]">
          <Search
            className="h-4 w-4 text-on-surface-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search alerts..."
            className="w-full pl-10 pr-4 py-2 min-h-[40px] rounded-full bg-surface border border-border text-body-md text-on-surface focus:outline-none focus:border-primary"
          />
        </div>

        <select
          aria-label="Severity filter"
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value as "all" | "critical" | "warning" | "info")}
          className="px-3.5 py-2 min-h-[40px] rounded-xl bg-surface border border-border font-label text-label-md text-on-surface focus:outline-none focus:border-primary"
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
          className="px-3.5 py-2 min-h-[40px] rounded-xl bg-surface border border-border font-label text-label-md text-on-surface focus:outline-none focus:border-primary"
        >
          <option value="all">All Statuses</option>
          <option value="active">Active Only</option>
          <option value="reviewed">Reviewed Only</option>
        </select>
      </section>

      {/* Alert Notification Cards Grid (Reference Image 1 Style) */}
      {filtered.length === 0 ? (
        <section className="bg-surface-card border border-dashed border-border rounded-2xl p-12 text-center space-y-2 shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-pale-sky text-primary">
            <Bell className="h-5 w-5" />
          </div>
          <p className="font-display text-headline-sm text-on-surface pt-1">No alerts recorded</p>
          <p className="font-body text-body-md text-on-surface-muted">
            {dataMode === "campus"
              ? "No unusual energy spikes detected in My Campus yet."
              : "No alerts match your current filter."}
          </p>
        </section>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((alert) => (
            <AlertNotificationCard
              key={alert.id}
              alert={alert}
              onViewDetails={(al) => setSelectedAlert(al)}
              onMarkReviewed={(id) => {
                markAlertRead(id);
                showToast({
                  title: "Alert Reviewed",
                  message: "Alert marked as reviewed.",
                  type: "success",
                });
              }}
            />
          ))}
        </section>
      )}

      {/* Alert Detail Modal (preserves exact statistical calculation breakdown) */}
      {selectedAlert && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-md modal-backdrop"
          onClick={(e) => e.target === e.currentTarget && setSelectedAlert(null)}
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-surface-card border border-border rounded-2xl w-full max-w-lg p-6 shadow-2xl animate-scale-in space-y-md">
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
