// Global Application Context for WattWise AI
// Manages college-scoped Supabase entities, live simulated telemetry, settings, and classroom CRUD

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
  type ReactNode,
} from "react";
import type {
  Classroom,
  ClassroomFormInput,
  Alert,
  Recommendation,
  SummaryCardData,
  ChartData,
  AppSettings,
} from "@/types";
import { useAuth } from "@/hooks/useAuth";
import { classroomService } from "@/services/classroomService";
import { alertService } from "@/services/alertService";
import { recommendationService } from "@/services/recommendationService";
import { telemetrySimulator } from "@/services/telemetrySimulator";
import { computeSummaryCards } from "@/services/campusAnalyticsService";

const DEFAULT_SETTINGS: AppSettings = {
  notificationsEnabled: true,
  autoRefreshEnabled: true,
  refreshInterval: 5,
  devMode: true,
};

const EMPTY_CHART_DATA: ChartData = {
  dailyEnergy: [],
  powerDistribution: [],
  consumptionBreakdown: [],
};

interface AppContextType {
  classrooms: Classroom[];
  alerts: Alert[];
  recommendations: Recommendation[];
  summaryCards: SummaryCardData[];
  chartData: ChartData;
  settings: AppSettings;
  searchQuery: string;
  lastUpdated: Date;
  isLoading: boolean;
  isRefreshing: boolean;
  setSearchQuery: (query: string) => void;
  updateSettings: (newSettings: Partial<AppSettings>) => void;
  refreshData: () => void;
  reloadCollegeData: () => Promise<void>;
  addClassroom: (input: ClassroomFormInput) => Promise<Classroom>;
  updateClassroom: (classroomId: string, input: ClassroomFormInput) => Promise<Classroom>;
  deleteClassroom: (classroomId: string) => Promise<void>;
  markAlertRead: (alertId: string) => void;
  markAllAlertsRead: () => void;
  clearAllAlerts: () => void;
  toggleDevice: (roomId: string, device: "lightsOn" | "fansOn" | "acOn") => void;
  getClassroomById: (id: string) => Classroom | undefined;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

function deriveRoomStatus(
  currentPower: number,
  expectedPower: number,
  riskScore: number
): "normal" | "warning" | "high-usage" {
  if (riskScore > 75 || currentPower > expectedPower * 1.35) return "high-usage";
  if (riskScore > 40 || currentPower > expectedPower * 1.12) return "warning";
  return "normal";
}

export function AppProvider({ children }: { children: ReactNode }) {
  const { college, loading: authLoading } = useAuth();
  const collegeId = college?.id ?? null;

  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [summaryCards, setSummaryCards] = useState<SummaryCardData[]>(() =>
    computeSummaryCards([], 0)
  );
  const [chartData, setChartData] = useState<ChartData>(EMPTY_CHART_DATA);
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const classroomsRef = useRef<Classroom[]>([]);
  classroomsRef.current = classrooms;

  const [settings, setSettings] = useState<AppSettings>(() => {
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("wattwise-settings");
      if (stored) {
        try {
          return { ...DEFAULT_SETTINGS, ...JSON.parse(stored) };
        } catch (e) {
          console.error("Failed to parse stored settings:", e);
        }
      }
    }
    return DEFAULT_SETTINGS;
  });

  const syncDerivedInsights = useCallback(
    async (targetCollegeId: string, rooms: Classroom[]) => {
      const [nextAlerts, nextRecs] = await Promise.all([
        alertService.getAlerts(targetCollegeId, rooms),
        recommendationService.getRecommendations(targetCollegeId, rooms),
      ]);

      setAlerts(nextAlerts);
      setRecommendations(nextRecs);
      const unreadCount = nextAlerts.filter((a) => !a.isRead).length;
      setSummaryCards(computeSummaryCards(rooms, unreadCount));
      setChartData(telemetrySimulator.getChartTelemetry());
      setLastUpdated(new Date());
    },
    []
  );

  // Load persistent college-scoped data from Supabase whenever active college changes
  const reloadCollegeData = useCallback(async () => {
    if (authLoading) return;

    if (!collegeId) {
      telemetrySimulator.reset();
      setClassrooms([]);
      setAlerts([]);
      setRecommendations([]);
      setSummaryCards(computeSummaryCards([], 0));
      setChartData(EMPTY_CHART_DATA);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    try {
      const rooms = await classroomService.getClassrooms(collegeId);
      setClassrooms(rooms);
      await syncDerivedInsights(collegeId, rooms);
    } catch (err) {
      console.warn("⚠️ College data load exception:", err);
      setClassrooms([]);
      setAlerts([]);
      setRecommendations([]);
      setSummaryCards(computeSummaryCards([], 0));
      setChartData(EMPTY_CHART_DATA);
    } finally {
      setIsLoading(false);
    }
  }, [authLoading, collegeId, syncDerivedInsights]);

  useEffect(() => {
    reloadCollegeData();
  }, [reloadCollegeData]);

  // Step simulated telemetry only (does not mutate Supabase classroom definitions)
  const stepTelemetryData = useCallback(() => {
    const currentRooms = classroomsRef.current;
    if (!collegeId || currentRooms.length === 0) return;

    const metaList = currentRooms.map((r) => ({
      id: r.id,
      building: r.building,
      roomType: r.roomType,
      capacity: r.capacity,
      lightsCount: r.lightsCount,
      fansCount: r.fansCount,
      acCount: r.acCount,
      otherEquipment: r.otherEquipment,
      estimatedPowerCapacity: r.estimatedPowerCapacity,
      status: r.status,
    }));

    telemetrySimulator.stepTelemetry(metaList);
    const updatedTelemetryMap = telemetrySimulator.getAllTelemetry(metaList);
    const now = new Date();

    const updatedRoomsList: Classroom[] = currentRooms.map((room) => {
      const live = updatedTelemetryMap.get(room.id);
      if (!live) return room;

      const nextStatus = deriveRoomStatus(
        live.currentPower,
        live.expectedPower,
        live.riskScore
      );

      return {
        ...room,
        occupancy: live.occupancy,
        temperature: live.temperature,
        humidity: live.humidity,
        currentPower: live.currentPower,
        expectedPower: live.expectedPower,
        riskScore: live.riskScore,
        status: nextStatus,
      };
    });

    setClassrooms(updatedRoomsList);

    setAlerts((prevAlerts) => {
      const newAlerts: Alert[] = [];

      updatedRoomsList.forEach((room) => {
        const activeAlert = prevAlerts.find(
          (a) =>
            a.roomId === room.id &&
            !a.isRead &&
            (a.severity === "critical" || a.severity === "warning")
        );

        if (room.status === "high-usage" && !activeAlert) {
          newAlerts.push({
            id: `sim-alert-high-${room.id}-${Date.now()}`,
            collegeId,
            roomId: room.id,
            roomName: room.name,
            message: `${room.name} exceeded baseline (${room.currentPower} kW vs ${room.expectedPower} kW expected)`,
            severity: "critical",
            timestamp: now,
            isRead: false,
          });
        } else if (room.status === "warning" && !activeAlert) {
          if (room.temperature > 28.0) {
            newAlerts.push({
              id: `sim-alert-temp-${room.id}-${Date.now()}`,
              collegeId,
              roomId: room.id,
              roomName: room.name,
              message: `Temperature elevated (${room.temperature}°C) in ${room.name}`,
              severity: "warning",
              timestamp: now,
              isRead: false,
            });
          } else if (room.occupancy === 0 && (room.lightsOn || room.acOn)) {
            newAlerts.push({
              id: `sim-alert-empty-${room.id}-${Date.now()}`,
              collegeId,
              roomId: room.id,
              roomName: room.name,
              message: `Devices active in ${room.name} with 0 occupancy`,
              severity: "warning",
              timestamp: now,
              isRead: false,
            });
          }
        }
      });

      const validRoomIds = new Set(updatedRoomsList.map((r) => r.id));
      const autoResolved = prevAlerts
        .filter((a) => !a.roomId || validRoomIds.has(a.roomId))
        .map((alert) => {
          const currentRoom = updatedRoomsList.find((r) => r.id === alert.roomId);
          if (currentRoom && currentRoom.status === "normal" && alert.severity !== "info") {
            return { ...alert, isRead: true };
          }
          return alert;
        });

      const combined = [...newAlerts, ...autoResolved]
        .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
        .slice(0, 20);

      const unreadCount = combined.filter((a) => !a.isRead).length;
      setSummaryCards(computeSummaryCards(updatedRoomsList, unreadCount));

      return combined;
    });

    setChartData(telemetrySimulator.getChartTelemetry());
    recommendationService
      .getRecommendations(collegeId, updatedRoomsList)
      .then(setRecommendations)
      .catch(() => {});
    setLastUpdated(now);
  }, [collegeId]);

  const addClassroom = useCallback(
    async (input: ClassroomFormInput): Promise<Classroom> => {
      if (!collegeId) {
        throw new Error("No active institution found. Please complete onboarding.");
      }
      const created = await classroomService.createClassroom(collegeId, input);
      const nextRooms = [...classroomsRef.current, created].sort((a, b) =>
        a.name.localeCompare(b.name)
      );
      setClassrooms(nextRooms);
      await syncDerivedInsights(collegeId, nextRooms);
      return created;
    },
    [collegeId, syncDerivedInsights]
  );

  const updateClassroom = useCallback(
    async (classroomId: string, input: ClassroomFormInput): Promise<Classroom> => {
      if (!collegeId) {
        throw new Error("No active institution found.");
      }
      const updated = await classroomService.updateClassroom(classroomId, collegeId, input);
      const nextRooms = classroomsRef.current.map((r) =>
        r.id === updated.id ? updated : r
      );
      setClassrooms(nextRooms);
      await syncDerivedInsights(collegeId, nextRooms);
      return updated;
    },
    [collegeId, syncDerivedInsights]
  );

  const deleteClassroom = useCallback(
    async (classroomId: string): Promise<void> => {
      if (!collegeId) {
        throw new Error("No active institution found.");
      }
      await classroomService.deleteClassroom(classroomId, collegeId);
      const nextRooms = classroomsRef.current.filter((r) => r.id !== classroomId);
      setClassrooms(nextRooms);
      await syncDerivedInsights(collegeId, nextRooms);
    },
    [collegeId, syncDerivedInsights]
  );

  const updateSettings = useCallback((newSettings: Partial<AppSettings>) => {
    setSettings((prev) => {
      const updated = { ...prev, ...newSettings };
      localStorage.setItem("wattwise-settings", JSON.stringify(updated));
      return updated;
    });
  }, []);

  const refreshData = useCallback(() => {
    setIsRefreshing(true);
    stepTelemetryData();
    setTimeout(() => {
      setIsRefreshing(false);
    }, 350);
  }, [stepTelemetryData]);

  useEffect(() => {
    if (!settings.autoRefreshEnabled || !collegeId || classrooms.length === 0) return;

    const intervalMs = settings.refreshInterval * 1000;
    const timer = setInterval(() => {
      stepTelemetryData();
    }, intervalMs);

    return () => clearInterval(timer);
  }, [settings.autoRefreshEnabled, settings.refreshInterval, collegeId, classrooms.length, stepTelemetryData]);

  const markAlertRead = useCallback(
    (alertId: string) => {
      setAlerts((prev) => {
        const next = prev.map((a) => (a.id === alertId ? { ...a, isRead: true } : a));
        const unread = next.filter((a) => !a.isRead).length;
        setSummaryCards(computeSummaryCards(classroomsRef.current, unread));
        return next;
      });
      if (collegeId) {
        alertService.markAlertResolved(alertId, collegeId);
      }
    },
    [collegeId]
  );

  const markAllAlertsRead = useCallback(() => {
    setAlerts((prev) => prev.map((a) => ({ ...a, isRead: true })));
    if (collegeId) {
      alertService.markAllResolved(collegeId);
    }
    setSummaryCards(computeSummaryCards(classroomsRef.current, 0));
  }, [collegeId]);

  const clearAllAlerts = useCallback(() => {
    setAlerts([]);
    if (collegeId) {
      alertService.markAllResolved(collegeId);
    }
    setSummaryCards(computeSummaryCards(classroomsRef.current, 0));
  }, [collegeId]);

  const toggleDevice = useCallback(
    (roomId: string, device: "lightsOn" | "fansOn" | "acOn") => {
      const updatedTelemetry = telemetrySimulator.updateDeviceState(roomId, device);
      const nextRooms = classroomsRef.current.map((room) => {
        if (room.id === roomId) {
          return {
            ...room,
            [device]: updatedTelemetry[device],
            currentPower: updatedTelemetry.currentPower,
            riskScore: updatedTelemetry.riskScore,
            status: deriveRoomStatus(
              updatedTelemetry.currentPower,
              updatedTelemetry.expectedPower,
              updatedTelemetry.riskScore
            ),
          };
        }
        return room;
      });
      setClassrooms(nextRooms);
      setChartData(telemetrySimulator.getChartTelemetry());
      const unreadCount = alerts.filter((a) => !a.isRead).length;
      setSummaryCards(computeSummaryCards(nextRooms, unreadCount));
    },
    [alerts]
  );

  const getClassroomById = useCallback(
    (id: string) => classrooms.find((c) => c.id === id),
    [classrooms]
  );

  return (
    <AppContext.Provider
      value={{
        classrooms,
        alerts,
        recommendations,
        summaryCards,
        chartData,
        settings,
        searchQuery,
        lastUpdated,
        isLoading,
        isRefreshing,
        setSearchQuery,
        updateSettings,
        refreshData,
        reloadCollegeData,
        addClassroom,
        updateClassroom,
        deleteClassroom,
        markAlertRead,
        markAllAlertsRead,
        clearAllAlerts,
        toggleDevice,
        getClassroomById,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error("useApp must be used within an AppProvider");
  }
  return context;
}
