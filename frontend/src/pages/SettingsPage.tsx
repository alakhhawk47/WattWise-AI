import { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Save, Upload, Trash2, Loader2, LogOut, Moon, Sun } from "lucide-react";
import { useTheme } from "@/hooks/useTheme";
import { useAuth } from "@/hooks/useAuth";
import { useApp } from "@/context/AppContext";
import { useToast } from "@/components/ui/Toast";
import { storageService } from "@/services/storageService";
import { getInitials } from "@/utils";
import { cn } from "@/lib/utils";

export function SettingsPage() {
  const { theme, toggleTheme } = useTheme();
  const { user, profile, college, updateProfileState, signOut } = useAuth();
  const { settings, updateSettings, classrooms } = useApp();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [isDeletingAvatar, setIsDeletingAvatar] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const googleAvatar =
    (user?.user_metadata?.avatar_url as string) ||
    (user?.user_metadata?.picture as string) ||
    "";
  const activeAvatar = previewUrl || avatarUrl || googleAvatar;

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name || "");
      setEmail(profile.email || user?.email || "");
      setAvatarUrl(profile.avatar_url || "");
    } else if (user) {
      setFullName(
        (user.user_metadata?.full_name as string) ||
          (user.user_metadata?.name as string) ||
          ""
      );
      setEmail(user.email || "");
      setAvatarUrl(
        (user.user_metadata?.avatar_url as string) ||
          (user.user_metadata?.picture as string) ||
          ""
      );
    }
  }, [profile, user]);

  const handleAvatarFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!user?.id) {
      showToast({
        title: "Authentication Required",
        message: "Sign in to upload a profile picture.",
        type: "error",
      });
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl(objectUrl);
    setIsUploadingAvatar(true);

    try {
      const uploadResult = await storageService.uploadAvatar(user.id, file);
      setAvatarUrl(uploadResult.url);
      await updateProfileState({ avatar_url: uploadResult.url });
      showToast({
        title: uploadResult.verified ? "Avatar Uploaded & Verified" : "Avatar Uploaded",
        message: "Your profile picture has been updated successfully.",
        type: "success",
      });
    } catch (err: unknown) {
      setPreviewUrl(null);
      showToast({
        title: "Upload Failed",
        message: err instanceof Error ? err.message : "Failed to upload avatar image.",
        type: "error",
        duration: 4500,
      });
    } finally {
      setIsUploadingAvatar(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleDeleteAvatar = async () => {
    if (!avatarUrl && !previewUrl) return;
    setIsDeletingAvatar(true);
    try {
      if (avatarUrl) await storageService.deleteAvatar(avatarUrl);
      setAvatarUrl("");
      setPreviewUrl(null);
      await updateProfileState({ avatar_url: "" });
      showToast({
        title: "Avatar Removed",
        message: "Profile picture has been deleted.",
        type: "info",
      });
    } catch (err: unknown) {
      showToast({
        title: "Delete Failed",
        message: err instanceof Error ? err.message : "Failed to delete avatar.",
        type: "error",
      });
    } finally {
      setIsDeletingAvatar(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingProfile(true);
    try {
      await updateProfileState({
        full_name: fullName.trim(),
        email,
        avatar_url: avatarUrl,
      });
      setIsEditingProfile(false);
      showToast({
        title: "Profile Updated",
        message: "Your user profile has been saved successfully.",
        type: "success",
      });
    } catch (err) {
      showToast({
        title: "Update Failed",
        message: err instanceof Error ? err.message : "Failed to update profile.",
        type: "error",
      });
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut();
    } catch (e) {
      console.error(e);
    } finally {
      navigate("/", { replace: true });
    }
  };

  return (
    <div className="flex flex-col gap-lg animate-fade-in">
      {/* Header */}
      <div>
        <h1 className="font-display text-headline-md md:text-headline-lg-mobile text-on-surface">
          Settings
        </h1>
        <p className="font-body text-body-md text-on-surface-muted mt-xs">
          Manage your account profile, campus shortcuts, monitoring preferences, and session security.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-lg items-start">
        {/* Left Column */}
        <div className="lg:col-span-7 flex flex-col gap-lg">
          {/* Profile Card */}
          <section className="bg-surface-card border border-border rounded-lg p-lg shadow-sm flex flex-col gap-md">
            <div className="flex items-center justify-between border-b border-border pb-sm">
              <h2 className="font-display text-headline-sm text-on-surface">Profile</h2>
              {!isEditingProfile && (
                <button
                  type="button"
                  onClick={() => setIsEditingProfile(true)}
                  className="px-md py-xs rounded-[10px] border border-border bg-surface text-on-surface font-label text-label-md hover:bg-pale-sky transition-colors"
                >
                  Edit Profile
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-md">
              {activeAvatar ? (
                <img
                  src={activeAvatar}
                  alt={fullName || "User"}
                  className="w-16 h-16 rounded-full object-cover border border-border shrink-0"
                />
              ) : (
                <span className="w-16 h-16 rounded-full bg-primary text-on-primary font-display text-headline-sm inline-flex items-center justify-center shrink-0">
                  {getInitials(fullName || email || "U")}
                </span>
              )}

              <div className="flex-1 min-w-0">
                <p className="font-title text-title-lg text-on-surface truncate">
                  {fullName || "Campus Administrator"}
                </p>
                <p className="font-body text-body-md text-on-surface-muted truncate">
                  {email} · Google OAuth
                </p>
              </div>

              <div className="flex items-center gap-xs">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploadingAvatar}
                  className="px-sm py-xs min-h-[36px] inline-flex items-center gap-xs rounded-[10px] border border-border bg-surface text-on-surface font-label text-label-md hover:bg-pale-sky disabled:opacity-50"
                >
                  {isUploadingAvatar ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Upload className="h-3.5 w-3.5" />
                  )}
                  Upload Photo
                </button>
                {(avatarUrl || previewUrl) && (
                  <button
                    type="button"
                    onClick={handleDeleteAvatar}
                    disabled={isDeletingAvatar}
                    aria-label="Remove profile photo"
                    className="p-2 rounded-[10px] border border-border text-on-surface-muted hover:text-danger hover:bg-danger-container/50 disabled:opacity-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>

            {isEditingProfile && (
              <form onSubmit={handleSaveProfile} className="space-y-md pt-sm border-t border-border">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-md">
                  <label className="flex flex-col gap-xs">
                    <span className="font-label text-label-md text-on-surface-muted">Full Name</span>
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      required
                      className="px-3.5 py-2 min-h-[40px] rounded-[10px] border border-border bg-surface text-body-md text-on-surface focus:border-primary focus:outline-none"
                    />
                  </label>
                  <label className="flex flex-col gap-xs">
                    <span className="font-label text-label-md text-on-surface-muted">Email</span>
                    <input
                      type="email"
                      value={email}
                      disabled
                      className="px-3.5 py-2 min-h-[40px] rounded-[10px] border border-border bg-pale-sky/50 text-body-md text-on-surface-muted cursor-not-allowed"
                    />
                  </label>
                </div>

                <div className="flex justify-end gap-sm">
                  <button
                    type="button"
                    onClick={() => setIsEditingProfile(false)}
                    className="px-md py-xs min-h-[38px] rounded-[10px] border border-border font-label text-label-md text-on-surface hover:bg-pale-sky"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingProfile}
                    className="px-md py-xs min-h-[38px] inline-flex items-center gap-xs rounded-[10px] bg-primary text-on-primary font-label text-label-md hover:bg-slate-blue disabled:opacity-50"
                  >
                    {isSavingProfile ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Save className="h-3.5 w-3.5" />
                    )}
                    Save Profile
                  </button>
                </div>
              </form>
            )}
          </section>

          {/* Institution & Classrooms Shortcut Card */}
          <section className="bg-surface-card border border-border rounded-lg p-lg shadow-sm flex flex-col gap-md">
            <div className="flex items-center justify-between border-b border-border pb-sm">
              <h2 className="font-display text-headline-sm text-on-surface">
                Institution & Classrooms
              </h2>
              <Link to="/institution" className="font-label text-label-md text-primary hover:underline">
                Edit Institution →
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-md">
              <div>
                <p className="font-label text-label-md text-on-surface-muted">College Name</p>
                <p className="font-title text-title-md text-on-surface mt-0.5">
                  {college?.institution_name || "Not configured"}
                </p>
              </div>
              <div>
                <p className="font-label text-label-md text-on-surface-muted">Campus Name</p>
                <p className="font-title text-title-md text-on-surface mt-0.5">
                  {college?.campus_name || "Main Campus"}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-sm pt-xs">
              <Link
                to="/classrooms"
                className="px-md py-sm rounded-[10px] border border-border bg-surface text-on-surface font-label text-label-md hover:bg-pale-sky"
              >
                Manage Classrooms ({classrooms.length})
              </Link>
              <Link
                to="/institution"
                className="px-md py-sm rounded-[10px] bg-mist-blue text-on-mist-blue font-label text-label-md hover:bg-primary hover:text-on-primary transition-colors"
              >
                Open Institution Profile
              </Link>
            </div>
          </section>

          {/* Preferences */}
          <section className="bg-surface-card border border-border rounded-lg p-lg shadow-sm flex flex-col gap-md">
            <h2 className="font-display text-headline-sm text-on-surface border-b border-border pb-sm">
              Preferences
            </h2>

            <label className="flex items-center justify-between gap-md cursor-pointer">
              <div>
                <p className="font-title text-title-md text-on-surface">Alert Notifications</p>
                <p className="font-body text-body-sm text-on-surface-muted">
                  Show live alerts when simulated consumption exceeds thresholds
                </p>
              </div>
              <input
                type="checkbox"
                checked={settings.notificationsEnabled}
                onChange={(e) => {
                  updateSettings({ notificationsEnabled: e.target.checked });
                  showToast({
                    title: "Preference Saved",
                    message: `Alert notifications ${e.target.checked ? "enabled" : "disabled"}.`,
                    type: "info",
                  });
                }}
                className="w-5 h-5 rounded accent-primary"
              />
            </label>

            <label className="flex items-center justify-between gap-md cursor-pointer">
              <div>
                <p className="font-title text-title-md text-on-surface">Auto-Refresh Telemetry</p>
                <p className="font-body text-body-sm text-on-surface-muted">
                  Automatically update simulated room metrics at regular intervals
                </p>
              </div>
              <input
                type="checkbox"
                checked={settings.autoRefreshEnabled}
                onChange={(e) => {
                  updateSettings({ autoRefreshEnabled: e.target.checked });
                  showToast({
                    title: "Preference Saved",
                    message: `Auto-refresh ${e.target.checked ? "enabled" : "paused"}.`,
                    type: "info",
                  });
                }}
                className="w-5 h-5 rounded accent-primary"
              />
            </label>

            <div className="flex items-center justify-between gap-md pt-xs">
              <div>
                <p className="font-title text-title-md text-on-surface">Refresh Interval</p>
                <p className="font-body text-body-sm text-on-surface-muted">
                  Telemetry polling frequency
                </p>
              </div>
              <select
                value={settings.refreshInterval}
                onChange={(e) => updateSettings({ refreshInterval: Number(e.target.value) })}
                className="px-md py-xs min-h-[38px] rounded-[10px] border border-border bg-surface font-label text-label-md text-on-surface"
              >
                <option value={5}>Every 5 seconds</option>
                <option value={10}>Every 10 seconds</option>
                <option value={30}>Every 30 seconds</option>
              </select>
            </div>

            <div className="flex items-center justify-between gap-md pt-xs border-t border-border">
              <div>
                <p className="font-title text-title-md text-on-surface">Appearance Mode</p>
                <p className="font-body text-body-sm text-on-surface-muted">
                  Editorial Warm Ivory is default; toggle Dark contrast anytime
                </p>
              </div>
              <button
                type="button"
                onClick={toggleTheme}
                className="inline-flex items-center gap-xs px-md py-xs min-h-[38px] rounded-[10px] border border-border bg-surface font-label text-label-md text-on-surface hover:bg-pale-sky"
              >
                {theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
                {theme === "light" ? "Dark Mode" : "Editorial Light"}
              </button>
            </div>
          </section>
        </div>

        {/* Right Column */}
        <div className="lg:col-span-5 flex flex-col gap-lg">
          {/* Application Information */}
          <section className="bg-surface-card border border-border rounded-lg p-lg shadow-sm flex flex-col gap-md">
            <div className="flex flex-wrap items-center justify-between gap-sm">
              <h2 className="font-display text-headline-sm text-on-surface">
                Application Information
              </h2>
              <span className="px-sm py-xs rounded-full bg-info-container text-on-info-container font-label text-label-sm">
                Simulated IoT Environment
              </span>
            </div>

            <div className="flex flex-col gap-sm font-body text-body-md">
              <div className="flex justify-between py-xs border-b border-border">
                <span className="text-on-surface-muted">Platform</span>
                <span className="font-mono text-mono-md text-on-surface">WattWise AI 2.4</span>
              </div>
              <div className="flex justify-between py-xs border-b border-border">
                <span className="text-on-surface-muted">Technology Stack</span>
                <span className="text-on-surface">React · TS · Vite · Supabase</span>
              </div>
              <div className="flex justify-between py-xs border-b border-border">
                <span className="text-on-surface-muted">Data Source Status</span>
                <span className="text-on-info-container font-medium">Simulated Sensor Data</span>
              </div>
            </div>

            <div className="rounded-md bg-pale-sky border border-border p-md">
              <p className="font-label text-label-md text-on-surface">ESP32 Hardware Roadmap</p>
              <p className="font-body text-body-sm text-on-surface-muted mt-xs leading-relaxed">
                Physical ESP32 sensor nodes are not yet connected. The current environment uses
                simulated telemetry mapped to your configured rooms; live MQTT/ESP32 ingestion is
                prepared behind the TelemetryProvider abstraction.
              </p>
            </div>
          </section>

          {/* Security */}
          <section className="bg-surface-card border border-border rounded-lg p-lg shadow-sm flex flex-col gap-md">
            <h2 className="font-display text-headline-sm text-on-surface">Security</h2>
            <p className="font-body text-body-sm text-on-surface-muted">
              Signed in via Google OAuth ({email}).
            </p>
            <button
              type="button"
              onClick={handleSignOut}
              className={cn(
                "w-fit px-md py-sm min-h-[40px] inline-flex items-center gap-xs rounded-[10px]",
                "bg-danger-container text-on-danger-container font-label text-label-lg",
                "hover:bg-danger hover:text-on-danger transition-colors"
              )}
            >
              <LogOut className="h-4 w-4" />
              Sign Out
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}
