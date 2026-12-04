import { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { CheckCheck } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useApp } from "@/context/AppContext";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/utils";

function formatRelativeTime(date: Date): string {
  const mins = Math.max(0, Math.floor((Date.now() - date.getTime()) / 60000));
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} mins ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} hours ago`;
  return `${Math.floor(hrs / 24)} days ago`;
}

export function AlertsPage() {
  const { college } = useAuth();
  const { classrooms, alerts, markAlertRead, markAllAlertsRead } = useApp();
  const { showToast } = useToast();

  const [search, setSearch] = useState("");
  const [severityFilter, setSeverityFilter] = useState<"all" | "critical" | "warning" | "info">("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "reviewed">("all");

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
        a.roomName.toLowerCase().includes(q);
      return okSeverity && okStatus && okSearch;
    });
  }, [alerts, search, severityFilter, statusFilter]);

  const handleMarkAll = () => {
    markAllAlertsRead();
    showToast({
      title: "Alerts Marked Reviewed",
      message: "All active campus alerts were marked as reviewed.",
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
            Monitor simulated anomalies and high-consumption alerts across{" "}
            {college?.institution_name || "your campus"}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-sm">
          <span className="inline-flex items-center gap-xs px-sm py-xs rounded-full bg-info-container text-on-info-container font-label text-label-sm">
            <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
              notifications_active
            </span>
            Simulated Alert Engine
          </span>

          {alerts.some((a) => !a.isRead) && (
            <button
              type="button"
              onClick={handleMarkAll}
              className="px-md py-xs min-h-[38px] inline-flex items-center gap-xs rounded-[10px] border border-border bg-surface-card font-label text-label-md text-on-surface hover:bg-pale-sky transition-colors"
            >
              <CheckCheck className="h-4 w-4 text-primary" />
              Mark All Reviewed
            </button>
          )}
        </div>
      </div>

      {/* 4 Alert Summary Cards */}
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
            {counts.critical < 10 ? `0${counts.critical}` : counts.critical}
          </p>
        </div>
        <div className="bg-surface-card border border-border rounded-lg p-md shadow-sm">
          <p className="font-label text-label-md text-on-surface-muted">Warning / Idle</p>
          <p className="font-display text-headline-md text-on-warning-container tabular-nums mt-xs">
            {counts.warning < 10 ? `0${counts.warning}` : counts.warning}
          </p>
        </div>
        <div className="bg-surface-card border border-border rounded-lg p-md shadow-sm">
          <p className="font-label text-label-md text-on-surface-muted">Reviewed Alerts</p>
          <p className="font-display text-headline-md text-primary tabular-nums mt-xs">
            {counts.reviewed < 10 ? `0${counts.reviewed}` : counts.reviewed}
          </p>
        </div>
      </section>

      {/* Search & Filters */}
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
            placeholder="Search alerts by classroom or message..."
            className="w-full pl-9 pr-md py-xs min-h-[40px] rounded-[10px] bg-surface border border-border text-body-md text-on-surface placeholder:text-on-surface-muted focus:border-primary focus:outline-none"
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

      {/* Alerts Table */}
      <section className="bg-surface-card border border-border rounded-lg shadow-sm overflow-x-auto">
        {filtered.length === 0 ? (
          <div className="p-2xl text-center space-y-xs">
            <p className="font-display text-headline-sm text-on-surface">No alerts found</p>
            <p className="font-body text-body-md text-on-surface-muted">
              {alerts.length === 0
                ? "Your configured classrooms currently show no energy wastage alerts."
                : "Try adjusting your search or severity filter."}
            </p>
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border bg-surface text-on-surface">
                <th className="px-md py-sm font-label text-label-md">Alert</th>
                <th className="px-md py-sm font-label text-label-md">Classroom</th>
                <th className="px-md py-sm font-label text-label-md">Building</th>
                <th className="px-md py-sm font-label text-label-md">Severity</th>
                <th className="px-md py-sm font-label text-label-md">Time</th>
                <th className="px-md py-sm font-label text-label-md">Status</th>
                <th className="px-md py-sm font-label text-label-md">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.map((alert) => {
                const room = classrooms.find((c) => c.id === alert.roomId);
                const sevBadge = alert.isRead
                  ? { label: "Resolved", cls: "bg-mist-blue text-on-mist-blue" }
                  : alert.severity === "critical"
                    ? { label: "Critical", cls: "bg-danger-container text-on-danger-container" }
                    : alert.severity === "warning"
                      ? { label: "Warning", cls: "bg-warning-container text-on-warning-container" }
                      : { label: "Info", cls: "bg-info-container text-on-info-container" };

                return (
                  <tr key={alert.id} className="hover:bg-pale-sky/40 transition-colors">
                    <td className="px-md py-md font-title text-title-md text-on-surface max-w-md">
                      {alert.message}
                    </td>
                    <td className="px-md py-md font-body text-body-md text-on-surface whitespace-nowrap">
                      {alert.roomName}
                    </td>
                    <td className="px-md py-md font-body text-body-md text-on-surface-muted whitespace-nowrap">
                      {room?.building || "Campus"}
                    </td>
                    <td className="px-md py-md whitespace-nowrap">
                      <span
                        className={cn(
                          "px-sm py-xs rounded-full font-label text-label-sm",
                          sevBadge.cls
                        )}
                      >
                        {sevBadge.label}
                      </span>
                    </td>
                    <td className="px-md py-md font-body text-body-sm text-on-surface-muted tabular-nums whitespace-nowrap">
                      {formatRelativeTime(alert.timestamp)}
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
                    <td className="px-md py-md whitespace-nowrap">
                      <div className="flex items-center gap-sm">
                        {!alert.isRead && (
                          <button
                            type="button"
                            onClick={() => {
                              markAlertRead(alert.id);
                              showToast({
                                title: "Alert Reviewed",
                                message: `${alert.roomName} alert marked as reviewed.`,
                                type: "success",
                              });
                            }}
                            className="font-label text-label-md text-primary hover:underline"
                          >
                            Mark Reviewed
                          </button>
                        )}
                        {alert.roomId && (
                          <Link
                            to={`/classrooms/${alert.roomId}`}
                            className="font-label text-label-md text-on-surface-muted hover:text-on-surface"
                          >
                            Details
                          </Link>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
