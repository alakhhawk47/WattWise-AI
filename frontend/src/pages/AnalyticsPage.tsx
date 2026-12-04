import { useState, useMemo } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Plus } from "lucide-react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  ScatterChart,
  Scatter,
  ZAxis,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { useAuth } from "@/hooks/useAuth";
import { useApp } from "@/context/AppContext";
import { computeAnalyticsFromClassrooms } from "@/services/campusAnalyticsService";
import { cn } from "@/lib/utils";

const LOAD_COLORS = ["#263B4A", "#7897A9", "#B77B69"];

export function AnalyticsPage() {
  const { college } = useAuth();
  const { classrooms, chartData } = useApp();
  const navigate = useNavigate();

  const [daysFilter, setDaysFilter] = useState<"7" | "30" | "90">("30");
  const [buildingFilter, setBuildingFilter] = useState<string>("all");
  const [roomFilter, setRoomFilter] = useState<string>("all");
  const [compareMode, setCompareMode] = useState<"previous" | "baseline">("previous");

  const buildings = useMemo(() => {
    const set = new Set<string>();
    classrooms.forEach((c) => {
      if (c.building?.trim()) set.add(c.building.trim());
    });
    return Array.from(set).sort();
  }, [classrooms]);

  const scopedClassrooms = useMemo(() => {
    return classrooms.filter((room) => {
      const okBuilding = buildingFilter === "all" || room.building === buildingFilter;
      const okRoom = roomFilter === "all" || room.id === roomFilter;
      return okBuilding && okRoom;
    });
  }, [classrooms, buildingFilter, roomFilter]);

  const analytics = useMemo(
    () => computeAnalyticsFromClassrooms(scopedClassrooms),
    [scopedClassrooms]
  );

  const horizonScale = daysFilter === "7" ? 7 : daysFilter === "90" ? 90 : 30;

  const kpiSummary = useMemo(() => {
    const totalKw = scopedClassrooms.reduce((s, r) => s + r.currentPower, 0);
    const expectedKw = scopedClassrooms.reduce((s, r) => s + r.expectedPower, 0);
    const avgDailyKwh = Math.round(totalKw * 6.5 * 10) / 10;
    const totalPeriodKwh = Math.round(avgDailyKwh * (horizonScale / 7));
    const peakKwh = Math.round(analytics.peakPower * 6.5 * 10) / 10;
    const estSavingsKwh = Math.max(
      0,
      Math.round(Math.max(totalKw - expectedKw, totalKw * 0.14) * 6.5 * (horizonScale / 7))
    );
    const estCarbonTonnes = Math.round(((totalPeriodKwh * 0.82) / 1000) * 100) / 100;
    return {
      totalPeriodKwh,
      avgDailyKwh,
      peakKwh,
      estSavingsKwh,
      estCarbonTonnes,
    };
  }, [scopedClassrooms, analytics.peakPower, horizonScale]);

  const sortedRooms = useMemo(() => {
    return [...scopedClassrooms].sort((a, b) => b.currentPower - a.currentPower);
  }, [scopedClassrooms]);

  const maxRoomKwh = Math.max(
    1,
    ...(sortedRooms.map((r) => Math.round(r.currentPower * 6.5 * 10) / 10))
  );

  // Trend series derived from dynamic scoped classroom load & global daily pattern
  const trendSeries = useMemo(() => {
    const base = chartData.dailyEnergy;
    const roomScale =
      classrooms.length > 0 ? Math.max(0.2, scopedClassrooms.length / classrooms.length) : 1;
    const labels = ["Wk 1", "Wk 2", "Wk 3", "Wk 4", "Wk 5", "Wk 6"];
    return labels.map((label, idx) => {
      const point = base[idx % Math.max(base.length, 1)] || { actual: 18, predicted: 15 };
      const mult = (horizonScale / 30) * 8.5 * roomScale;
      return {
        label,
        current: Math.round(point.actual * mult),
        comparison: Math.round(
          point.predicted * mult * (compareMode === "previous" ? 1.06 : 0.92)
        ),
      };
    });
  }, [chartData.dailyEnergy, scopedClassrooms.length, classrooms.length, horizonScale, compareMode]);

  // Energy distribution by load computed from equipment counts in scoped classrooms
  const loadBreakdown = useMemo(() => {
    const acUnits = scopedClassrooms.reduce((s, r) => s + r.acCount, 0);
    const lightsFans = scopedClassrooms.reduce((s, r) => s + r.lightsCount + r.fansCount, 0);
    const extraRooms = scopedClassrooms.filter((r) => Boolean(r.otherEquipment?.trim())).length;

    const acWeight = Math.max(1, acUnits * 1.6);
    const lfWeight = Math.max(1, lightsFans * 0.12);
    const eqWeight = Math.max(1, extraRooms * 1.1 + scopedClassrooms.length * 0.4);
    const sum = acWeight + lfWeight + eqWeight;

    return [
      { name: "HVAC / Cooling", value: Math.round((acWeight / sum) * 100) },
      { name: "Lighting & Fans", value: Math.round((lfWeight / sum) * 100) },
      {
        name: "Lab & Other Equipment",
        value: Math.max(5, 100 - Math.round((acWeight / sum) * 100) - Math.round((lfWeight / sum) * 100)),
      },
    ];
  }, [scopedClassrooms]);

  // Occupancy vs energy scatter data
  const scatterData = useMemo(() => {
    return scopedClassrooms.map((r) => ({
      name: r.name,
      occupancyPct: r.capacity > 0 ? Math.min(100, Math.round((r.occupancy / r.capacity) * 100)) : 0,
      energyKwh: Math.round(r.currentPower * 6.5 * 10) / 10,
      status: r.status,
    }));
  }, [scopedClassrooms]);

  // Building comparison data
  const buildingBars = useMemo(() => {
    const map = new Map<string, number>();
    scopedClassrooms.forEach((r) => {
      const kwh = Math.round(r.currentPower * 6.5 * (horizonScale / 7));
      map.set(r.building || "Main", (map.get(r.building || "Main") || 0) + kwh);
    });
    return Array.from(map.entries()).map(([building, kwh]) => ({ building, kwh }));
  }, [scopedClassrooms, horizonScale]);

  return (
    <div className="flex flex-col gap-lg animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-md">
        <div>
          <h1 className="font-display text-headline-md md:text-headline-lg-mobile text-on-surface">
            Energy Analytics
          </h1>
          <p className="font-body text-body-md text-on-surface-muted mt-xs">
            Explore campus energy consumption patterns and trends ·{" "}
            {college?.institution_name || "Your Institution"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-sm">
          <span className="inline-flex items-center gap-xs px-sm py-xs rounded-full bg-info-container text-on-info-container font-label text-label-sm">
            <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
              sensors
            </span>
            Simulated Telemetry
          </span>
          <Link
            to="/reports"
            className="px-md py-sm min-h-[40px] inline-flex items-center gap-xs rounded-[10px] bg-primary text-on-primary font-label text-label-md hover:bg-slate-blue transition-colors"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              picture_as_pdf
            </span>
            Export Report
          </Link>
        </div>
      </div>

      {classrooms.length === 0 ? (
        <section className="rounded-lg border border-dashed border-border bg-surface-card p-2xl text-center flex flex-col items-center justify-center gap-md">
          <div className="w-14 h-14 rounded-full bg-pale-sky border border-border flex items-center justify-center text-primary">
            <span className="material-symbols-outlined text-[28px]" aria-hidden="true">
              analytics
            </span>
          </div>
          <div className="max-w-md space-y-xs">
            <h2 className="font-display text-headline-md text-on-surface">
              No classrooms configured yet.
            </h2>
            <p className="font-body text-body-md text-on-surface-muted">
              Add classrooms to generate consumption trends, load breakdowns, and building comparisons.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate("/classrooms")}
            className="inline-flex items-center gap-xs px-lg py-sm min-h-[42px] rounded-[10px] bg-primary text-on-primary font-label text-label-lg hover:bg-slate-blue"
          >
            <Plus className="h-4 w-4" />
            Add First Classroom
          </button>
        </section>
      ) : (
        <>
          {/* Filter Controls */}
          <section className="bg-surface-card border border-border rounded-lg p-md flex flex-wrap items-center gap-sm">
            <select
              aria-label="Date range"
              value={daysFilter}
              onChange={(e) => setDaysFilter(e.target.value as "7" | "30" | "90")}
              className="px-md py-xs min-h-[40px] rounded-[10px] bg-surface border border-border font-label text-label-md text-on-surface"
            >
              <option value="30">Last 30 Days</option>
              <option value="7">Last 7 Days</option>
              <option value="90">Last Quarter</option>
            </select>

            <select
              aria-label="Building filter"
              value={buildingFilter}
              onChange={(e) => {
                setBuildingFilter(e.target.value);
                setRoomFilter("all");
              }}
              className="px-md py-xs min-h-[40px] rounded-[10px] bg-surface border border-border font-label text-label-md text-on-surface"
            >
              <option value="all">All Buildings</option>
              {buildings.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>

            <select
              aria-label="Classroom filter"
              value={roomFilter}
              onChange={(e) => setRoomFilter(e.target.value)}
              className="px-md py-xs min-h-[40px] rounded-[10px] bg-surface border border-border font-label text-label-md text-on-surface"
            >
              <option value="all">All Classrooms</option>
              {classrooms
                .filter((c) => buildingFilter === "all" || c.building === buildingFilter)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </select>

            <select
              aria-label="Comparison period"
              value={compareMode}
              onChange={(e) => setCompareMode(e.target.value as "previous" | "baseline")}
              className="px-md py-xs min-h-[40px] rounded-[10px] bg-surface border border-border font-label text-label-md text-on-surface"
            >
              <option value="previous">Compare: Previous Period</option>
              <option value="baseline">Compare: Baseline Target</option>
            </select>
          </section>

          {/* 5 Analytics KPI Cards */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-md">
            <div className="bg-surface-card border border-border rounded-lg p-md shadow-sm">
              <p className="font-label text-label-md text-on-surface-muted">Total Consumption</p>
              <p className="font-display text-headline-md text-on-surface tabular-nums mt-xs">
                {kpiSummary.totalPeriodKwh.toLocaleString()} kWh
              </p>
            </div>
            <div className="bg-surface-card border border-border rounded-lg p-md shadow-sm">
              <p className="font-label text-label-md text-on-surface-muted">Avg Daily</p>
              <p className="font-display text-headline-md text-on-surface tabular-nums mt-xs">
                {kpiSummary.avgDailyKwh} kWh
              </p>
            </div>
            <div className="bg-surface-card border border-border rounded-lg p-md shadow-sm">
              <p className="font-label text-label-md text-on-surface-muted">Peak Consumption</p>
              <p className="font-display text-headline-md text-on-danger-container tabular-nums mt-xs">
                {kpiSummary.peakKwh} kWh
              </p>
            </div>
            <div className="bg-surface-card border border-border rounded-lg p-md shadow-sm">
              <p className="font-label text-label-md text-on-surface-muted">Est. Energy Savings</p>
              <p className="font-display text-headline-md text-efficient tabular-nums mt-xs">
                {kpiSummary.estSavingsKwh} kWh
              </p>
            </div>
            <div className="bg-surface-card border border-border rounded-lg p-md shadow-sm">
              <p className="font-label text-label-md text-on-surface-muted">Est. Carbon Impact</p>
              <p className="font-display text-headline-md text-on-surface tabular-nums mt-xs">
                {kpiSummary.estCarbonTonnes} t CO₂
              </p>
            </div>
          </section>

          {/* 6 Analytics Visualizations */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-lg">
            {/* 1. Energy Consumption Trend */}
            <article className="bg-surface-card border border-border rounded-lg p-lg shadow-sm flex flex-col gap-sm">
              <div>
                <h2 className="font-display text-headline-sm text-on-surface">
                  Energy Consumption Trend
                </h2>
                <p className="font-body text-body-sm text-on-surface-muted">
                  Simulated {daysFilter}-day kWh trajectory vs{" "}
                  {compareMode === "previous" ? "previous period" : "baseline target"}
                </p>
              </div>
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trendSeries} margin={{ top: 10, right: 10, left: -14, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="4 4" stroke="#E8E3DA" vertical={false} />
                    <XAxis dataKey="label" tick={{ fill: "#526E80", fontSize: 12 }} axisLine={{ stroke: "#E8E3DA" }} tickLine={false} />
                    <YAxis tick={{ fill: "#526E80", fontSize: 12 }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ backgroundColor: "#FFFFFF", borderColor: "#E8E3DA", borderRadius: "10px", fontSize: "12px" }} />
                    <Line type="monotone" dataKey="current" name="Current (kWh)" stroke="#263B4A" strokeWidth={2.5} dot={{ r: 3, fill: "#263B4A" }} />
                    <Line type="monotone" dataKey="comparison" name="Comparison (kWh)" stroke="#7897A9" strokeWidth={2} strokeDasharray="4 4" dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </article>

            {/* 2. Classroom-wise Horizontal Bars */}
            <article className="bg-surface-card border border-border rounded-lg p-lg shadow-sm flex flex-col gap-md">
              <div>
                <h2 className="font-display text-headline-sm text-on-surface">
                  Classroom-wise Consumption
                </h2>
                <p className="font-body text-body-sm text-on-surface-muted">
                  Top consuming classrooms today (kWh)
                </p>
              </div>
              <div className="flex flex-col gap-sm">
                {sortedRooms.slice(0, 5).map((room) => {
                  const estKwh = Math.round(room.currentPower * 6.5 * 10) / 10;
                  const pct = Math.max(8, Math.min(100, Math.round((estKwh / maxRoomKwh) * 100)));
                  const barColor =
                    room.status === "high-usage"
                      ? "bg-danger"
                      : room.status === "warning"
                        ? "bg-warning"
                        : "bg-primary";
                  return (
                    <div key={room.id}>
                      <div className="flex justify-between font-label text-label-md mb-xs">
                        <span className="text-on-surface truncate">{room.name}</span>
                        <span className="tabular-nums text-on-surface-muted">{estKwh} kWh</span>
                      </div>
                      <div className="w-full h-2.5 rounded-full bg-surface overflow-hidden">
                        <div className={cn("h-full rounded-full", barColor)} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </article>

            {/* 3. Energy Distribution by Load */}
            <article className="bg-surface-card border border-border rounded-lg p-lg shadow-sm flex flex-col gap-md">
              <div>
                <h2 className="font-display text-headline-sm text-on-surface">
                  Energy Distribution by Load
                </h2>
                <p className="font-body text-body-sm text-on-surface-muted">
                  Estimated share across cooling, lighting, and classroom equipment
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-lg">
                <div className="w-40 h-40 shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={loadBreakdown}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={42}
                        outerRadius={66}
                        paddingAngle={2}
                      >
                        {loadBreakdown.map((_, idx) => (
                          <Cell key={idx} fill={LOAD_COLORS[idx % LOAD_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={{ backgroundColor: "#FFFFFF", borderColor: "#E8E3DA", borderRadius: "10px", fontSize: "12px" }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <ul className="flex flex-col gap-sm font-body text-body-md">
                  {loadBreakdown.map((item, idx) => (
                    <li key={item.name} className="flex items-center gap-sm">
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: LOAD_COLORS[idx % LOAD_COLORS.length] }}
                      />
                      <span className="text-on-surface">
                        {item.name} — <strong className="tabular-nums">{item.value}%</strong>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </article>

            {/* 4. Occupancy vs Energy Scatter */}
            <article className="bg-surface-card border border-border rounded-lg p-lg shadow-sm flex flex-col gap-sm">
              <div>
                <h2 className="font-display text-headline-sm text-on-surface">
                  Occupancy vs Energy Consumption
                </h2>
                <p className="font-body text-body-sm text-on-surface-muted">
                  Rooms with low occupancy and high consumption represent peak waste opportunity
                </p>
              </div>
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart margin={{ top: 10, right: 10, left: -14, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="4 4" stroke="#E8E3DA" />
                    <XAxis type="number" dataKey="occupancyPct" name="Occupancy" unit="%" domain={[0, 100]} tick={{ fill: "#526E80", fontSize: 12 }} />
                    <YAxis type="number" dataKey="energyKwh" name="Energy" unit=" kWh" tick={{ fill: "#526E80", fontSize: 12 }} />
                    <ZAxis range={[70, 140]} />
                    <Tooltip cursor={{ strokeDasharray: "3 3" }} contentStyle={{ backgroundColor: "#FFFFFF", borderColor: "#E8E3DA", borderRadius: "10px", fontSize: "12px" }} />
                    <Scatter name="Classrooms" data={scatterData} fill="#263B4A">
                      {scatterData.map((entry, idx) => (
                        <Cell
                          key={idx}
                          fill={
                            entry.status === "high-usage"
                              ? "#B94A48"
                              : entry.status === "warning"
                                ? "#C98A2C"
                                : "#263B4A"
                          }
                        />
                      ))}
                    </Scatter>
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
            </article>

            {/* 5. Daily Pattern Area */}
            <article className="bg-surface-card border border-border rounded-lg p-lg shadow-sm flex flex-col gap-sm">
              <div>
                <h2 className="font-display text-headline-sm text-on-surface">
                  Daily Consumption Pattern
                </h2>
                <p className="font-body text-body-sm text-on-surface-muted">
                  Simulated campus load curve across academic operating hours
                </p>
              </div>
              <div className="h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData.dailyEnergy} margin={{ top: 10, right: 10, left: -14, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="4 4" stroke="#E8E3DA" vertical={false} />
                    <XAxis dataKey="hour" tick={{ fill: "#526E80", fontSize: 12 }} axisLine={{ stroke: "#E8E3DA" }} tickLine={false} />
                    <YAxis tick={{ fill: "#526E80", fontSize: 12 }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ backgroundColor: "#FFFFFF", borderColor: "#E8E3DA", borderRadius: "10px", fontSize: "12px" }} />
                    <Area type="monotone" dataKey="actual" name="Campus Load (kW)" stroke="#263B4A" strokeWidth={2.5} fill="#DCE9EF" fillOpacity={0.75} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </article>

            {/* 6. Building Comparison Bar */}
            <article className="bg-surface-card border border-border rounded-lg p-lg shadow-sm flex flex-col gap-sm">
              <div>
                <h2 className="font-display text-headline-sm text-on-surface">
                  Building Comparison
                </h2>
                <p className="font-body text-body-sm text-on-surface-muted">
                  Estimated period kWh grouped by campus building
                </p>
              </div>
              <div className="h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={buildingBars} margin={{ top: 10, right: 10, left: -14, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="4 4" stroke="#E8E3DA" vertical={false} />
                    <XAxis dataKey="building" tick={{ fill: "#526E80", fontSize: 12 }} axisLine={{ stroke: "#E8E3DA" }} tickLine={false} />
                    <YAxis tick={{ fill: "#526E80", fontSize: 12 }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ backgroundColor: "#FFFFFF", borderColor: "#E8E3DA", borderRadius: "10px", fontSize: "12px" }} />
                    <Bar dataKey="kwh" name="Energy (kWh)" fill="#263B4A" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </article>
          </section>
        </>
      )}
    </div>
  );
}
