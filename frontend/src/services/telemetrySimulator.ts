// Telemetry Simulator Engine for WattWise AI
// Provides a reusable, stateful telemetry simulation service with realistic gradual drift.
// Strictly separated from future ESP32 / MQTT / REST hardware providers via TelemetryProvider.
// IMPORTANT: All data produced by SimulatorProvider is explicitly tagged as simulated (source: "simulated").

import type { ChartData } from "@/types";
import type { RoomType } from "@/types/database";

export type TelemetrySource = "simulated" | "esp32_hardware";

export interface RoomTelemetryMeta {
  id: string;
  building?: string;
  roomType?: RoomType;
  capacity?: number;
  lightsCount?: number;
  fansCount?: number;
  acCount?: number;
  otherEquipment?: string | null;
  estimatedPowerCapacity?: number | null;
  status?: string;
}

export interface RoomTelemetry {
  roomId: string;
  occupancy: number;
  temperature: number;
  humidity: number;
  lightsOn: boolean;
  fansOn: boolean;
  acOn: boolean;
  currentPower: number;
  expectedPower: number;
  riskScore: number;
  isSimulated: boolean;
  source: TelemetrySource;
}

export interface TelemetryMetrics {
  todayEnergy: number; // in kWh
  carbonSaved: number; // in kg CO2
  aiHealthScore: number; // percentage
  activeAlertsCount: number;
}

export interface TelemetryProvider {
  readonly isSimulated: boolean;
  readonly source: TelemetrySource;
  /** Get live telemetry for a specific classroom */
  getRoomTelemetry(roomId: string, dbMeta?: RoomTelemetryMeta): RoomTelemetry;
  /** Sync updated classroom metadata (e.g., after edit) without resetting whole campus */
  syncRoomMeta(dbMeta: RoomTelemetryMeta): void;
  /** Remove a deleted classroom from telemetry state */
  removeRoom(roomId: string): void;
  /** Clear all telemetry state (e.g., on user sign-out or college switch) */
  reset(): void;
  /** Get telemetry map for all classrooms */
  getAllTelemetry(dbRooms?: RoomTelemetryMeta[]): Map<string, RoomTelemetry>;
  /** Step the simulation forward realistically (gradual evolution) */
  stepTelemetry(dbRooms?: RoomTelemetryMeta[]): void;
  /** Get overall metrics summary (Energy, Carbon, AI Health) */
  getSummaryMetrics(): TelemetryMetrics;
  /** Get chart telemetry history */
  getChartTelemetry(dbRooms?: RoomTelemetryMeta[]): ChartData;
  /** Update device states (lights/fans/ac) for a room */
  updateDeviceState(roomId: string, device: "lightsOn" | "fansOn" | "acOn", newState?: boolean): RoomTelemetry;
}

const ZONE_PALETTE = [
  "hsl(142, 55%, 42%)",
  "hsl(80, 75%, 50%)",
  "hsl(200, 70%, 50%)",
  "hsl(280, 60%, 55%)",
  "hsl(30, 80%, 55%)",
  "hsl(350, 65%, 55%)",
  "hsl(175, 60%, 42%)",
];

function round1Decimal(val: number): number {
  return Math.round(val * 10) / 10;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  }
  return hash;
}

export function computeExpectedPower(meta?: RoomTelemetryMeta): number {
  if (!meta) return 1.5;
  const lights = Math.max(0, meta.lightsCount ?? 4);
  const fans = Math.max(0, meta.fansCount ?? 4);
  const acs = Math.max(0, meta.acCount ?? 0);
  const hasOther = Boolean(meta.otherEquipment && meta.otherEquipment.trim().length > 0);
  const typeBase =
    meta.roomType === "Laboratory"
      ? 0.9
      : meta.roomType === "Seminar Hall"
      ? 0.45
      : meta.roomType === "Other"
      ? 0.25
      : 0.2;
  const equipmentLoad = lights * 0.04 + fans * 0.075 + acs * 1.4 + (hasOther ? 0.45 : 0) + typeBase;

  if (meta.estimatedPowerCapacity && meta.estimatedPowerCapacity > 0) {
    return round1Decimal(Math.max(0.3, meta.estimatedPowerCapacity * 0.72));
  }

  return round1Decimal(Math.max(0.4, equipmentLoad));
}

export class SimulatorProvider implements TelemetryProvider {
  public readonly isSimulated = true;
  public readonly source: TelemetrySource = "simulated";

  private roomStates: Map<string, RoomTelemetry> = new Map();
  private roomMetas: Map<string, RoomTelemetryMeta> = new Map();
  private todayEnergyAccumulator = 0;
  private carbonSavedAccumulator = 0;
  private aiHealthScore = 95;
  private chartDataCache: ChartData = {
    dailyEnergy: [],
    powerDistribution: [],
    consumptionBreakdown: [],
  };

  private createInitialRoomTelemetry(roomId: string, dbMeta?: RoomTelemetryMeta): RoomTelemetry {
    const seed = hashString(roomId);
    const capacity = Math.max(1, dbMeta?.capacity || 40);
    const status = dbMeta?.status || "normal";
    const expectedPower = computeExpectedPower(dbMeta);

    const isHigh = status === "high-usage";
    const isWarn = status === "warning";

    const occRatio = isHigh
      ? 0.75 + (seed % 20) / 100
      : isWarn
      ? 0.35 + (seed % 30) / 100
      : 0.45 + (seed % 35) / 100;
    const occupancy = Math.min(capacity, Math.max(0, Math.round(capacity * occRatio)));

    const lightsCount = dbMeta?.lightsCount ?? 4;
    const fansCount = dbMeta?.fansCount ?? 4;
    const acCount = dbMeta?.acCount ?? 0;

    const lightsOn = lightsCount > 0;
    const fansOn = fansCount > 0 && (occupancy > 0 || isWarn || isHigh);
    const acOn = acCount > 0 && (occupancy > 0 || isHigh);

    const variation = 0.92 + ((seed % 17) / 100);
    const currentPower = isHigh
      ? round1Decimal(expectedPower * 1.42)
      : isWarn
      ? round1Decimal(expectedPower * 1.18)
      : round1Decimal(expectedPower * 0.84 * variation);

    const temperature = isHigh
      ? round1Decimal(28.5 + (seed % 15) / 10)
      : isWarn
      ? round1Decimal(26.8 + (seed % 12) / 10)
      : round1Decimal(23.5 + (seed % 18) / 10);

    const humidity = isHigh ? 64 + (seed % 8) : isWarn ? 55 + (seed % 8) : 45 + (seed % 10);
    const riskScore = isHigh ? 78 + (seed % 12) : isWarn ? 48 + (seed % 12) : 14 + (seed % 14);

    return {
      roomId,
      occupancy,
      temperature,
      humidity,
      lightsOn,
      fansOn,
      acOn,
      currentPower: Math.max(0.1, currentPower),
      expectedPower,
      riskScore,
      isSimulated: true,
      source: "simulated",
    };
  }

  public getRoomTelemetry(roomId: string, dbMeta?: RoomTelemetryMeta): RoomTelemetry {
    if (dbMeta) {
      this.roomMetas.set(roomId, dbMeta);
    }
    if (!this.roomStates.has(roomId)) {
      const initial = this.createInitialRoomTelemetry(roomId, dbMeta);
      this.roomStates.set(roomId, initial);
    }
    return this.roomStates.get(roomId)!;
  }

  public syncRoomMeta(dbMeta: RoomTelemetryMeta): void {
    this.roomMetas.set(dbMeta.id, dbMeta);
    const existing = this.roomStates.get(dbMeta.id);
    if (!existing) {
      this.roomStates.set(dbMeta.id, this.createInitialRoomTelemetry(dbMeta.id, dbMeta));
      return;
    }

    const expectedPower = computeExpectedPower(dbMeta);
    const maxCap = Math.max(1, dbMeta.capacity || 40);
    const clampedOcc = Math.min(existing.occupancy, maxCap);
    const acOn = (dbMeta.acCount ?? 0) > 0 ? existing.acOn : false;
    const lightsOn = (dbMeta.lightsCount ?? 0) > 0 ? existing.lightsOn : false;
    const fansOn = (dbMeta.fansCount ?? 0) > 0 ? existing.fansOn : false;

    const currentPower = round1Decimal(clamp(existing.currentPower, 0.1, expectedPower * 1.85));

    this.roomStates.set(dbMeta.id, {
      ...existing,
      occupancy: clampedOcc,
      lightsOn,
      fansOn,
      acOn,
      expectedPower,
      currentPower,
    });
  }

  public removeRoom(roomId: string): void {
    this.roomStates.delete(roomId);
    this.roomMetas.delete(roomId);
    this.recomputeAggregates();
  }

  public reset(): void {
    this.roomStates.clear();
    this.roomMetas.clear();
    this.todayEnergyAccumulator = 0;
    this.carbonSavedAccumulator = 0;
    this.aiHealthScore = 95;
    this.chartDataCache = {
      dailyEnergy: [],
      powerDistribution: [],
      consumptionBreakdown: [],
    };
  }

  public getAllTelemetry(dbRooms?: RoomTelemetryMeta[]): Map<string, RoomTelemetry> {
    if (dbRooms) {
      const activeIds = new Set(dbRooms.map((r) => r.id));
      for (const existingId of Array.from(this.roomStates.keys())) {
        if (!activeIds.has(existingId)) {
          this.roomStates.delete(existingId);
          this.roomMetas.delete(existingId);
        }
      }

      for (const room of dbRooms) {
        this.roomMetas.set(room.id, room);
        if (!this.roomStates.has(room.id)) {
          this.roomStates.set(room.id, this.createInitialRoomTelemetry(room.id, room));
        }
      }

      this.recomputeAggregates(dbRooms);
    }

    return new Map(this.roomStates);
  }

  private recomputeAggregates(dbRooms?: RoomTelemetryMeta[]): void {
    const metas = dbRooms ?? Array.from(this.roomMetas.values());
    if (metas.length === 0 || this.roomStates.size === 0) {
      this.todayEnergyAccumulator = 0;
      this.carbonSavedAccumulator = 0;
      this.aiHealthScore = 100;
      this.chartDataCache = {
        dailyEnergy: [],
        powerDistribution: [],
        consumptionBreakdown: [],
      };
      return;
    }

    let totalPower = 0;
    let totalExpected = 0;
    let lightingLoad = 0;
    let acLoad = 0;
    let fansLoad = 0;
    let equipLoad = 0;
    let otherLoad = 0;
    let highRiskCount = 0;

    const buildingMap = new Map<string, number>();

    metas.forEach((meta) => {
      const t = this.roomStates.get(meta.id);
      if (!t) return;
      totalPower += t.currentPower;
      totalExpected += t.expectedPower;
      if (t.riskScore > 70) highRiskCount += 1;

      const zone = (meta.building || "Main Building").trim() || "Main Building";
      buildingMap.set(zone, round1Decimal((buildingMap.get(zone) || 0) + t.currentPower));

      const lCount = meta.lightsCount ?? 4;
      const fCount = meta.fansCount ?? 4;
      const aCount = meta.acCount ?? 0;
      lightingLoad += t.lightsOn ? lCount * 0.04 : 0.02;
      fansLoad += t.fansOn ? fCount * 0.075 : 0.02;
      acLoad += t.acOn ? aCount * 1.4 : 0;
      equipLoad += meta.roomType === "Laboratory" ? 0.85 : meta.otherEquipment?.trim() ? 0.45 : 0.15;
      otherLoad += 0.1;
    });

    if (this.todayEnergyAccumulator === 0) {
      // Seed realistic today-to-date energy proportional to current active hours
      const currentHour = Math.max(1, new Date().getHours());
      const activeHours = Math.min(10, Math.max(2, currentHour - 7));
      this.todayEnergyAccumulator = round1Decimal(totalPower * activeHours * 0.78);
      this.carbonSavedAccumulator = round1Decimal(
        Math.max(0.4, (totalExpected * activeHours * 0.9 - this.todayEnergyAccumulator) * 0.82)
      );
      if (this.carbonSavedAccumulator <= 0) {
        this.carbonSavedAccumulator = round1Decimal(totalExpected * 0.65);
      }
    }

    const healthyRatio = (metas.length - highRiskCount) / metas.length;
    this.aiHealthScore = clamp(Math.round(86 + healthyRatio * 12), 82, 98);

    // 24h Daily energy curve derived from actual college expected & current power
    const nowHour = new Date().getHours();
    const dailyEnergy = Array.from({ length: 24 }, (_, i) => {
      const hour = `${String(i).padStart(2, "0")}:00`;
      const dayFactor = i >= 8 && i <= 17 ? 0.85 + Math.sin(((i - 8) / 9) * Math.PI) * 0.25 : 0.22;
      const predicted = round1Decimal(Math.max(0.2, totalExpected * dayFactor));
      const actual =
        i === nowHour
          ? round1Decimal(totalPower)
          : round1Decimal(Math.max(0.2, predicted * (0.9 + ((i % 4) - 1.5) * 0.06)));
      return { hour, actual, predicted };
    });

    const powerDistribution = Array.from(buildingMap.entries()).map(([zone, power], idx) => ({
      zone,
      power: round1Decimal(power),
      fill: ZONE_PALETTE[idx % ZONE_PALETTE.length],
    }));

    const totalCategoryLoad = Math.max(0.1, lightingLoad + acLoad + fansLoad + equipLoad + otherLoad);
    const toPct = (v: number) => Math.max(1, Math.round((v / totalCategoryLoad) * 100));

    const consumptionBreakdown = [
      { name: "Lighting", value: toPct(lightingLoad), fill: "hsl(45, 90%, 55%)" },
      ...(acLoad > 0 ? [{ name: "HVAC / AC", value: toPct(acLoad), fill: "hsl(200, 70%, 50%)" }] : []),
      { name: "Equipment", value: toPct(equipLoad), fill: "hsl(280, 60%, 55%)" },
      { name: "Fans", value: toPct(fansLoad), fill: "hsl(142, 55%, 42%)" },
      { name: "Other", value: toPct(otherLoad), fill: "hsl(0, 0%, 55%)" },
    ];

    this.chartDataCache = {
      dailyEnergy,
      powerDistribution,
      consumptionBreakdown,
    };
  }

  public stepTelemetry(dbRooms?: RoomTelemetryMeta[]): void {
    this.getAllTelemetry(dbRooms);

    if (this.roomStates.size === 0) {
      this.recomputeAggregates(dbRooms);
      return;
    }

    let totalPower = 0;

    this.roomStates.forEach((telemetry, roomId) => {
      const meta = this.roomMetas.get(roomId);
      const maxCap = Math.max(1, meta?.capacity || 40);
      const lightsCount = meta?.lightsCount ?? 4;
      const fansCount = meta?.fansCount ?? 4;
      const acCount = meta?.acCount ?? 0;

      const tempDelta = round1Decimal((Math.random() - 0.48) * 0.4);
      const newTemp = round1Decimal(clamp(telemetry.temperature + tempDelta, 21.0, 32.5));

      const humDelta = round1Decimal((Math.random() - 0.48) * 1.0);
      const newHum = round1Decimal(clamp(telemetry.humidity + humDelta, 35.0, 78.0));

      const occDelta = Math.floor((Math.random() - 0.47) * 3);
      const newOcc = Math.max(0, Math.min(maxCap, telemetry.occupancy + occDelta));

      const isSpike = Math.random() < 0.06;
      const isCoolingDown = Math.random() < 0.12;

      const lightsLoad = telemetry.lightsOn ? lightsCount * 0.04 : 0.02;
      const fansLoad = telemetry.fansOn ? fansCount * 0.075 : 0.02;
      const acLoad = telemetry.acOn && acCount > 0 ? acCount * 1.35 : 0;
      const occLoad = (newOcc / maxCap) * Math.max(0.35, telemetry.expectedPower * 0.25);
      const baseEquip = meta?.roomType === "Laboratory" ? 0.7 : meta?.otherEquipment?.trim() ? 0.35 : 0.15;

      const spikeFactor = isSpike ? 1.38 : isCoolingDown ? 0.88 : 1.0;
      const noise = (Math.random() - 0.48) * 0.12;

      const rawPower = (lightsLoad + fansLoad + acLoad + occLoad + baseEquip + noise) * spikeFactor;
      const newPower = round1Decimal(clamp(rawPower, 0.1, telemetry.expectedPower * 1.85));

      const overratio = newPower / Math.max(0.2, telemetry.expectedPower);
      const rawRisk = Math.round(
        (overratio > 1.35 ? 65 : overratio > 1.15 ? 40 : 12) +
          (newTemp > 28.2 ? 20 : 0) +
          (newOcc === 0 && (telemetry.lightsOn || telemetry.acOn) ? 18 : 0)
      );
      const newRisk = Math.max(5, Math.min(95, rawRisk));

      this.roomStates.set(roomId, {
        ...telemetry,
        occupancy: newOcc,
        temperature: newTemp,
        humidity: newHum,
        currentPower: newPower,
        riskScore: newRisk,
        isSimulated: true,
        source: "simulated",
      });

      totalPower += newPower;
    });

    this.todayEnergyAccumulator = round1Decimal(this.todayEnergyAccumulator + totalPower * 0.02);
    this.carbonSavedAccumulator = round1Decimal(this.carbonSavedAccumulator + 0.015);
    this.recomputeAggregates(dbRooms);
  }

  public getSummaryMetrics(): TelemetryMetrics {
    let activeAlerts = 0;
    this.roomStates.forEach((room) => {
      if (room.riskScore > 40 || room.currentPower > room.expectedPower * 1.15) {
        activeAlerts += 1;
      }
    });

    return {
      todayEnergy: round1Decimal(this.todayEnergyAccumulator),
      carbonSaved: round1Decimal(this.carbonSavedAccumulator),
      aiHealthScore: this.aiHealthScore,
      activeAlertsCount: activeAlerts,
    };
  }

  public getChartTelemetry(dbRooms?: RoomTelemetryMeta[]): ChartData {
    if (dbRooms && dbRooms.length > 0 && this.chartDataCache.dailyEnergy.length === 0) {
      this.getAllTelemetry(dbRooms);
    }
    return this.chartDataCache;
  }

  public updateDeviceState(
    roomId: string,
    device: "lightsOn" | "fansOn" | "acOn",
    newState?: boolean
  ): RoomTelemetry {
    const meta = this.roomMetas.get(roomId);
    const room = this.getRoomTelemetry(roomId, meta);
    const updatedState = newState !== undefined ? newState : !room[device];

    const lightsDelta = (meta?.lightsCount ?? 4) * 0.04;
    const fansDelta = (meta?.fansCount ?? 4) * 0.075;
    const acDelta = Math.max(1, meta?.acCount ?? 1) * 1.4;

    const deltaMagnitude =
      device === "lightsOn" ? lightsDelta : device === "fansOn" ? fansDelta : acDelta;
    const powerDelta = updatedState ? deltaMagnitude : -deltaMagnitude;

    const newPower = round1Decimal(Math.max(0.1, room.currentPower + powerDelta));
    const overratio = newPower / Math.max(0.2, room.expectedPower);
    const riskScore = Math.max(
      5,
      Math.min(
        95,
        Math.round(
          (overratio > 1.35 ? 65 : overratio > 1.15 ? 40 : 12) +
            (room.temperature > 28.2 ? 20 : 0) +
            (room.occupancy === 0 && (device === "lightsOn" ? updatedState : room.lightsOn) ? 15 : 0)
        )
      )
    );

    const updatedRoom: RoomTelemetry = {
      ...room,
      [device]: updatedState,
      currentPower: newPower,
      riskScore,
    };

    this.roomStates.set(roomId, updatedRoom);
    this.recomputeAggregates();
    return updatedRoom;
  }
}

// Export singleton instance of the Telemetry Simulator Provider
export const telemetrySimulator: TelemetryProvider = new SimulatorProvider();
