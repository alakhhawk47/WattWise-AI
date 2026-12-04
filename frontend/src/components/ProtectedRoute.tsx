import { Navigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { WattWiseLogo } from "@/components/ui/WattWiseLogo";

interface ProtectedRouteProps {
  children: React.ReactNode;
  requireOnboarding?: boolean;
}

export function ProtectedRoute({
  children,
  requireOnboarding = true,
}: ProtectedRouteProps) {
  const { user, college, onboardingCompleted, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-surface px-md">
        <div className="flex flex-col items-center gap-md rounded-lg border border-border bg-surface-card p-xl shadow-sm text-center">
          <WattWiseLogo sizeClass="w-10 h-10" textClass="text-2xl" />
          <Loader2 className="h-5 w-5 animate-spin text-primary" />
          <p className="font-body text-body-md text-on-surface-muted">
            Loading your campus workspace...
          </p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/" replace />;
  }

  if (requireOnboarding && (!college || !onboardingCompleted)) {
    return <Navigate to="/onboarding" replace />;
  }

  if (!requireOnboarding && college && onboardingCompleted) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
}
