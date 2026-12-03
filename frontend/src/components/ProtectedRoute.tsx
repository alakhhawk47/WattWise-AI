import { Navigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { Loader2, Zap } from "lucide-react";

interface ProtectedRouteProps {
  children: React.ReactNode;
  requireOnboarding?: boolean;
}

export function ProtectedRoute({
  children,
  requireOnboarding = true,
}: ProtectedRouteProps) {
  const { user, college, onboardingCompleted, loading } = useAuth();

  // Wait until session, profile, and college information have finished loading
  if (loading) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10">
            <Zap className="h-6 w-6 text-primary" />
          </div>
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
          <p className="text-sm font-medium text-muted-foreground">
            Loading your campus workspace...
          </p>
        </div>
      </div>
    );
  }

  // Not authenticated -> redirect to landing page
  if (!user) {
    return <Navigate to="/" replace />;
  }

  // Authenticated but college onboarding is incomplete -> redirect to onboarding wizard
  if (requireOnboarding && (!college || !onboardingCompleted)) {
    return <Navigate to="/onboarding" replace />;
  }

  // Already onboarded -> prevent revisiting onboarding wizard unnecessarily
  if (!requireOnboarding && college && onboardingCompleted) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
}
