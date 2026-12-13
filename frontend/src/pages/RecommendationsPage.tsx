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
  const { dataMode, recommendations } = useApp();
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
      title: "Insight Reviewed",
      message: `Marked "${rec.problem}" as reviewed.`,
      type: "success",
    });
  };

  return (
    <div className="flex flex-col gap-lg animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-md">
        <div>
          <h1 className="font-display text-headline-md md:text-headline-lg-mobile text-on-surface">
            Recommendations
          </h1>
          <p className="font-body text-body-md text-on-surface-muted mt-xs">
            Practical energy-saving recommendations based on measured usage and occupancy patterns (
            {dataMode === "reference" ? "Explore Demo" : college?.institution_name || "My Campus"}).
          </p>
        </div>

        <span className="inline-flex items-center gap-xs px-sm py-xs rounded-full bg-info-container text-on-info-container font-label text-label-sm w-fit">
          Usage &amp; Schedule Analysis
        </span>
      </div>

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

      {filtered.length === 0 ? (
        <section className="rounded-lg border border-dashed border-border bg-surface-card p-2xl text-center space-y-sm">
          <p className="font-display text-headline-md text-on-surface">
            No recommendations yet
          </p>
          <p className="font-body text-body-md text-on-surface-muted max-w-md mx-auto">
            {dataMode === "campus"
              ? "Add meter readings and occupancy logs on your Dashboard to receive targeted energy-saving suggestions."
              : "Switch buildings or view another Explore Demo building to review its recommendations."}
          </p>
          <Link
            to="/dashboard"
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-primary text-on-primary font-label text-label-md font-semibold hover:bg-primary/90 mt-2 transition-colors"
          >
            Back to Dashboard →
          </Link>
        </section>
      ) : (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filtered.map((rec) => {
            const reviewed = isRecResolved(rec);
            const priorityBadge = reviewed
              ? { label: "Reviewed", cls: "bg-info-container text-on-info-container" }
              : rec.priority === "Critical" || rec.priority === "High"
                ? { label: `${rec.priority} Priority`, cls: "bg-danger-container text-on-danger-container" }
                : rec.priority === "Medium"
                  ? { label: "Medium Priority", cls: "bg-orange-container text-on-orange-container" }
                  : { label: "Low Priority", cls: "bg-efficient-container text-on-efficient-container" };

            return (
              <article
                key={rec.id}
                className="bg-surface-card border border-border rounded-2xl p-6 shadow-sm hover:shadow-md transition-all flex flex-col justify-between gap-4"
              >
                <div className="flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="px-3 py-1 rounded-full bg-pale-sky border border-border font-label text-[12px] font-medium text-on-surface">
                      Energy Insight
                    </span>
                    <span className={cn("px-2.5 py-0.5 rounded-full font-label text-[11px] font-semibold", priorityBadge.cls)}>
                      {priorityBadge.label}
                    </span>
                  </div>

                  <h2 className="font-display text-headline-sm text-on-surface">{rec.problem}</h2>
                  <p className="font-body text-body-md text-on-surface-muted">{rec.reason}</p>

                  <div className="rounded-xl bg-key-insight-bg border border-key-insight-border p-4">
                    <p className="font-label text-label-md font-semibold text-on-surface">Suggested Action</p>
                    <p className="font-body text-body-sm text-on-surface-muted mt-1">
                      {rec.suggestedAction}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-body-sm text-efficient font-medium tabular-nums">
                    <span>Delta / Opportunity: {rec.estimatedSaving}</span>
                    <span>{rec.expectedImpact}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 pt-3 border-t border-border">
                  {reviewed ? (
                    <span className="font-label text-label-md text-efficient inline-flex items-center gap-1.5">
                      <CheckCircle2 className="h-4 w-4" />
                      Reviewed
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleMarkReviewed(rec)}
                      className="px-4 py-2 min-h-[40px] rounded-xl bg-primary text-on-primary font-label text-label-md font-semibold hover:bg-primary/90 shadow-xs transition-colors cursor-pointer"
                    >
                      Mark as Reviewed
                    </button>
                  )}

                  {rec.roomId && (
                    <Link
                      to={`/classrooms/${rec.roomId}`}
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

      {selectedRec && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-md modal-backdrop"
          onClick={(e) => e.target === e.currentTarget && setSelectedRec(null)}
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-surface-card border border-border rounded-lg w-full max-w-lg p-lg shadow-2xl animate-scale-in space-y-md">
            <div className="flex items-start justify-between gap-sm border-b border-border pb-sm">
              <h2 className="font-display text-headline-sm text-on-surface">
                {selectedRec.problem}
              </h2>
              <button
                type="button"
                onClick={() => setSelectedRec(null)}
                aria-label="Close modal"
                className="p-1.5 rounded-sm text-on-surface-muted hover:bg-pale-sky"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="font-body text-body-md text-on-surface-muted">{selectedRec.reason}</p>
            {selectedRec.detailReason && (
              <div className="rounded-md bg-surface border border-border p-sm">
                <p className="font-label text-label-sm text-on-surface mb-1">
                  Detailed Statistical Calculation
                </p>
                <p className="font-body text-body-sm text-on-surface-muted">
                  {selectedRec.detailReason}
                </p>
              </div>
            )}
            <p className="font-body text-body-md text-on-surface">{selectedRec.suggestedAction}</p>
          </div>
        </div>
      )}
    </div>
  );
}
