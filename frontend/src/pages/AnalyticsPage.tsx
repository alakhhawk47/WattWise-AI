// Analytics Page — Dynamic College-Scoped Campus Energy Analytics
// Computes metrics, consumption trends, risk distribution, and room rankings directly from user's classrooms

import { useNavigate } from "react-router-dom";
import {
  BarChart3,
  TrendingUp,
  Leaf,
  Users,
  ShieldAlert,
  PieChart as PieIcon,
  School,
  Plus,
} from "lucide-react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { useAuth } from "@/hooks/useAuth";
import { useApp } from "@/context/AppContext";
import { computeAnalyticsFromClassrooms } from "@/services/campusAnalyticsService";

export function AnalyticsPage() {
  const { college } = useAuth();
  const { classrooms, chartData } = useApp();
  const navigate = useNavigate();

  const analytics = computeAnalyticsFromClassrooms(classrooms);

  const sortedByPower = [...classrooms].sort((a, b) => b.currentPower - a.currentPower);
  const highestEnergyRooms = sortedByPower.slice(0, 5);
  const lowestEnergyRooms = sortedByPower.slice(-5).reverse();

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="rounded-xl bg-primary/10 p-2.5">
          <BarChart3 className="h-5 w-5 text-primary" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-foreground">Campus Energy Analytics</h1>
          <p className="text-sm text-muted-foreground">
            {college?.institution_name || "Your Institution"} · Consumption patterns and risk
            distribution across {classrooms.length}{" "}
            {classrooms.length === 1 ? "classroom" : "classrooms"}.
          </p>
        </div>
      </div>

      {classrooms.length === 0 ? (
        <div className="flex min-h-[340px] flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card p-8 text-center space-y-4">
          <div className="rounded-2xl bg-primary/10 p-4">
            <School className="h-10 w-10 text-primary" />
          </div>
          <div className="space-y-1 max-w-md">
            <h2 className="text-xl font-bold text-foreground">No classrooms added yet.</h2>
            <p className="text-sm text-muted-foreground">
              Add classrooms to view energy analytics, building-level comparisons, and classroom rankings.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate("/classrooms")}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground shadow hover:bg-primary/90 transition-colors"
          >
            <Plus className="h-4 w-4" />
            Add Your First Classroom
          </button>
        </div>
      ) : (
        <>
          {/* Top Stat Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-border bg-card p-5 card-hover">
              <div className="flex items-center justify-between text-muted-foreground mb-2">
                <span className="text-xs font-medium">Est. Weekly Carbon Saved</span>
                <Leaf className="h-4 w-4 text-emerald-500" />
              </div>
              <p className="text-2xl font-bold text-foreground font-mono">
                {analytics.carbonSavedTotal} kg
              </p>
              <p className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold mt-1">
                Simulated from {classrooms.length} {classrooms.length === 1 ? "room" : "rooms"}
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-card p-5 card-hover">
              <div className="flex items-center justify-between text-muted-foreground mb-2">
                <span className="text-xs font-medium">Average Occupancy</span>
                <Users className="h-4 w-4 text-primary" />
              </div>
              <p className="text-2xl font-bold text-foreground font-mono">
                {analytics.avgOccupancy} students
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                Out of {analytics.totalCapacity} total seats
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-card p-5 card-hover">
              <div className="flex items-center justify-between text-muted-foreground mb-2">
                <span className="text-xs font-medium">Peak Campus Power</span>
                <TrendingUp className="h-4 w-4 text-amber-500" />
              </div>
              <p className="text-2xl font-bold text-foreground font-mono">
                {analytics.peakPower} kW
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                Across {analytics.totalDevices} configured devices
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-card p-5 card-hover">
              <div className="flex items-center justify-between text-muted-foreground mb-2">
                <span className="text-xs font-medium">High Risk Classrooms</span>
                <ShieldAlert className="h-4 w-4 text-red-500" />
              </div>
              <p className="text-2xl font-bold text-foreground font-mono">
                {classrooms.filter((c) => c.status === "high-usage").length}{" "}
                {classrooms.filter((c) => c.status === "high-usage").length === 1 ? "Room" : "Rooms"}
              </p>
              <p className="text-xs text-red-500 font-semibold mt-1">
                {classrooms.filter((c) => c.status === "high-usage").length > 0
                  ? "Requires facility attention"
                  : "All rooms within normal limits"}
              </p>
            </div>
          </div>

          {/* Row 1: Daily Energy Trend & Risk Distribution */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="rounded-2xl border border-border bg-card p-5 lg:col-span-2 space-y-4 card-hover">
              <div>
                <h3 className="text-sm font-semibold text-foreground">Daily Energy Consumption Trend</h3>
                <p className="text-xs text-muted-foreground">
                  Hourly simulated load vs baseline target (kW)
                </p>
              </div>
              <div className="h-[220px] w-full min-w-0 sm:h-[250px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData.dailyEnergy} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" strokeOpacity={0.5} />
                    <XAxis dataKey="hour" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                    <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} width={35} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "hsl(var(--card))",
                        border: "1px solid hsl(var(--border))",
                        borderRadius: "0.75rem",
                        fontSize: "0.75rem",
                      }}
                    />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: "0.75rem" }} />
                    <Line
                      type="monotone"
                      dataKey="actual"
                      name="Actual Usage"
                      stroke="hsl(142, 55%, 42%)"
                      strokeWidth={2.5}
                      dot={false}
                      isAnimationActive={true}
                      animationDuration={900}
                    />
                    <Line
                      type="monotone"
                      dataKey="predicted"
                      name="AI Target"
                      stroke="hsl(80, 75%, 50%)"
                      strokeWidth={2}
                      strokeDasharray="6 3"
                      dot={false}
                      isAnimationActive={true}
                      animationDuration={1100}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-card p-5 space-y-4 card-hover">
              <div>
                <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                  <PieIcon className="h-4 w-4 text-primary" />
                  Classroom Risk Distribution
                </h3>
                <p className="text-xs text-muted-foreground">
                  Breakdown of {classrooms.length} {classrooms.length === 1 ? "classroom" : "classrooms"} by risk status
                </p>
              </div>
              <div className="h-[220px] w-full min-w-0 sm:h-[250px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={analytics.riskDistribution}
                      cx="50%"
                      cy="45%"
                      innerRadius={50}
                      outerRadius={80}
                      paddingAngle={4}
                      dataKey="value"
                      strokeWidth={0}
                      isAnimationActive={true}
                      animationDuration={1000}
                    >
                      {analytics.riskDistribution.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.fill} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "hsl(var(--card))",
                        border: "1px solid hsl(var(--border))",
                        borderRadius: "0.75rem",
                        fontSize: "0.75rem",
                      }}
                    />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: "0.7rem", paddingTop: "8px" }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Row 2: Weekly & Monthly Projections */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="rounded-2xl border border-border bg-card p-5 space-y-4 card-hover">
              <div>
                <h3 className="text-sm font-semibold text-foreground">Weekly Consumption Projection</h3>
                <p className="text-xs text-muted-foreground">Actual vs Target consumption by day (kWh)</p>
              </div>
              <div className="h-[220px] w-full min-w-0 sm:h-[240px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.weeklyData} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" strokeOpacity={0.5} />
                    <XAxis dataKey="day" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                    <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} width={40} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "hsl(var(--card))",
                        border: "1px solid hsl(var(--border))",
                        borderRadius: "0.75rem",
                        fontSize: "0.75rem",
                      }}
                    />
                    <Bar dataKey="actual" name="Actual (kWh)" fill="hsl(142, 55%, 42%)" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="target" name="Target (kWh)" fill="hsl(80, 75%, 55%)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-card p-5 space-y-4 card-hover">
              <div>
                <h3 className="text-sm font-semibold text-foreground">Monthly Consumption & Savings</h3>
                <p className="text-xs text-muted-foreground">Projected monthly kWh consumption and energy saved</p>
              </div>
              <div className="h-[220px] w-full min-w-0 sm:h-[240px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.monthlyData} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" strokeOpacity={0.5} />
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                    <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} width={45} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "hsl(var(--card))",
                        border: "1px solid hsl(var(--border))",
                        borderRadius: "0.75rem",
                        fontSize: "0.75rem",
                      }}
                    />
                    <Bar dataKey="consumption" name="Consumed (kWh)" fill="hsl(200, 70%, 50%)" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="saved" name="Saved (kWh)" fill="hsl(142, 55%, 42%)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Row 3: Highest vs Lowest Energy Classrooms */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="rounded-2xl border border-border bg-card p-5 space-y-3 card-hover">
              <h3 className="text-sm font-semibold text-foreground flex items-center justify-between">
                <span>Highest Energy Consuming Rooms</span>
                <span className="text-xs text-red-500 font-normal">Top {highestEnergyRooms.length}</span>
              </h3>

              <div className="space-y-2">
                {highestEnergyRooms.map((room, idx) => (
                  <div
                    key={room.id}
                    onClick={() => navigate(`/classrooms/${room.id}`)}
                    className="flex cursor-pointer items-center justify-between rounded-xl border border-border bg-muted/30 p-3 text-xs transition-colors hover:bg-muted/50"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-red-100 dark:bg-red-500/20 font-bold text-red-600 dark:text-red-400 font-mono">
                        {idx + 1}
                      </span>
                      <div>
                        <p className="font-semibold text-foreground">{room.name}</p>
                        <p className="text-muted-foreground">
                          {room.building} · {room.occupancy}/{room.capacity} students
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-foreground font-mono">{room.currentPower} kW</p>
                      <p className="text-[10px] text-red-500 font-medium">Risk Score: {room.riskScore}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-card p-5 space-y-3 card-hover">
              <h3 className="text-sm font-semibold text-foreground flex items-center justify-between">
                <span>Most Efficient (Lowest Energy) Rooms</span>
                <span className="text-xs text-emerald-500 font-normal">Top {lowestEnergyRooms.length}</span>
              </h3>

              <div className="space-y-2">
                {lowestEnergyRooms.map((room, idx) => (
                  <div
                    key={room.id}
                    onClick={() => navigate(`/classrooms/${room.id}`)}
                    className="flex cursor-pointer items-center justify-between rounded-xl border border-border bg-muted/30 p-3 text-xs transition-colors hover:bg-muted/50"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-500/20 font-bold text-emerald-600 dark:text-emerald-400 font-mono">
                        {idx + 1}
                      </span>
                      <div>
                        <p className="font-semibold text-foreground">{room.name}</p>
                        <p className="text-muted-foreground">
                          {room.building} · {room.occupancy}/{room.capacity} students
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-foreground font-mono">{room.currentPower} kW</p>
                      <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">
                        Risk Score: {room.riskScore}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
