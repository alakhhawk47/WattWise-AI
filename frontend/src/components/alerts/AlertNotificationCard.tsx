import React from "react";
import { AlertTriangle, CheckCircle2, Clock, Eye, MapPin, Zap } from "lucide-react";
import type { Alert } from "@/types";
import { cn } from "@/lib/utils";

interface AlertNotificationCardProps {
  alert: Alert;
  onViewDetails?: (alert: Alert) => void;
  onMarkReviewed?: (alertId: string) => void;
  compact?: boolean;
  className?: string;
}

export const AlertNotificationCard: React.FC<AlertNotificationCardProps> = ({
  alert,
  onViewDetails,
  onMarkReviewed,
  compact = false,
  className,
}) => {
  const isCritical = alert.severity === "critical";
  const isWarning = alert.severity === "warning";

  const timeDisplay =
    alert.dateLabel && alert.timeLabel
      ? `${alert.dateLabel} · ${alert.timeLabel}`
      : alert.timeLabel ||
        alert.timestamp.toLocaleString([], {
          month: "short",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        });

  const severityLabel = isCritical ? "Critical" : isWarning ? "Alert" : "Info";

  return (
    <div
      className={cn(
        "group relative rounded-2xl border bg-surface-card transition-all duration-state-change",
        alert.isRead
          ? "border-border/80 opacity-90"
          : isCritical
          ? "border-danger/30 shadow-sm hover:border-danger/50 hover:shadow-md"
          : isWarning
          ? "border-warning/30 shadow-sm hover:border-warning/50 hover:shadow-md"
          : "border-border shadow-sm hover:border-primary/40 hover:shadow-md",
        compact ? "p-4" : "p-5",
        className
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div
            className={cn(
              "mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border",
              isCritical
                ? "bg-danger-container border-danger/20 text-danger"
                : isWarning
                ? "bg-orange-container border-warning/25 text-warning"
                : "bg-info-container border-info/25 text-info"
            )}
          >
            <AlertTriangle className="h-4.5 w-4.5" strokeWidth={2.1} />
          </div>

          <div className="min-w-0 space-y-1">
            <h4 className="font-title text-[15px] font-semibold leading-snug text-on-surface break-words">
              {alert.shortReason || "Unusual Energy Usage Detected"}
            </h4>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] font-medium text-on-surface-muted">
              {alert.measuredLabel ? (
                <span className="inline-flex items-center gap-1 font-mono text-on-surface font-semibold">
                  <Zap className="h-3.5 w-3.5 text-brand-orange shrink-0" />
                  {alert.measuredLabel}
                </span>
              ) : (
                <span className="text-[12.5px] text-on-surface-muted line-clamp-1">
                  {alert.message}
                </span>
              )}
            </div>
          </div>
        </div>

        <span
          className={cn(
            "inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 font-label text-[11px] font-semibold",
            alert.isRead
              ? "bg-pale-sky text-on-surface-muted border border-border"
              : isCritical
              ? "bg-danger-container text-on-danger-container border border-danger/20"
              : isWarning
              ? "bg-orange-container text-on-orange-container border border-warning/25"
              : "bg-info-container text-on-info-container border border-info/25"
          )}
        >
          {alert.isRead ? "Reviewed" : severityLabel}
        </span>
      </div>

      {!compact && alert.message && (
        <p className="mt-2.5 pl-[52px] font-body text-[13px] leading-relaxed text-on-surface-muted line-clamp-2">
          {alert.message}
        </p>
      )}

      <div
        className={cn(
          "mt-3.5 flex flex-wrap items-center justify-between gap-2.5 border-t border-border/60 pt-3",
          compact ? "pl-0 sm:pl-[52px]" : "pl-0 sm:pl-[52px]"
        )}
      >
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-on-surface-muted min-w-0">
          <span className="inline-flex items-center gap-1 font-medium text-on-surface truncate max-w-[180px]">
            <MapPin className="h-3.5 w-3.5 text-on-surface-muted shrink-0" />
            <span className="truncate">{alert.roomName}</span>
          </span>
          <span className="inline-flex items-center gap-1 text-on-surface-muted">
            <Clock className="h-3.5 w-3.5 shrink-0" />
            <span>{timeDisplay}</span>
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0 ml-auto">
          {!alert.isRead && onMarkReviewed && (
            <button
              type="button"
              onClick={() => onMarkReviewed(alert.id)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1.5 font-label text-[12px] font-medium text-on-surface hover:bg-pale-sky hover:text-primary transition-colors cursor-pointer"
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-efficient" />
              Mark Reviewed
            </button>
          )}
          {onViewDetails && (
            <button
              type="button"
              onClick={() => onViewDetails(alert)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 font-label text-[12px] font-semibold text-on-primary shadow-xs hover:bg-primary/90 transition-colors cursor-pointer"
            >
              <Eye className="h-3.5 w-3.5" />
              View Details
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
