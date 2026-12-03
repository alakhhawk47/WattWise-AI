import { useState, useCallback } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Sidebar } from "./Sidebar";
import { TopNav } from "./TopNav";
import { cn } from "@/lib/utils";

export function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(() => {
    if (typeof window !== "undefined") {
      return window.innerWidth >= 1024;
    }
    return true;
  });
  const location = useLocation();

  const toggleSidebar = useCallback(() => {
    setSidebarOpen((prev) => !prev);
  }, []);

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <Sidebar isOpen={sidebarOpen} onToggle={toggleSidebar} />

      <div className="flex flex-1 flex-col overflow-hidden min-w-0">
        <TopNav onMenuToggle={toggleSidebar} />

        <main
          className={cn(
            "flex-1 overflow-y-auto overflow-x-hidden p-4 sm:p-6 transition-all duration-300 min-w-0"
          )}
        >
          <div key={location.pathname} className="animate-fade-in min-w-0">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
