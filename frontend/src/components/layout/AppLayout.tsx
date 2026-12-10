import { useState, useCallback } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Sidebar } from "./Sidebar";
import { TopNav } from "./TopNav";

export function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();

  const toggleSidebar = useCallback(() => {
    setSidebarOpen((prev) => !prev);
  }, []);

  return (
    <div className="min-h-screen flex bg-surface text-on-surface overflow-x-hidden">
      <Sidebar isOpen={sidebarOpen} onToggle={toggleSidebar} />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopNav onMenuToggle={toggleSidebar} />

        <main className="flex-1 p-md md:p-lg lg:p-xl max-w-[1360px] w-full mx-auto min-w-0">
          <div key={location.pathname} className="animate-fade-in min-w-0">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
