import { useState, useRef, useEffect, useCallback } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Check, Trash2, AlertTriangle, AlertCircle, Info, X, Clock, Moon, Sun, LogOut } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useTheme } from "@/hooks/useTheme";
import { useApp } from "@/context/AppContext";
import { getInitials } from "@/utils";
import { cn } from "@/lib/utils";

interface TopNavProps {
  onMenuToggle: () => void;
}

function getRelativeTime(date: Date): string {
  const now = Date.now();
  const diff = now - date.getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

function getRoutePageTitle(pathname: string): string {
  if (pathname === "/dashboard") return "Dashboard";
  if (pathname === "/institution") return "Institution Profile";
  if (pathname === "/classrooms") return "Classroom Management";
  if (pathname.startsWith("/classrooms/")) return "Classroom Detail";
  if (pathname === "/analytics") return "Analytics";
  if (pathname === "/recommendations") return "Recommendations";
  if (pathname === "/alerts") return "Alerts";
  if (pathname === "/reports") return "Reports";
  if (pathname === "/settings") return "Settings";
  return "WattWise AI";
}

const SEVERITY_BADGES: Record<string, string> = {
  critical: "bg-danger-container text-on-danger-container",
  warning: "bg-warning-container text-on-warning-container",
  info: "bg-info-container text-on-info-container",
};

export function TopNav({ onMenuToggle }: TopNavProps) {
  const { user, profile, college, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const {
    classrooms,
    alerts,
    searchQuery,
    setSearchQuery,
    markAllAlertsRead,
    clearAllAlerts,
    dataMode,
    setDataMode,
  } = useApp();
  const navigate = useNavigate();
  const location = useLocation();

  const [showNotifications, setShowNotifications] = useState(false);
  const [showSearchResults, setShowSearchResults] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);

  const unreadCount = alerts.filter((a) => !a.isRead).length;
  const pageTitle = getRoutePageTitle(location.pathname);

  const googleAvatar = user?.user_metadata?.avatar_url || user?.user_metadata?.picture || undefined;
  const [imgSrc, setImgSrc] = useState<string | undefined>(profile?.avatar_url || googleAvatar);

  useEffect(() => {
    setImgSrc(profile?.avatar_url || googleAvatar);
  }, [profile?.avatar_url, googleAvatar]);

  const userName = profile?.full_name || user?.user_metadata?.full_name || user?.email || "Campus Admin";
  const userEmail = profile?.email || user?.email || "";

  const handleSignOut = useCallback(async () => {
    try {
      await signOut();
    } catch (error) {
      console.error("Failed to sign out:", error);
    } finally {
      navigate("/", { replace: true });
    }
  }, [signOut, navigate]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setShowNotifications(false);
      }
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setShowSearchResults(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const matchingClassrooms = searchQuery.trim()
    ? classrooms.filter((c) => {
        const q = searchQuery.toLowerCase();
        const matchesBasic =
          c.name.toLowerCase().includes(q) ||
          c.building.toLowerCase().includes(q) ||
          c.id.toLowerCase().includes(q) ||
          c.status.toLowerCase().includes(q);
        const matchesAlert =
          q === "alert" || q === "alerts" ? alerts.some((a) => a.roomId === c.id) : false;
        const matchesHigh = q.includes("high") && c.status === "high-usage";
        return matchesBasic || matchesAlert || matchesHigh;
      })
    : [];

  useEffect(() => {
    if (!searchQuery.trim() || !showSearchResults) return;
    const q = searchQuery.trim().toLowerCase();
    const isRoomNumber = /^\d{3}$/.test(q);
    if (isRoomNumber && matchingClassrooms.length === 1) {
      const timer = setTimeout(() => {
        navigate(`/classrooms/${matchingClassrooms[0].id}`);
        setSearchQuery("");
        setShowSearchResults(false);
      }, 550);
      return () => clearTimeout(timer);
    }
  }, [searchQuery, matchingClassrooms, showSearchResults, navigate, setSearchQuery]);

  const handleSelectRoom = (roomId: string) => {
    navigate(`/classrooms/${roomId}`);
    setSearchQuery("");
    setShowSearchResults(false);
  };

  const handleAlertClick = (roomId: string) => {
    navigate(`/classrooms/${roomId}`);
    setShowNotifications(false);
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-surface-card px-md md:px-lg gap-md">
      {/* Left section: mobile drawer trigger + page title + institution pill */}
      <div className="flex items-center gap-sm min-w-0">
        <button
          type="button"
          onClick={onMenuToggle}
          aria-label="Open navigation"
          className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-[10px] border border-border bg-surface-card text-on-surface hover:bg-pale-sky shrink-0"
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            menu
          </span>
        </button>

        <span className="font-title text-title-md text-on-surface truncate">
          {pageTitle}
        </span>

        {college?.institution_name && (
          <Link
            to="/institution"
            title={`${college.institution_name}${college.campus_name ? ` — ${college.campus_name}` : ""}`}
            className="hidden xl:inline-flex items-center gap-1.5 max-w-[200px] truncate px-3 py-1 rounded-full bg-pale-sky border border-border font-label text-[12px] font-medium text-on-surface-muted hover:text-primary hover:border-primary/40 transition-colors"
          >
            <span className="truncate">{college.institution_name}</span>
          </Link>
        )}

        <div
          role="group"
          aria-label="Dashboard mode switch"
          className="hidden md:inline-flex items-center rounded-full bg-pale-sky border border-border p-0.5 shrink-0"
        >
          <button
            type="button"
            onClick={() => setDataMode("campus")}
            className={cn(
              "px-3 py-1 rounded-full font-label text-[12px] font-semibold transition-all cursor-pointer",
              dataMode === "campus"
                ? "bg-primary text-on-primary shadow-xs"
                : "text-on-surface-muted hover:text-on-surface"
            )}
          >
            My Campus
          </button>
          <button
            type="button"
            onClick={() => setDataMode("reference")}
            className={cn(
              "px-3 py-1 rounded-full font-label text-[12px] font-semibold transition-all cursor-pointer",
              dataMode === "reference"
                ? "bg-primary text-on-primary shadow-xs"
                : "text-on-surface-muted hover:text-on-surface"
            )}
          >
            Explore Demo
          </button>
        </div>
      </div>

      {/* Right section: search, theme toggle, notifications dropdown, user pill */}
      <div className="flex items-center gap-sm shrink-0">
        {/* Global Classroom Search */}
        <div ref={searchRef} className="hidden md:flex items-center relative w-60 lg:w-64">
          <span
            className="material-symbols-outlined text-[18px] text-on-surface-muted absolute left-3 pointer-events-none"
            aria-hidden="true"
          >
            search
          </span>
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setShowSearchResults(true);
            }}
            onFocus={() => setShowSearchResults(true)}
            placeholder="Search classrooms..."
            aria-label="Search classrooms, status or alerts"
            className="w-full pl-9 pr-8 py-1.5 min-h-[40px] rounded-full bg-surface border border-border text-body-sm text-on-surface placeholder:text-on-surface-muted focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Clear search query"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-on-surface-muted hover:text-on-surface p-0.5"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}

          {showSearchResults && searchQuery.trim().length > 0 && (
            <div className="absolute right-0 top-full mt-2 w-80 rounded-2xl border border-border bg-surface-card p-3 shadow-xl z-50 animate-slide-up">
              <p className="px-2 py-1 font-label text-[11px] uppercase tracking-wider text-on-surface-muted">
                Classroom Results ({matchingClassrooms.length})
              </p>
              {matchingClassrooms.length > 0 ? (
                <div className="max-h-60 overflow-y-auto space-y-1 mt-1">
                  {matchingClassrooms.map((room) => (
                    <button
                      type="button"
                      key={room.id}
                      onClick={() => handleSelectRoom(room.id)}
                      className="w-full flex items-center justify-between rounded-sm px-2.5 py-2 text-body-sm hover:bg-pale-sky transition-colors text-left"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-on-surface truncate">{room.name}</p>
                        <p className="text-[11px] text-on-surface-muted truncate">
                          {room.building} • Floor {room.floor}
                        </p>
                      </div>
                      <span
                        className={cn(
                          "px-2 py-0.5 rounded-full text-[11px] font-semibold capitalize shrink-0",
                          room.status === "high-usage"
                            ? "bg-danger-container text-on-danger-container"
                            : room.status === "warning"
                              ? "bg-warning-container text-on-warning-container"
                              : "bg-efficient-container text-on-efficient-container"
                        )}
                      >
                        {room.status}
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="px-2 py-3 text-body-sm text-on-surface-muted text-center">
                  No matching classrooms found
                </p>
              )}
            </div>
          )}
        </div>

        {/* Theme toggle */}
        <button
          type="button"
          onClick={toggleTheme}
          className="inline-flex items-center justify-center w-10 h-10 rounded-full border border-border bg-surface-card text-on-surface-muted hover:text-on-surface hover:bg-pale-sky transition-colors"
          title={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
          aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
        >
          {theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
        </button>

        {/* Notifications button & dropdown */}
        <div ref={notifRef} className="relative">
          <button
            type="button"
            onClick={() => setShowNotifications((prev) => !prev)}
            aria-label={`Notifications: ${unreadCount} unread`}
            className="relative inline-flex items-center justify-center w-10 h-10 rounded-full border border-border bg-surface-card text-on-surface hover:bg-pale-sky transition-colors"
            title="Notifications"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              notifications
            </span>
            {unreadCount > 0 && (
              <span className="w-2.5 h-2.5 rounded-full bg-danger border-2 border-surface-card absolute top-1.5 right-1.5 animate-pulse-live" />
            )}
          </button>

          {showNotifications && (
            <div className="absolute right-0 top-full mt-2 w-[calc(100vw-32px)] sm:w-80 rounded-2xl border border-border bg-surface-card p-4 shadow-xl z-50 animate-slide-up">
              <div className="flex items-center justify-between pb-sm border-b border-border">
                <div className="flex items-center gap-2">
                  <h4 className="font-title text-title-md text-on-surface">Notifications</h4>
                  {unreadCount > 0 && (
                    <span className="rounded-full bg-danger-container px-2 py-0.5 font-label text-[11px] font-semibold text-on-danger-container font-mono tabular-nums">
                      {unreadCount} new
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={markAllAlertsRead}
                    aria-label="Mark all alerts as read"
                    className="p-1.5 rounded-sm text-on-surface-muted hover:text-on-surface hover:bg-pale-sky transition-colors"
                    title="Mark all as read"
                  >
                    <Check className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={clearAllAlerts}
                    aria-label="Clear all notifications"
                    className="p-1.5 rounded-sm text-on-surface-muted hover:text-danger hover:bg-danger-container/60 transition-colors"
                    title="Clear all"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="max-h-72 overflow-y-auto space-y-2 py-sm">
                {alerts.length > 0 ? (
                  alerts.slice(0, 6).map((alert) => {
                    const icons = {
                      critical: <AlertTriangle className="h-3.5 w-3.5 text-danger shrink-0 mt-0.5" />,
                      warning: <AlertCircle className="h-3.5 w-3.5 text-warning shrink-0 mt-0.5" />,
                      info: <Info className="h-3.5 w-3.5 text-slate-blue shrink-0 mt-0.5" />,
                    };
                    return (
                      <button
                        type="button"
                        key={alert.id}
                        onClick={() => handleAlertClick(alert.roomId)}
                        className={cn(
                          "w-full flex items-start gap-2.5 rounded-sm p-2.5 text-left transition-colors hover:bg-pale-sky/60",
                          alert.isRead ? "bg-surface-card" : "bg-pale-sky/40 font-medium"
                        )}
                      >
                        {icons[alert.severity]}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="font-semibold text-body-sm text-on-surface truncate">
                              {alert.roomName}
                            </span>
                            <span
                              className={cn(
                                "rounded-full px-1.5 py-0.5 text-[10px] font-semibold capitalize shrink-0",
                                SEVERITY_BADGES[alert.severity] || SEVERITY_BADGES.info
                              )}
                            >
                              {alert.severity}
                            </span>
                          </div>
                          <p className="text-body-sm text-on-surface-muted mt-0.5 line-clamp-2">
                            {alert.message}
                          </p>
                          <div className="flex items-center gap-1 text-[11px] text-on-surface-muted/80 mt-1">
                            <Clock className="h-2.5 w-2.5" />
                            <span>{getRelativeTime(alert.timestamp)}</span>
                          </div>
                        </div>
                      </button>
                    );
                  })
                ) : (
                  <p className="text-body-sm text-on-surface-muted text-center py-6">
                    No active notifications
                  </p>
                )}
              </div>

              <div className="pt-sm border-t border-border flex items-center justify-between">
                <Link
                  to="/alerts"
                  onClick={() => setShowNotifications(false)}
                  className="font-label text-label-md text-primary hover:underline"
                >
                  View all alerts
                </Link>
                <span className="text-[11px] text-on-surface-muted">Click an item to open room</span>
              </div>
            </div>
          )}
        </div>

        {/* User pill + quick sign out on desktop */}
        <div className="flex items-center gap-xs pl-xs">
          <Link
            to="/settings"
            className="flex items-center gap-sm rounded-full border border-border bg-surface pl-1 pr-2.5 py-1 hover:bg-pale-sky transition-colors"
            title={userEmail}
          >
            {imgSrc ? (
              <img
                src={imgSrc}
                alt={userName}
                onError={() => setImgSrc(undefined)}
                className="w-7 h-7 rounded-full object-cover shrink-0"
              />
            ) : (
              <span className="w-7 h-7 rounded-full bg-primary text-on-primary font-label text-label-md inline-flex items-center justify-center shrink-0">
                {getInitials(userName)}
              </span>
            )}
            <span className="hidden xl:inline font-label text-label-md text-on-surface max-w-[120px] truncate">
              {userName.split(" ")[0]}
            </span>
          </Link>

          <button
            type="button"
            onClick={handleSignOut}
            aria-label="Sign out"
            title="Sign out"
            className="hidden sm:inline-flex items-center justify-center w-9 h-9 rounded-full text-on-surface-muted hover:text-danger hover:bg-danger-container/50 transition-colors"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
