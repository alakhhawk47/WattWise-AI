import { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, X } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useApp } from "@/context/AppContext";
import { useToast } from "@/components/ui/Toast";
import type { Recommendation } from "@/types";
import { cn } from "@/lib/utils";

type FilterBucket = "all" | "high" | "medium" | "low" | "resolved";

export function RecommendationsPage() {
  const { college } = useAuth();
  const { classrooms, recommendations } = useApp();
  const { showToast } = useToast();

  const [filter, setFilter] = useState<FilterBucket>("all");
  const [reviewedIds, setReviewedIds] = useState<Record<string, boolean>>({});
  const [selectedRec, setSelectedRec] = useState<Recommendation | null>(null);

  const isRecHigh = (r: Recommendation) => r.priority === "Critical" || r.priority === "High";
  const isRecResolved = (r: Recommendation) => Boolean(reviewedIds[r.id]) || r.type === "positive";

  const counts = useMemo(() => {
    const high = recommendations.filter((r) => !isRecResolved(r) && isRecHigh(r)).length;
    const medium = recommendations.filter((r) => !isRecResolved(r) && r.priority === "Medium").length;
    const low = recommendations.filter((r) => !isRecResolved(r) && r.priority === "Low").length;
    const resolved = recommendations.filter((r) => isRecResolved(r)).length;
    return { all: recommendations.length, high, medium, low, resolved };
  }, [recommendations, reviewedIds]);

  const filtered = useMemo(() => {
    return recommendations.filter((r) => {
      const resolved = isRecResolved(r);
      if (filter === "resolved") return resolved;
      if (filter === "high") return !resolved && isRecHigh(r);
      if (filter === "medium") return !resolved && r.priority === "Medium";
      if (filter === "low") return !resolved && r.priority === "Low";
      return true;
    });
  }, [recommendations, filter, reviewedIds]);

  const handleMarkReviewed = (rec: Recommendation) => {
    setReviewedIds((prev) => ({ ...prev, [rec.id]: true }));
    showToast({
      title: "Recommendation Reviewed",
      message: `Marked "${rec.problem}" as reviewed.`,
      type: "success",
    });
  };

  return (
    <div className="flex flex-col gap-lg animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-md">
        <div>
          <h1 className="font-display text-headline-md md:text-headline-lg-mobile text-on-surface">
            AI Recommendations
          </h1>
          <p className="font-body text-body-md text-on-surface-muted mt-xs">
            Rule-based efficiency opportunities tailored to {college?.institution_name || "your campus"}.
          </p>
        </div>

        <span className="inline-flex items-center gap-xs px-sm py-xs rounded-full bg-info-container text-on-info-container font-label text-label-sm w-fit">
          <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
            auto_awesome
          </span>
          Rule-Based Insights · Simulated Telemetry
        </span>
      </div>

      {/* Priority Filter Tabs */}
      <div className="flex flex-wrap items-center gap-sm">
        {(
          [
            { id: "all", label: `All (${counts.all})` },
            { id: "high", label: `High Priority (${counts.high})` },
            { id: "medium", label: `Medium Priority (${counts.medium})` },
            { id: "low", label: `Low Priority (${counts.low})` },
            { id: "resolved", label: `Reviewed (${counts.resolved})` },
          ] as Array<{ id: FilterBucket; label: string }>
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={cn(
              "px-md py-xs rounded-full font-label text-label-md transition-colors",
              filter === tab.id
                ? "bg-primary text-on-primary"
                : "bg-surface-card border border-border text-on-surface-muted hover:bg-pale-sky"
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content */}
      {classrooms.length === 0 ? (
        <section className="rounded-lg border border-dashed border-border bg-surface-card p-2xl text-center space-y-sm">
          <p className="font-display text-headline-md text-on-surface">
            Add classrooms to unlock insights
          </p>
          <p className="font-body text-body-md text-on-surface-muted max-w-md mx-auto">
            Once classrooms are configured, WattWise AI continuously evaluates occupancy-to-power
            ratios and surfaces energy-saving actions here.
          </p>
          <Link
            to="/classrooms"
            className="inline-flex items-center justify-center px-lg py-sm rounded-[10px] bg-primary text-on-primary font-label text-label-md hover:bg-slate-blue mt-sm"
          >
            Configure Classrooms →
          </Link>
        </section>
      ) : filtered.length === 0 ? (
        <section className="rounded-lg border border-border bg-surface-card p-xl text-center space-y-xs">
          <p className="font-title text-title-lg text-on-surface">
            No recommendations in this filter
          </p>
          <p className="font-body text-body-md text-on-surface-muted">
            Switch tabs above or inspect your classrooms to generate new insights.
          </p>
        </section>
      ) : (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-lg">
          {filtered.map((rec) => {
            const room = classrooms.find((c) => c.id === rec.roomId);
            const reviewed = isRecResolved(rec);
            const categoryLabel =
              rec.type === "alert"
                ? "Cooling / Load Optimization"
                : rec.type === "positive"
                  ? "Operational Milestone"
                  : "Efficiency Opportunity";
            const priorityBadge = reviewed
              ? { label: "Reviewed", cls: "bg-mist-blue text-on-mist-blue" }
              : rec.priority === "Critical" || rec.priority === "High"
                ? { label: `${rec.priority} Priority`, cls: "bg-danger-container text-on-danger-container" }
                : rec.priority === "Medium"
                  ? { label: "Medium Priority", cls: "bg-warning-container text-on-warning-container" }
                  : { label: "Low Priority", cls: "bg-efficient-container text-on-efficient-container" };

            return (
              <article
                key={rec.id}
                className="bg-surface-card border border-border rounded-lg p-lg shadow-sm flex flex-col justify-between gap-md"
              >
                <div className="flex flex-col gap-sm">
                  <div className="flex flex-wrap items-center justify-between gap-sm">
                    <span className="px-sm py-xs rounded-full bg-pale-sky border border-border font-label text-label-md text-on-surface">
                      {categoryLabel}
                    </span>
                    <span className={cn("px-sm py-xs rounded-full font-label text-label-sm", priorityBadge.cls)}>
                      {priorityBadge.label}
                    </span>
                  </div>

                  <h2 className="font-display text-headline-sm text-on-surface">{rec.problem}</h2>
                  <p className="font-body text-body-sm text-on-surface-muted">
                    {room ? `${room.name} · ${room.building}` : college?.institution_name || "Campus-wide"} ·{" "}
                    {reviewed ? "Status: Reviewed" : "Status: Pending Review"}
                  </p>

                  <p className="font-body text-body-md text-on-surface-muted">{rec.reason}</p>

                  <div className="rounded-md bg-pale-sky border border-border p-md">
                    <p className="font-label text-label-md text-on-surface">Suggested Action</p>
                    <p className="font-body text-body-sm text-on-surface-muted mt-xs">
                      {rec.suggestedAction}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-md text-body-sm text-efficient font-medium tabular-nums">
                    <span>Est. Savings: {rec.estimatedSaving}</span>
                    <span>{rec.expectedImpact}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-sm pt-sm border-t border-border">
                  {reviewed ? (
                    <span className="font-label text-label-md text-efficient inline-flex items-center gap-xs">
                      <CheckCircle2 className="h-4 w-4" />
                      Marked as Reviewed
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleMarkReviewed(rec)}
                      className="px-md py-sm min-h-[40px] rounded-[10px] bg-primary text-on-primary font-label text-label-md hover:bg-slate-blue transition-colors"
                    >
                      Mark as Reviewed
                    </button>
                  )}

                  {room && (
                    <Link
                      to={`/classrooms/${room.id}`}
                      className="px-md py-sm min-h-[40px] inline-flex items-center rounded-[10px] border border-border bg-surface-card text-on-surface font-label text-label-md hover:bg-pale-sky transition-colors"
                    >
                      View Classroom
                    </Link>
                  )}

                  <button
                    type="button"
                    onClick={() => setSelectedRec(rec)}
                    className="ml-auto font-label text-label-md text-primary hover:underline"
                  >
                    Details
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* Detail Modal */}
      {selectedRec && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-md modal-backdrop"
          onClick={(e) => e.target === e.currentTarget && setSelectedRec(null)}
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-surface-card border border-border rounded-lg w-full max-w-lg p-lg shadow-2xl animate-scale-in space-y-md">
            <div className="flex items-start justify-between gap-sm border-b border-border pb-sm">
              <div>
                <span className="font-label text-label-sm uppercase tracking-wider text-terracotta-deep">
                  Insight Breakdown
                </span>
                <h2 className="font-display text-headline-sm text-on-surface mt-0.5">
                  {selectedRec.problem}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRec(null)}
                aria-label="Close modal"
                className="p-1.5 rounded-sm text-on-surface-muted hover:bg-pale-sky"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-sm text-body-md text-on-surface-muted">
              <p>
                <strong className="text-on-surface">Root Cause:</strong> {selectedRec.reason}
              </p>
              <p>
                <strong className="text-on-surface">Recommended Action:</strong>{" "}
                {selectedRec.suggestedAction}
              </p>
              <p>
                <strong className="text-on-surface">Estimated Savings:</strong>{" "}
                <span className="text-efficient font-medium">{selectedRec.estimatedSaving}</span> ·{" "}
                {selectedRec.expectedImpact}
              </p>
            </div>

            <div className="flex justify-end gap-sm pt-sm border-t border-border">
              <button
                type="button"
                onClick={() => setSelectedRec(null)}
                className="px-md py-xs min-h-[38px] rounded-[10px] border border-border font-label text-label-md text-on-surface hover:bg-pale-sky"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
