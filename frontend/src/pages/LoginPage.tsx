import { useEffect, useCallback, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth, friendlyAuthError } from "@/hooks/useAuth";
import { useToast } from "@/components/ui/Toast";
import { WattWiseLogo } from "@/components/ui/WattWiseLogo";
import sustainabilityLandscapeImg from "@/assets/stitch/sustainability_landscape.jpg";
import authMountainsImg from "@/assets/stitch/auth_mountains.jpg";

export function LoginPage() {
  const { user, college, onboardingCompleted, loading, signInWithGoogle } = useAuth();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && user) {
      if (college && onboardingCompleted) {
        navigate("/dashboard", { replace: true });
      } else {
        navigate("/onboarding", { replace: true });
      }
    }
  }, [user, college, onboardingCompleted, loading, navigate]);

  const handleGoogleLogin = useCallback(async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      await signInWithGoogle();
    } catch (error) {
      const message = friendlyAuthError(error as Error);
      setAuthError(message);
      showToast({
        title: "Authentication Error",
        message,
        type: "error",
        duration: 5000,
      });
    } finally {
      setSigningIn(false);
    }
  }, [signInWithGoogle, showToast]);

  const isBusy = loading || signingIn;

  return (
    <div className="relative min-h-screen flex items-center justify-center p-md md:p-xl font-body text-on-surface antialiased">
      <img
        src={sustainabilityLandscapeImg}
        alt="Misty mountain landscape"
        className="fixed inset-0 w-full h-full object-cover"
      />
      <div className="fixed inset-0 bg-primary/45" aria-hidden="true" />

      <main className="relative z-10 w-full max-w-[980px] bg-surface-card border border-border rounded-xl shadow-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Left Atmospheric Photo Panel */}
        <section className="lg:col-span-6 relative min-h-[280px] lg:min-h-[540px] p-xl flex flex-col justify-between text-on-primary">
          <img
            src={authMountainsImg}
            alt="Misty blue mountain ridges"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-primary/65" aria-hidden="true" />

          <div className="relative z-10">
            <Link to="/" aria-label="Back to home">
              <WattWiseLogo inverted />
            </Link>
          </div>

          <div className="relative z-10 flex flex-col gap-sm">
            <span className="font-label text-label-sm uppercase tracking-widest text-mist-blue">
              Campus Sustainability
            </span>
            <h1 className="font-display text-headline-lg-mobile md:text-headline-lg text-on-primary text-balance">
              A Smarter Way to Power the Campus of Tomorrow.
            </h1>
            <p className="font-body text-body-md text-pale-sky">
              Monitor classroom energy consumption, detect wastage, and guide institutional
              sustainability decisions.
            </p>
          </div>
        </section>

        {/* Right White Auth Form */}
        <section className="lg:col-span-6 p-xl md:p-2xl flex flex-col justify-center gap-lg bg-surface-card">
          <div>
            <span className="font-label text-label-sm uppercase tracking-widest text-terracotta-deep">
              Institutional Access
            </span>
            <h2 className="font-display text-headline-md text-on-surface mt-xs">Welcome Back</h2>
            <p className="font-body text-body-md text-on-surface-muted mt-xs">
              Sign in with Google to access or configure your campus energy workspace.
            </p>
          </div>

          {authError && (
            <div
              className="rounded-lg bg-danger-container border border-danger/40 p-md flex items-start gap-sm"
              role="alert"
            >
              <span
                className="material-symbols-outlined text-on-danger-container text-[20px] shrink-0"
                aria-hidden="true"
              >
                error
              </span>
              <p className="font-body text-body-sm text-on-danger-container">{authError}</p>
            </div>
          )}

          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={isBusy}
            className="w-full min-h-12 px-md py-sm rounded-full bg-surface-card text-on-surface border border-border hover:bg-pale-sky flex items-center justify-center gap-sm shadow-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isBusy ? (
              <span
                className="w-5 h-5 rounded-full border-2 border-primary border-t-transparent animate-spin"
                aria-hidden="true"
              />
            ) : (
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
            )}
            <span className="font-label text-label-lg">
              {isBusy ? "Signing in..." : "Continue with Google"}
            </span>
          </button>

          <div className="rounded-lg bg-surface border border-border p-md">
            <p className="font-body text-body-sm text-on-surface-muted leading-relaxed">
              Authenticated via Supabase Google OAuth. New administrators are guided through
              institution setup; returning institutions load straight into their dashboard.
            </p>
          </div>

          <div className="flex items-center justify-between text-body-sm text-on-surface-muted pt-sm border-t border-border">
            <Link to="/" className="text-primary font-medium hover:underline">
              ← Back to Overview
            </Link>
            <span>BDG1 Reference + CSV Metering Ready</span>
          </div>
        </section>
      </main>
    </div>
  );
}
