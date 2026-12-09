import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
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
  DataMode,
  DatasetSourceSummary,
  MeterMetadataSummary,
  EnergyReadingRecord,
  OccupancyLogRecord,
} from "@/types";
import type { DataSourceType, EnergyUnit, MeasurementType } from "@/types/database";
import { useAuth } from "@/hooks/useAuth";
import { classroomService } from "@/services/classroomService";
import {
  energyDataService,
  type CreateCampusMeterInput,
  type InsertManualReadingInput,
  type BatchReadingInsert,
} from "@/services/energyDataService";
import { occupancyService, type CreateOccupancyLogInput } from "@/services/occupancyService";
import {
  analyzeMeterReadings,
  type StatisticalAnalysisResult,
} from "@/services/statisticalAnalyticsService";
import { alertService, mapStatisticalAnomaliesToAlerts } from "@/services/alertService";
import { recommendationService } from "@/services/recommendationService";
import { computeSummaryCards } from "@/services/campusAnalyticsService";

const DEFAULT_SETTINGS: AppSettings = {
  notificationsEnabled: true,
  autoRefreshEnabled: false,
  refreshInterval: 30,
  devMode: false,
};

interface AppContextType {
  dataMode: DataMode;
  setDataMode: (mode: DataMode) => void;

  // Reference Dataset Mode (BDG1 historical verified non-residential buildings)
  referenceSources: DatasetSourceSummary[];
  referenceMeters: MeterMetadataSummary[];
  selectedReferenceMeterId: string | null;
  setSelectedReferenceMeterId: (id: string | null) => void;
  referenceReadings: EnergyReadingRecord[];
  referenceAnalysis: StatisticalAnalysisResult | null;
  isLoadingReference: boolean;

  // My Campus Mode (strictly college-owned meters, readings, and occupancy logs)
  classrooms: Classroom[];
  campusSources: DatasetSourceSummary[];
  campusMeters: MeterMetadataSummary[];
  selectedCampusMeterId: string | null;
  setSelectedCampusMeterId: (id: string | null) => void;
  campusReadings: EnergyReadingRecord[];
  campusOccupancyLogs: OccupancyLogRecord[];
  campusAnalysis: StatisticalAnalysisResult | null;

  // Active mode summary / navigation helpers
  activeAnalysis: StatisticalAnalysisResult | null;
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

  // Classroom CRUD
  addClassroom: (input: ClassroomFormInput) => Promise<Classroom>;
  updateClassroom: (classroomId: string, input: ClassroomFormInput) => Promise<Classroom>;
  deleteClassroom: (classroomId: string) => Promise<void>;

  // My Campus Meter, Reading, CSV Import & Occupancy Operations
  createCampusMeter: (input: CreateCampusMeterInput) => Promise<MeterMetadataSummary>;
  deleteCampusMeter: (meterId: string) => Promise<void>;
  insertManualReading: (input: InsertManualReadingInput) => Promise<EnergyReadingRecord>;
  importCampusReadingsBatch: (params: {
    sourceType: DataSourceType;
    sourceName: string;
    sourceReference: string;
    measurementType: MeasurementType;
    measurementUnit: EnergyUnit;
    rows: BatchReadingInsert[];
    notes?: string;
  }) => Promise<{ insertedCount: number; skippedDuplicatesCount: number }>;
  createOccupancyLog: (input: CreateOccupancyLogInput) => Promise<OccupancyLogRecord>;
  importOccupancyBatch: (rows: CreateOccupancyLogInput[]) => Promise<number>;
  deleteOccupancyLog: (logId: string) => Promise<void>;

  // Alerts & legacy device stub (deprecated for My Campus Mode)
  markAlertRead: (alertId: string) => void;
  markAllAlertsRead: () => void;
  clearAllAlerts: () => void;
  toggleDevice: (roomId: string, device: "lightsOn" | "fansOn" | "acOn") => void;
  getClassroomById: (id: string) => Classroom | undefined;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export function AppProvider({ children }: { children: ReactNode }) {
  const { user, college, loading: authLoading } = useAuth();
  const collegeId = college?.id ?? null;

  const [dataMode, setDataModeState] = useState<DataMode>(() => {
    if (typeof window !== "undefined") {
      const saved = sessionStorage.getItem("wattwise-data-mode");
      if (saved === "reference" || saved === "campus") return saved;
    }
    return "campus";
  });

  const setDataMode = useCallback((mode: DataMode) => {
    setDataModeState(mode);
    if (typeof window !== "undefined") {
      sessionStorage.setItem("wattwise-data-mode", mode);
    }
  }, []);

  // Reference Dataset state
  const [referenceSources, setReferenceSources] = useState<DatasetSourceSummary[]>([]);
  const [referenceMeters, setReferenceMeters] = useState<MeterMetadataSummary[]>([]);
  const [selectedReferenceMeterId, setSelectedReferenceMeterId] = useState<string | null>(null);
  const [referenceReadings, setReferenceReadings] = useState<EnergyReadingRecord[]>([]);
  const [isLoadingReference, setIsLoadingReference] = useState(false);

  // My Campus state
  const [rawClassrooms, setRawClassrooms] = useState<Classroom[]>([]);
  const [campusSources, setCampusSources] = useState<DatasetSourceSummary[]>([]);
  const [campusMeters, setCampusMeters] = useState<MeterMetadataSummary[]>([]);
  const [selectedCampusMeterId, setSelectedCampusMeterId] = useState<string | null>(null);
  const [campusReadings, setCampusReadings] = useState<EnergyReadingRecord[]>([]);
  const [campusOccupancyLogs, setCampusOccupancyLogs] = useState<OccupancyLogRecord[]>([]);
  const [dbAlerts, setDbAlerts] = useState<Alert[]>([]);
  const [dbRecommendations, setDbRecommendations] = useState<Recommendation[]>([]);

  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [dismissedAlertIds, setDismissedAlertIds] = useState<Record<string, boolean>>({});
  const [readAlertIds, setReadAlertIds] = useState<Record<string, boolean>>({});

  const [settings, setSettings] = useState<AppSettings>(() => {
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("wattwise-settings");
      if (stored) {
        try {
          return { ...DEFAULT_SETTINGS, ...JSON.parse(stored) };
        } catch {
          return DEFAULT_SETTINGS;
        }
      }
    }
    return DEFAULT_SETTINGS;
  });

  const loadSeqRef = useRef(0);

  // Load Reference Dataset metadata when authenticated
  const loadReferenceCatalog = useCallback(async () => {
    if (!user) {
      setReferenceSources([]);
      setReferenceMeters([]);
      setSelectedReferenceMeterId(null);
      setReferenceReadings([]);
      return;
    }
    try {
      const [sources, meters] = await Promise.all([
        energyDataService.getReferenceSources(),
        energyDataService.getReferenceMeters(),
      ]);
      setReferenceSources(sources);
      setReferenceMeters(meters);
      setSelectedReferenceMeterId((prev) =>
        prev && meters.some((m) => m.id === prev) ? prev : meters[0]?.id ?? null
      );
    } catch (err) {
      console.warn("⚠️ Could not load reference dataset catalog:", err);
    }
  }, [user]);

  useEffect(() => {
    if (!authLoading) {
      loadReferenceCatalog();
    }
  }, [authLoading, loadReferenceCatalog]);

  // Load verified hourly readings for the selected Reference Dataset building
  useEffect(() => {
    if (!user || !selectedReferenceMeterId) {
      setReferenceReadings([]);
      return;
    }
    let cancelled = false;
    setIsLoadingReference(true);
    energyDataService
      .getReadingsForMeter(selectedReferenceMeterId, { maxRows: 9000, ascending: true })
      .then((rows) => {
        if (!cancelled) setReferenceReadings(rows);
      })
      .catch((err) => {
        console.warn("⚠️ Failed to fetch reference meter readings:", err);
        if (!cancelled) setReferenceReadings([]);
      })
      .finally(() => {
        if (!cancelled) setIsLoadingReference(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user, selectedReferenceMeterId]);

  // Load strictly college-scoped My Campus workspace data
  const loadCollegeWorkspace = useCallback(async () => {
    const seq = ++loadSeqRef.current;

    if (!collegeId) {
      setRawClassrooms([]);
      setCampusSources([]);
      setCampusMeters([]);
      setSelectedCampusMeterId(null);
      setCampusReadings([]);
      setCampusOccupancyLogs([]);
      setDbAlerts([]);
      setDbRecommendations([]);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    try {
      const [rooms, sources, meters, readings, occLogs, fetchedAlerts] = await Promise.all([
        classroomService.getClassrooms(collegeId),
        energyDataService.getCampusSources(collegeId),
        energyDataService.getCampusMeters(collegeId),
        energyDataService.getCampusReadings(collegeId, 5000),
        occupancyService.getOccupancyLogs(collegeId),
        alertService.getAlerts(collegeId),
      ]);

      if (seq !== loadSeqRef.current) return;

      setRawClassrooms(rooms);
      setCampusSources(sources);
      setCampusMeters(meters);
      setSelectedCampusMeterId((prev) =>
        prev && meters.some((m) => m.id === prev) ? prev : meters[0]?.id ?? null
      );
      setCampusReadings(readings);
      setCampusOccupancyLogs(occLogs);
      setDbAlerts(fetchedAlerts);
      setLastUpdated(new Date());
    } catch (err) {
      console.error("❌ Failed to load college workspace:", err);
    } finally {
      if (seq === loadSeqRef.current) {
        setIsLoading(false);
      }
    }
  }, [collegeId]);

  useEffect(() => {
    if (!authLoading) {
      loadCollegeWorkspace();
    }
  }, [authLoading, loadCollegeWorkspace]);

  // Enrich My Campus classrooms ONLY from real measured readings & logged occupancy (no fake simulator values)
  const classrooms = useMemo<Classroom[]>(() => {
    const nowMs = Date.now();
    return rawClassrooms.map((room) => {
      const roomReadings = campusReadings
        .filter((r) => r.classroomId === room.id)
        .sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));

      const latest = roomReadings[0] || null;
      const roomOccLogs = campusOccupancyLogs.filter((o) => o.classroomId === room.id);
      const activeOrLatestOcc =
        roomOccLogs.find((o) => {
          const s = Date.parse(o.intervalStart);
          const e = Date.parse(o.intervalEnd);
          return nowMs >= s && nowMs <= e;
        }) ||
        roomOccLogs[0] ||
        null;

      return {
        ...room,
        hasMeterData: Boolean(latest),
        latestReadingValue: latest ? latest.value : null,
        latestReadingUnit: latest ? latest.unit : null,
        latestMeasurementType: latest ? latest.measurementType : null,
        latestReadingAt: latest ? latest.timestamp : null,
        currentPower: latest ? latest.value : 0,
        hasOccupancyData: Boolean(activeOrLatestOcc),
        occupancy: activeOrLatestOcc ? activeOrLatestOcc.occupantsCount : 0,
        isSimulated: false,
      };
    });
  }, [rawClassrooms, campusReadings, campusOccupancyLogs]);

  // Run statistical Median + IQR analysis for Reference Dataset building
  const referenceAnalysis = useMemo<StatisticalAnalysisResult | null>(() => {
    const meter = referenceMeters.find((m) => m.id === selectedReferenceMeterId);
    if (!meter) return null;
    // Reference BDG dataset has no hourly occupancy logs; pass empty array cleanly
    return analyzeMeterReadings(meter, referenceReadings, []);
  }, [referenceMeters, selectedReferenceMeterId, referenceReadings]);

  // Run statistical Median + IQR analysis for selected My Campus meter
  const campusAnalysis = useMemo<StatisticalAnalysisResult | null>(() => {
    const meter = campusMeters.find((m) => m.id === selectedCampusMeterId);
    if (!meter) return null;
    const meterReadings = campusReadings.filter((r) => r.meterId === meter.id);
    const matchingOcc = meter.classroomId
      ? campusOccupancyLogs.filter((o) => o.classroomId === meter.classroomId)
      : campusOccupancyLogs;
    return analyzeMeterReadings(meter, meterReadings, matchingOcc);
  }, [campusMeters, selectedCampusMeterId, campusReadings, campusOccupancyLogs]);

  const activeAnalysis = dataMode === "reference" ? referenceAnalysis : campusAnalysis;

  // Fetch saved DB recommendations cleanly when classrooms or activeAnalysis updates
  useEffect(() => {
    let cancelled = false;
    recommendationService
      .getRecommendations(
        dataMode === "campus" ? collegeId : null,
        dataMode === "campus" ? classrooms : [],
        activeAnalysis
      )
      .then((recs) => {
        if (!cancelled) setDbRecommendations(recs);
      });
    return () => {
      cancelled = true;
    };
  }, [dataMode, collegeId, classrooms, activeAnalysis]);

  const alerts = useMemo<Alert[]>(() => {
    const statAlerts = activeAnalysis
      ? mapStatisticalAnomaliesToAlerts(
          activeAnalysis.anomalies,
          dataMode === "campus" ? collegeId : null
        )
      : [];
    const combined = dataMode === "campus" ? [...statAlerts, ...dbAlerts] : statAlerts;
    return combined
      .filter((a) => !dismissedAlertIds[a.id])
      .map((a) => (readAlertIds[a.id] ? { ...a, isRead: true } : a));
  }, [activeAnalysis, dbAlerts, dataMode, collegeId, dismissedAlertIds, readAlertIds]);

  const recommendations = dbRecommendations;

  const summaryCards = useMemo(() => {
    const unreadCount = alerts.filter((a) => !a.isRead).length;
    return computeSummaryCards(classrooms, unreadCount, activeAnalysis);
  }, [classrooms, alerts, activeAnalysis]);

  const chartData = useMemo<ChartData>(() => {
    if (!activeAnalysis || activeAnalysis.baselineByHour.length === 0) {
      return { dailyEnergy: [], powerDistribution: [], consumptionBreakdown: [] };
    }
    return {
      dailyEnergy: activeAnalysis.baselineByHour.map((b) => ({
        hour: b.hourLabel,
        actual: b.median,
        predicted: b.upperFence,
      })),
      powerDistribution: [],
      consumptionBreakdown: [],
    };
  }, [activeAnalysis]);

  const reloadCollegeData = useCallback(async () => {
    await loadCollegeWorkspace();
  }, [loadCollegeWorkspace]);

  const refreshData = useCallback(() => {
    setIsRefreshing(true);
    Promise.all([
      loadCollegeWorkspace(),
      selectedReferenceMeterId
        ? energyDataService
            .getReadingsForMeter(selectedReferenceMeterId, { maxRows: 9000, ascending: true })
            .then((rows) => setReferenceReadings(rows))
        : Promise.resolve(),
    ]).finally(() => {
      setIsRefreshing(false);
      setLastUpdated(new Date());
    });
  }, [loadCollegeWorkspace, selectedReferenceMeterId]);

  const addClassroom = useCallback(
    async (input: ClassroomFormInput): Promise<Classroom> => {
      if (!collegeId) throw new Error("No active institution found.");
      const created = await classroomService.createClassroom(collegeId, input);
      setRawClassrooms((prev) => [...prev, created]);
      return created;
    },
    [collegeId]
  );

  const updateClassroom = useCallback(
    async (classroomId: string, input: ClassroomFormInput): Promise<Classroom> => {
      if (!collegeId) throw new Error("No active institution found.");
      const updated = await classroomService.updateClassroom(classroomId, collegeId, input);
      setRawClassrooms((prev) => prev.map((r) => (r.id === classroomId ? updated : r)));
      return updated;
    },
    [collegeId]
  );

  const deleteClassroom = useCallback(
    async (classroomId: string): Promise<void> => {
      if (!collegeId) throw new Error("No active institution found.");
      await classroomService.deleteClassroom(classroomId, collegeId);
      setRawClassrooms((prev) => prev.filter((r) => r.id !== classroomId));
    },
    [collegeId]
  );

  const createCampusMeter = useCallback(
    async (input: CreateCampusMeterInput): Promise<MeterMetadataSummary> => {
      if (!collegeId) throw new Error("No active institution found.");
      const created = await energyDataService.createCampusMeter(collegeId, input);
      setCampusMeters((prev) => [...prev, created]);
      setSelectedCampusMeterId(created.id);
      return created;
    },
    [collegeId]
  );

  const deleteCampusMeter = useCallback(
    async (meterId: string): Promise<void> => {
      if (!collegeId) throw new Error("No active institution found.");
      await energyDataService.deleteCampusMeter(meterId, collegeId);
      setCampusMeters((prev) => {
        const next = prev.filter((m) => m.id !== meterId);
        if (selectedCampusMeterId === meterId) {
          setSelectedCampusMeterId(next[0]?.id ?? null);
        }
        return next;
      });
      setCampusReadings((prev) => prev.filter((r) => r.meterId !== meterId));
    },
    [collegeId, selectedCampusMeterId]
  );

  const insertManualReading = useCallback(
    async (input: InsertManualReadingInput): Promise<EnergyReadingRecord> => {
      if (!collegeId || !user?.id) throw new Error("No authenticated campus session.");
      const created = await energyDataService.insertManualReading(collegeId, user.id, input);
      await loadCollegeWorkspace();
      return created;
    },
    [collegeId, user?.id, loadCollegeWorkspace]
  );

  const importCampusReadingsBatch = useCallback(
    async (params: {
      sourceType: DataSourceType;
      sourceName: string;
      sourceReference: string;
      measurementType: MeasurementType;
      measurementUnit: EnergyUnit;
      rows: BatchReadingInsert[];
      notes?: string;
    }) => {
      if (!collegeId || !user?.id) throw new Error("No authenticated campus session.");
      const result = await energyDataService.insertImportedReadingsBatch(
        collegeId,
        user.id,
        params
      );
      await loadCollegeWorkspace();
      return result;
    },
    [collegeId, user?.id, loadCollegeWorkspace]
  );

  const createOccupancyLog = useCallback(
    async (input: CreateOccupancyLogInput): Promise<OccupancyLogRecord> => {
      if (!collegeId || !user?.id) throw new Error("No authenticated campus session.");
      const created = await occupancyService.createOccupancyLog(collegeId, user.id, input);
      setCampusOccupancyLogs((prev) => [created, ...prev]);
      return created;
    },
    [collegeId, user?.id]
  );

  const importOccupancyBatch = useCallback(
    async (rows: CreateOccupancyLogInput[]): Promise<number> => {
      if (!collegeId || !user?.id) throw new Error("No authenticated campus session.");
      const count = await occupancyService.createOccupancyBatch(collegeId, user.id, rows);
      await loadCollegeWorkspace();
      return count;
    },
    [collegeId, user?.id, loadCollegeWorkspace]
  );

  const deleteOccupancyLog = useCallback(
    async (logId: string): Promise<void> => {
      if (!collegeId) throw new Error("No active institution found.");
      await occupancyService.deleteOccupancyLog(logId, collegeId);
      setCampusOccupancyLogs((prev) => prev.filter((l) => l.id !== logId));
    },
    [collegeId]
  );

  const updateSettings = useCallback((newSettings: Partial<AppSettings>) => {
    setSettings((prev) => {
      const updated = { ...prev, ...newSettings };
      localStorage.setItem("wattwise-settings", JSON.stringify(updated));
      return updated;
    });
  }, []);

  const markAlertRead = useCallback(
    (alertId: string) => {
      setReadAlertIds((prev) => ({ ...prev, [alertId]: true }));
      if (collegeId) {
        alertService.markAlertResolved(alertId, collegeId);
      }
    },
    [collegeId]
  );

  const markAllAlertsRead = useCallback(() => {
    const map: Record<string, boolean> = {};
    alerts.forEach((a) => {
      map[a.id] = true;
    });
    setReadAlertIds((prev) => ({ ...prev, ...map }));
    if (collegeId) {
      alertService.markAllResolved(collegeId);
    }
  }, [alerts, collegeId]);

  const clearAllAlerts = useCallback(() => {
    const map: Record<string, boolean> = {};
    alerts.forEach((a) => {
      map[a.id] = true;
    });
    setDismissedAlertIds((prev) => ({ ...prev, ...map }));
    if (collegeId) {
      alertService.markAllResolved(collegeId);
    }
  }, [alerts, collegeId]);

  // Deprecated simulator stub kept only for interface safety; never modifies real campus metrics
  const toggleDevice = useCallback((_roomId: string, _device: "lightsOn" | "fansOn" | "acOn") => {
    console.warn("Hardware actuator toggle is unavailable: physical ESP32 relays are not connected.");
  }, []);

  const getClassroomById = useCallback(
    (id: string) => classrooms.find((c) => c.id === id),
    [classrooms]
  );

  return (
    <AppContext.Provider
      value={{
        dataMode,
        setDataMode,
        referenceSources,
        referenceMeters,
        selectedReferenceMeterId,
        setSelectedReferenceMeterId,
        referenceReadings,
        referenceAnalysis,
        isLoadingReference,
        classrooms,
        campusSources,
        campusMeters,
        selectedCampusMeterId,
        setSelectedCampusMeterId,
        campusReadings,
        campusOccupancyLogs,
        campusAnalysis,
        activeAnalysis,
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
        createCampusMeter,
        deleteCampusMeter,
        insertManualReading,
        importCampusReadingsBatch,
        createOccupancyLog,
        importOccupancyBatch,
        deleteOccupancyLog,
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
