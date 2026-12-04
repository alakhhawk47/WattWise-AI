import { useCallback } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { useApp } from "@/context/AppContext";
import { getInitials } from "@/utils";
import { cn } from "@/lib/utils";
import { WattWiseLogo } from "@/components/ui/WattWiseLogo";

interface NavItem {
  title: string;
  href: string;
  materialIcon: string;
  showUnreadBadge?: boolean;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

const navGroups: NavGroup[] = [
  {
    label: "Overview",
    items: [{ title: "Dashboard", href: "/dashboard", materialIcon: "dashboard" }],
  },
  {
    label: "Campus Management",
    items: [
      { title: "Institution Profile", href: "/institution", materialIcon: "account_balance" },
      { title: "Classrooms", href: "/classrooms", materialIcon: "meeting_room" },
    ],
  },
  {
    label: "Energy Intelligence",
    items: [
      { title: "Analytics", href: "/analytics", materialIcon: "analytics" },
      { title: "AI Recommendations", href: "/recommendations", materialIcon: "lightbulb" },
      {
        title: "Alerts",
        href: "/alerts",
        materialIcon: "notifications_active",
        showUnreadBadge: true,
      },
    ],
  },
  {
    label: "Reporting",
    items: [{ title: "Reports", href: "/reports", materialIcon: "description" }],
  },
  {
    label: "Preferences",
    items: [{ title: "Settings", href: "/settings", materialIcon: "settings" }],
  },
];

interface SidebarProps {
  isOpen: boolean;
  onToggle: () => void;
}

export function Sidebar({ isOpen, onToggle }: SidebarProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, profile, college, signOut } = useAuth();
  const { alerts } = useApp();

  const unreadCount = alerts.filter((a) => !a.isRead).length;
  const userName = profile?.full_name || user?.user_metadata?.full_name || user?.email || "Campus Admin";
  const institutionLabel = college?.institution_name || "Institution Setup";
  const avatarUrl = profile?.avatar_url || user?.user_metadata?.avatar_url || user?.user_metadata?.picture;

  const isActive = useCallback(
    (href: string) => {
      if (href === "/classrooms") {
        return location.pathname === "/classrooms" || location.pathname.startsWith("/classrooms/");
      }
      return location.pathname === href;
    },
    [location.pathname]
  );

  const handleNavClick = () => {
    if (typeof window !== "undefined" && window.innerWidth < 1024 && isOpen) {
      onToggle();
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut();
    } catch (error) {
      console.error("Failed to sign out:", error);
    } finally {
      navigate("/", { replace: true });
    }
  };

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-on-surface/40 backdrop-blur-[1px] lg:hidden animate-fade-in"
          onClick={onToggle}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Main sidebar navigation"
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-[250px] shrink-0 bg-surface-card border-r border-border min-h-screen flex flex-col justify-between p-md transition-transform duration-surface-enter ease-surface-enter lg:static lg:translate-x-0",
          isOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex flex-col gap-lg overflow-y-auto pr-0.5">
          {/* Brand */}
          <div className="flex items-center justify-between px-sm pt-xs">
            <Link to="/dashboard" onClick={handleNavClick} className="min-w-0">
              <WattWiseLogo />
            </Link>
            <button
              type="button"
              onClick={onToggle}
              aria-label="Close navigation"
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-sm text-on-surface-muted hover:bg-pale-sky hover:text-on-surface"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                close
              </span>
            </button>
          </div>

          {/* Categorized Navigation */}
          <nav className="flex flex-col gap-md" aria-label="Sidebar main menu">
            {navGroups.map((group) => (
              <div key={group.label} className="flex flex-col gap-xs">
                <p className="px-sm font-label text-[11px] uppercase tracking-widest text-on-surface-muted/80">
                  {group.label}
                </p>
                {group.items.map((item) => {
                  const active = isActive(item.href);
                  return (
                    <NavLink
                      key={item.href}
                      to={item.href}
                      onClick={handleNavClick}
                      className={cn(
                        "flex items-center justify-between px-sm py-sm min-h-[42px] rounded-sm font-label text-label-lg transition-colors duration-state-change",
                        active
                          ? "bg-mist-blue text-on-mist-blue font-semibold"
                          : "text-on-surface-muted hover:bg-pale-sky/70 hover:text-on-surface"
                      )}
                    >
                      <span className="flex items-center gap-sm min-w-0">
                        <span
                          className={cn(
                            "material-symbols-outlined text-[18px] shrink-0",
                            active ? "text-primary" : "text-on-surface-muted"
                          )}
                          aria-hidden="true"
                        >
                          {item.materialIcon}
                        </span>
                        <span className="truncate">{item.title}</span>
                      </span>

                      {item.showUnreadBadge && unreadCount > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-danger-container text-on-danger-container font-label text-[11px] font-semibold tabular-nums shrink-0">
                          {unreadCount < 10 ? `0${unreadCount}` : unreadCount}
                        </span>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            ))}
          </nav>
        </div>

        {/* Footer */}
        <div className="pt-md border-t border-border flex flex-col gap-sm mt-md shrink-0">
          <Link
            to="/settings"
            onClick={handleNavClick}
            className="bg-pale-sky/80 hover:bg-pale-sky border border-border rounded-lg p-sm flex items-center gap-sm transition-colors"
          >
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={userName}
                className="w-8 h-8 rounded-full object-cover border border-border shrink-0"
              />
            ) : (
              <span className="w-8 h-8 rounded-full bg-primary text-on-primary font-label text-label-md inline-flex items-center justify-center shrink-0">
                {getInitials(userName)}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="font-title text-title-md text-on-surface truncate leading-tight">
                {userName}
              </p>
              <p className="font-body text-body-sm text-on-surface-muted truncate">
                {institutionLabel}
              </p>
            </div>
          </Link>

          <button
            type="button"
            onClick={handleSignOut}
            className="flex items-center gap-sm px-sm py-xs min-h-[38px] rounded-sm font-label text-label-md text-on-surface-muted hover:text-danger hover:bg-danger-container/50 transition-colors text-left"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              logout
            </span>
            Sign Out
          </button>
        </div>
      </aside>
    </>
  );
}
