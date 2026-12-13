import { Zap } from "lucide-react";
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
  sizeClass = "w-9 h-9",
  textClass = "text-[18px]",
  showSubtext = false,
  inverted = false,
}: WattWiseLogoProps) {
  return (
    <div className={cn("inline-flex items-center gap-2.5", className)}>
      <div
        className={cn(
          "rounded-xl flex items-center justify-center shrink-0 transition-colors shadow-sm",
          inverted
            ? "bg-white text-[#172B4D]"
            : "bg-[#172B4D] text-white dark:bg-primary dark:text-white",
          sizeClass
        )}
      >
        <Zap className="w-4 h-4 fill-current" aria-hidden="true" />
      </div>
      <div className="min-w-0">
        <span
          className={cn(
            "font-display font-bold tracking-tight block leading-tight",
            inverted ? "text-white" : "text-on-surface",
            textClass
          )}
        >
          WattWise AI
        </span>
        {showSubtext && (
          <span
            className={cn(
              "font-label text-[10px] uppercase tracking-widest block",
              inverted ? "text-white/75" : "text-on-surface-muted"
            )}
          >
            Campus Energy
          </span>
        )}
      </div>
    </div>
  );
}
