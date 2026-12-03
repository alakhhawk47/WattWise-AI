// Dashboard data hook connecting to global AppContext

import { useApp } from "@/context/AppContext";

export function useDashboardData() {
  const {
    classrooms,
    alerts,
    recommendations,
    summaryCards,
    chartData,
    lastUpdated,
    isLoading,
    isRefreshing,
    refreshData,
  } = useApp();

  return {
    classrooms,
    alerts,
    recommendations,
    summaryCards,
    chartData,
    isLoading,
    isRefreshing,
    lastUpdated,
    refresh: refreshData,
  };
}
