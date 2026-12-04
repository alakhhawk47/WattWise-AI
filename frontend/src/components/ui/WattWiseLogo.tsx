import { cn } from "@/lib/utils";

interface WattWiseLogoProps {
  className?: string;
  sizeClass?: string;
  textClass?: string;
  showSubtext?: boolean;
  inverted?: boolean;
}

export function WattWiseLogo({
  className,
  sizeClass = "w-8 h-8",
  textClass = "text-[18px]",
  showSubtext = false,
  inverted = false,
}: WattWiseLogoProps) {
  return (
    <div className={cn("inline-flex items-center gap-2.5", className)}>
      <div
        className={cn(
          "rounded-sm flex items-center justify-center shrink-0 transition-colors",
          inverted
            ? "bg-surface-card text-primary"
            : "bg-primary text-on-primary",
          sizeClass
        )}
      >
        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.9">
          <rect x="3" y="3" width="18" height="18" rx="4" />
          <path d="M12 7v10M8 13c0-3 4-6 4-6s4 3 4 6a4 4 0 0 1-8 0z" />
        </svg>
      </div>
      <div className="min-w-0">
        <span
          className={cn(
            "font-display font-semibold tracking-tight block leading-tight",
            inverted ? "text-on-primary" : "text-primary",
            textClass
          )}
        >
          WattWise AI
        </span>
        {showSubtext && (
          <span
            className={cn(
              "font-label text-[10px] uppercase tracking-widest block",
              inverted ? "text-mist-blue/80" : "text-on-surface-muted"
            )}
          >
            Campus Energy Intelligence
          </span>
        )}
      </div>
    </div>
  );
}
