import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
  type ReactNode,
} from "react";
import type { User, Session, AuthError } from "@supabase/supabase-js";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import type { College, Profile, ProfileUpdate } from "@/types/database";
import { profileService } from "@/services/profileService";
import { collegeService } from "@/services/collegeService";
import { telemetrySimulator } from "@/services/telemetrySimulator";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  college: College | null;
  onboardingCompleted: boolean;
  loading: boolean;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  refreshCollege: () => Promise<College | null>;
  updateProfileState: (updates: ProfileUpdate) => Promise<Profile | null>;
  setCollegeState: (college: College | null) => void;
  markOnboardingComplete: (collegeId: string) => Promise<void>;
}

// ---------------------------------------------------------------------------
// Context
// ---------------------------------------------------------------------------

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function friendlyAuthError(error: AuthError | Error): string {
  const msg = error.message.toLowerCase();

  if (msg.includes("popup") || msg.includes("closed")) {
    return "Sign-in popup was closed. Please try again.";
  }
  if (msg.includes("network") || msg.includes("fetch")) {
    return "Network error — please check your connection and try again.";
  }
  if (msg.includes("expired") || msg.includes("refresh_token")) {
    return "Your session has expired. Please sign in again.";
  }
  if (msg.includes("invalid") && msg.includes("callback")) {
    return "Invalid authentication callback. Please try signing in again.";
  }
  if (msg.includes("oauth")) {
    return "OAuth authentication failed. Please try again.";
  }

  return error.message || "An unexpected authentication error occurred.";
}

// ---------------------------------------------------------------------------
// Provider
// ---------------------------------------------------------------------------

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [college, setCollege] = useState<College | null>(null);
  const [loading, setLoading] = useState(true);

  const loadSeqRef = useRef(0);

  /**
   * Sync profile and resolve user's college ownership from Supabase.
   */
  const loadUserWorkspace = useCallback(async (currentUser: User | null) => {
    const seq = ++loadSeqRef.current;

    if (!currentUser) {
      setProfile(null);
      setCollege(null);
      telemetrySimulator.reset();
      if (seq === loadSeqRef.current) {
        setLoading(false);
      }
      return;
    }

    setLoading(true);
    try {
      const [syncedProfile, ownedCollege] = await Promise.all([
        profileService.syncProfileWithOAuth(currentUser),
        collegeService.getCollegeByOwner(currentUser.id).catch((err) => {
          console.warn("⚠️ College lookup notice:", err);
          return null;
        }),
      ]);

      if (seq !== loadSeqRef.current) return;

      let resolvedCollege = ownedCollege;
      if (!resolvedCollege && syncedProfile?.college_id) {
        resolvedCollege = await collegeService
          .getCollegeById(syncedProfile.college_id)
          .catch(() => null);
      }

      if (seq !== loadSeqRef.current) return;

      // Ensure profile.college_id stays in sync if college exists
      let finalProfile = syncedProfile;
      if (resolvedCollege && syncedProfile && syncedProfile.college_id !== resolvedCollege.id) {
        finalProfile = await profileService
          .updateProfile(currentUser.id, { college_id: resolvedCollege.id })
          .catch(() => syncedProfile);
      }

      if (seq !== loadSeqRef.current) return;

      setProfile(finalProfile);
      setCollege(resolvedCollege);
    } catch (err) {
      console.warn("⚠️ Non-blocking workspace load error:", err);
      if (seq === loadSeqRef.current) {
        setProfile(null);
        setCollege(null);
      }
    } finally {
      if (seq === loadSeqRef.current) {
        setLoading(false);
      }
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (user?.id) {
      const updated = await profileService.getProfile(user.id);
      if (updated) {
        setProfile(updated);
      }
    }
  }, [user]);

  const refreshCollege = useCallback(async (): Promise<College | null> => {
    if (!user?.id) return null;
    const latest = await collegeService.getCollegeByOwner(user.id);
    setCollege(latest);
    return latest;
  }, [user]);

  const updateProfileState = useCallback(
    async (updates: ProfileUpdate): Promise<Profile | null> => {
      if (!user?.id) {
        throw new Error("No active authenticated user session.");
      }

      const updated = await profileService.updateProfile(user.id, updates);
      if (updated) {
        setProfile(updated);
      }
      return updated;
    },
    [user]
  );

  const setCollegeState = useCallback((nextCollege: College | null) => {
    setCollege(nextCollege);
  }, []);

  const markOnboardingComplete = useCallback(
    async (collegeId: string) => {
      if (!user?.id) {
        throw new Error("No active authenticated user session.");
      }
      const updated = await profileService.completeOnboarding(user.id, collegeId);
      if (updated) {
        setProfile(updated);
      }
    },
    [user]
  );

  // -----------------------------------------------------------------------
  // Session restoration & auth state listener
  // -----------------------------------------------------------------------
  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    let isMounted = true;

    supabase.auth.getSession().then(({ data: { session: currentSession } }) => {
      if (!isMounted) return;
      setSession(currentSession);
      const currentUser = currentSession?.user ?? null;
      setUser(currentUser);
      loadUserWorkspace(currentUser);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, newSession) => {
      if (!isMounted) return;
      if (event === "INITIAL_SESSION") {
        // Already handled by getSession() above to avoid duplicate fetches
        return;
      }
      setSession(newSession);
      const currentUser = newSession?.user ?? null;
      setUser(currentUser);
      if (event === "SIGNED_OUT") {
        telemetrySimulator.reset();
      }
      loadUserWorkspace(currentUser);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [loadUserWorkspace]);

  // -----------------------------------------------------------------------
  // Sign in with Google OAuth
  // -----------------------------------------------------------------------
  const signInWithGoogle = useCallback(async () => {
    if (!isSupabaseConfigured) {
      throw new Error(
        "Supabase is not configured. Please set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your .env file."
      );
    }

    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/dashboard`,
      },
    });

    if (error) {
      console.error("Google sign-in error:", error.message);
      throw error;
    }
  }, []);

  // -----------------------------------------------------------------------
  // Sign out
  // -----------------------------------------------------------------------
  const signOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut();
    if (error) {
      console.error("Sign-out error:", error.message);
      throw error;
    }
    telemetrySimulator.reset();
    setSession(null);
    setUser(null);
    setProfile(null);
    setCollege(null);
  }, []);

  const onboardingCompleted = Boolean(college && profile?.onboarding_completed);

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        profile,
        college,
        onboardingCompleted,
        loading,
        signInWithGoogle,
        signOut,
        refreshProfile,
        refreshCollege,
        updateProfileState,
        setCollegeState,
        markOnboardingComplete,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}

export { friendlyAuthError };
