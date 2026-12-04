import { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { Plus, Pencil, Trash2, X } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useApp } from "@/context/AppContext";
import { useToast } from "@/components/ui/Toast";
import { ClassroomFormModal } from "@/components/classrooms/ClassroomFormModal";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import type { Classroom, ClassroomFormInput, ClassroomStatus } from "@/types";
import type { RoomType } from "@/types/database";
import { cn } from "@/lib/utils";

function getStatusPill(status: ClassroomStatus) {
  if (status === "high-usage") {
    return {
      label: "High Consumption",
      cls: "bg-danger-container text-on-danger-container",
      energyCls: "text-on-danger-container",
    };
  }
  if (status === "warning") {
    return {
      label: "Potential Wastage",
      cls: "bg-warning-container text-on-warning-container",
      energyCls: "text-on-warning-container",
    };
  }
  return {
    label: "Normal",
    cls: "bg-mist-blue text-on-mist-blue",
    energyCls: "text-primary",
  };
}

export function ClassroomsPage() {
  const { college } = useAuth();
  const {
    classrooms,
    searchQuery,
    setSearchQuery,
    addClassroom,
    updateClassroom,
    deleteClassroom,
  } = useApp();
  const { showToast } = useToast();

  const [statusFilter, setStatusFilter] = useState<ClassroomStatus | "all">("all");
  const [buildingFilter, setBuildingFilter] = useState<string>("all");
  const [roomTypeFilter, setRoomTypeFilter] = useState<RoomType | "all">("all");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<Classroom | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [deletingRoom, setDeletingRoom] = useState<Classroom | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const buildings = useMemo(() => {
    const set = new Set<string>();
    classrooms.forEach((c) => {
      if (c.building?.trim()) set.add(c.building.trim());
    });
    return Array.from(set).sort();
  }, [classrooms]);

  const summary = useMemo(() => {
    const totalCapacity = classrooms.reduce((s, r) => s + r.capacity, 0);
    const avgOcc =
      classrooms.length > 0
        ? Math.round(
            classrooms.reduce((s, r) => {
              const pct = r.capacity > 0 ? Math.min(100, (r.occupancy / r.capacity) * 100) : 0;
              return s + pct;
            }, 0) / classrooms.length
          )
        : 0;
    const highLoad = classrooms.filter((r) => r.status === "high-usage").length;
    return { totalCapacity, avgOcc, highLoad };
  }, [classrooms]);

  const filteredClassrooms = useMemo(() => {
    return classrooms.filter((room) => {
      const matchesStatus = statusFilter === "all" || room.status === statusFilter;
      const matchesBuilding = buildingFilter === "all" || room.building === buildingFilter;
      const matchesType = roomTypeFilter === "all" || room.roomType === roomTypeFilter;
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        room.name.toLowerCase().includes(q) ||
        room.building.toLowerCase().includes(q) ||
        room.roomType.toLowerCase().includes(q) ||
        room.status.toLowerCase().includes(q);
      return matchesStatus && matchesBuilding && matchesType && matchesSearch;
    });
  }, [classrooms, statusFilter, buildingFilter, roomTypeFilter, searchQuery]);

  const handleOpenAdd = () => {
    setEditingRoom(null);
    setIsFormOpen(true);
  };

  const handleOpenEdit = (room: Classroom) => {
    setEditingRoom(room);
    setIsFormOpen(true);
  };

  const handleSaveClassroom = async (input: ClassroomFormInput) => {
    setIsSubmitting(true);
    try {
      if (editingRoom) {
        const updated = await updateClassroom(editingRoom.id, input);
        showToast({
          title: "Classroom Updated",
          message: `${updated.name} changes saved to Supabase.`,
          type: "success",
        });
      } else {
        const created = await addClassroom(input);
        showToast({
          title: "Classroom Added",
          message: `${created.name} added to ${college?.institution_name || "your campus"}.`,
          type: "success",
        });
      }
      setIsFormOpen(false);
      setEditingRoom(null);
    } catch (err) {
      showToast({
        title: "Save Failed",
        message: err instanceof Error ? err.message : "Could not save classroom.",
        type: "error",
        duration: 4500,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingRoom) return;
    setIsDeleting(true);
    try {
      await deleteClassroom(deletingRoom.id);
      if (
        buildingFilter !== "all" &&
        !classrooms.some((r) => r.id !== deletingRoom.id && r.building === buildingFilter)
      ) {
        setBuildingFilter("all");
      }
      showToast({
        title: "Classroom Deleted",
        message: `${deletingRoom.name} and its associated alerts were removed.`,
        type: "info",
      });
      setDeletingRoom(null);
    } catch (err) {
      showToast({
        title: "Delete Failed",
        message: err instanceof Error ? err.message : "Failed to delete classroom.",
        type: "error",
      });
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="flex flex-col gap-lg animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-md">
        <div>
          <h1 className="font-display text-headline-md md:text-headline-lg-mobile text-on-surface">
            Your Campus Spaces
          </h1>
          <p className="font-body text-body-md text-on-surface-muted mt-xs">
            Manage classrooms and learning spaces across {college?.institution_name || "your institution"}.
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenAdd}
          className="px-md py-sm min-h-[42px] inline-flex items-center justify-center gap-xs rounded-[10px] bg-primary text-on-primary font-label text-label-lg hover:bg-slate-blue w-fit transition-colors"
        >
          <Plus className="h-4 w-4" />
          Add Classroom
        </button>
      </div>

      {/* 4 Summary Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-md">
        <div className="bg-surface-card border border-border rounded-lg p-md shadow-sm">
          <p className="font-label text-label-md text-on-surface-muted">Total Classrooms</p>
          <p className="font-display text-headline-md text-on-surface tabular-nums mt-xs">
            {classrooms.length}
          </p>
        </div>
        <div className="bg-surface-card border border-border rounded-lg p-md shadow-sm">
          <p className="font-label text-label-md text-on-surface-muted">Total Capacity</p>
          <p className="font-display text-headline-md text-on-surface tabular-nums mt-xs">
            {summary.totalCapacity}{" "}
            <span className="font-body text-body-sm text-on-surface-muted font-normal">seats</span>
          </p>
        </div>
        <div className="bg-surface-card border border-border rounded-lg p-md shadow-sm">
          <p className="font-label text-label-md text-on-surface-muted">Average Occupancy</p>
          <p className="font-display text-headline-md text-primary tabular-nums mt-xs">
            {summary.avgOcc}%
          </p>
        </div>
        <div className="bg-surface-card border border-border rounded-lg p-md shadow-sm">
          <p className="font-label text-label-md text-on-surface-muted">High Consumption Rooms</p>
          <p className="font-display text-headline-md text-on-danger-container tabular-nums mt-xs">
            {summary.highLoad < 10 ? `0${summary.highLoad}` : summary.highLoad}
          </p>
        </div>
      </section>

      {/* Filter & View Toggle Bar */}
      <section className="bg-surface-card border border-border rounded-lg p-md flex flex-col lg:flex-row lg:items-center justify-between gap-md">
        <div className="flex flex-wrap items-center gap-sm flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <span
              className="material-symbols-outlined text-[18px] text-on-surface-muted absolute left-3 top-2.5 pointer-events-none"
              aria-hidden="true"
            >
              search
            </span>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search classrooms..."
              aria-label="Filter classrooms by keyword"
              className="w-full pl-9 pr-8 py-xs min-h-[40px] rounded-[10px] bg-surface border border-border text-body-md text-on-surface placeholder:text-on-surface-muted focus:border-primary focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear filter search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-on-surface-muted hover:text-on-surface"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <select
            aria-label="Filter by building"
            value={buildingFilter}
            onChange={(e) => setBuildingFilter(e.target.value)}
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
            aria-label="Filter by room type"
            value={roomTypeFilter}
            onChange={(e) => setRoomTypeFilter(e.target.value as RoomType | "all")}
            className="px-md py-xs min-h-[40px] rounded-[10px] bg-surface border border-border font-label text-label-md text-on-surface"
          >
            <option value="all">All Room Types</option>
            <option value="Lecture Hall">Lecture Hall</option>
            <option value="Laboratory">Laboratory</option>
            <option value="Seminar Hall">Seminar Hall</option>
            <option value="Other">Other</option>
          </select>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as ClassroomStatus | "all")}
            className="px-md py-xs min-h-[40px] rounded-[10px] bg-surface border border-border font-label text-label-md text-on-surface"
          >
            <option value="all">All Statuses</option>
            <option value="normal">Normal / Efficient</option>
            <option value="warning">Potential Wastage</option>
            <option value="high-usage">High Consumption</option>
          </select>
        </div>

        <div className="inline-flex rounded-[10px] bg-surface border border-border p-xs w-fit shrink-0">
          <button
            type="button"
            onClick={() => setViewMode("grid")}
            className={cn(
              "px-sm py-xs rounded-sm inline-flex items-center gap-xs font-label text-label-md transition-colors",
              viewMode === "grid"
                ? "bg-surface-card text-on-surface border border-border"
                : "text-on-surface-muted hover:text-on-surface"
            )}
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              grid_view
            </span>
            Grid
          </button>
          <button
            type="button"
            onClick={() => setViewMode("list")}
            className={cn(
              "px-sm py-xs rounded-sm inline-flex items-center gap-xs font-label text-label-md transition-colors",
              viewMode === "list"
                ? "bg-surface-card text-on-surface border border-border"
                : "text-on-surface-muted hover:text-on-surface"
            )}
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              view_list
            </span>
            List
          </button>
        </div>
      </section>

      {/* Content: Empty / Filtered Empty / Grid / List */}
      {classrooms.length === 0 ? (
        <section className="rounded-lg border border-dashed border-border bg-surface-card p-2xl text-center flex flex-col items-center justify-center gap-md">
          <div className="w-14 h-14 rounded-full bg-pale-sky border border-border flex items-center justify-center text-primary">
            <span className="material-symbols-outlined text-[28px]" aria-hidden="true">
              meeting_room
            </span>
          </div>
          <div className="max-w-md space-y-xs">
            <h2 className="font-display text-headline-md text-on-surface">
              No classrooms configured yet.
            </h2>
            <p className="font-body text-body-md text-on-surface-muted">
              Add classrooms with buildings, capacity, and fixtures to monitor live energy usage.
            </p>
          </div>
          <button
            type="button"
            onClick={handleOpenAdd}
            className="inline-flex items-center gap-xs px-lg py-sm min-h-[42px] rounded-[10px] bg-primary text-on-primary font-label text-label-lg hover:bg-slate-blue"
          >
            <Plus className="h-4 w-4" />
            Add First Classroom
          </button>
        </section>
      ) : filteredClassrooms.length === 0 ? (
        <section className="rounded-lg border border-border bg-surface-card p-xl text-center space-y-sm">
          <p className="font-title text-title-lg text-on-surface">No matching classrooms</p>
          <p className="font-body text-body-md text-on-surface-muted">
            Try clearing or adjusting your building, room type, or search filters.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery("");
              setBuildingFilter("all");
              setRoomTypeFilter("all");
              setStatusFilter("all");
            }}
            className="px-md py-xs rounded-[10px] border border-border font-label text-label-md text-primary hover:bg-pale-sky"
          >
            Reset Filters
          </button>
        </section>
      ) : viewMode === "grid" ? (
        <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-lg">
          {filteredClassrooms.map((room) => {
            const occPct =
              room.capacity > 0
                ? Math.min(100, Math.round((room.occupancy / room.capacity) * 100))
                : 0;
            const estKwh = Math.round(room.currentPower * 6.5 * 10) / 10;
            const pill = getStatusPill(room.status);

            return (
              <article
                key={room.id}
                className="bg-surface-card border border-border rounded-lg p-lg shadow-sm flex flex-col justify-between gap-md card-hover"
              >
                <div className="flex items-start justify-between gap-sm">
                  <div className="min-w-0">
                    <h2 className="font-title text-title-lg text-on-surface truncate">
                      {room.name}
                    </h2>
                    <p className="font-body text-body-sm text-on-surface-muted truncate">
                      {room.building} · Floor {room.floor} · {room.roomType}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "px-sm py-xs rounded-full font-label text-[11px] font-semibold shrink-0",
                      pill.cls
                    )}
                  >
                    {pill.label}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-sm bg-surface rounded-md p-md border border-border">
                  <div>
                    <p className="font-body text-body-sm text-on-surface-muted">Occupancy</p>
                    <p className="font-title text-title-md text-on-surface tabular-nums">
                      {occPct}% ({room.occupancy}/{room.capacity})
                    </p>
                  </div>
                  <div>
                    <p className="font-body text-body-sm text-on-surface-muted">Energy Usage</p>
                    <p className={cn("font-title text-title-md tabular-nums", pill.energyCls)}>
                      {estKwh} kWh
                    </p>
                  </div>
                </div>

                <p className="font-body text-body-sm text-on-surface-muted tabular-nums">
                  {room.lightsCount} Lights · {room.fansCount} Fans · {room.acCount} AC Units
                </p>

                <div className="flex items-center justify-between gap-sm pt-sm border-t border-border">
                  <Link
                    to={`/classrooms/${room.id}`}
                    className="font-label text-label-md text-primary hover:underline"
                  >
                    View Details →
                  </Link>
                  <div className="flex items-center gap-xs">
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(room)}
                      aria-label={`Edit ${room.name}`}
                      className="p-1.5 rounded-sm text-on-surface-muted hover:text-on-surface hover:bg-pale-sky transition-colors"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingRoom(room)}
                      aria-label={`Delete ${room.name}`}
                      className="p-1.5 rounded-sm text-on-surface-muted hover:text-danger hover:bg-danger-container/60 transition-colors"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      ) : (
        <section className="bg-surface-card border border-border rounded-lg shadow-sm overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border bg-pale-sky">
                <th className="px-md py-sm font-label text-label-md text-on-surface-muted">
                  Classroom
                </th>
                <th className="px-md py-sm font-label text-label-md text-on-surface-muted">
                  Building & Floor
                </th>
                <th className="px-md py-sm font-label text-label-md text-on-surface-muted">
                  Type
                </th>
                <th className="px-md py-sm font-label text-label-md text-on-surface-muted">
                  Occupancy
                </th>
                <th className="px-md py-sm font-label text-label-md text-on-surface-muted">
                  Energy
                </th>
                <th className="px-md py-sm font-label text-label-md text-on-surface-muted">
                  Status
                </th>
                <th className="px-md py-sm font-label text-label-md text-on-surface-muted text-right">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredClassrooms.map((room) => {
                const occPct =
                  room.capacity > 0
                    ? Math.min(100, Math.round((room.occupancy / room.capacity) * 100))
                    : 0;
                const estKwh = Math.round(room.currentPower * 6.5 * 10) / 10;
                const pill = getStatusPill(room.status);
                return (
                  <tr key={room.id} className="hover:bg-pale-sky/40 transition-colors">
                    <td className="px-md py-md font-title text-title-md text-on-surface">
                      {room.name}
                    </td>
                    <td className="px-md py-md font-body text-body-md text-on-surface-muted">
                      {room.building} · Floor {room.floor}
                    </td>
                    <td className="px-md py-md font-body text-body-md text-on-surface-muted">
                      {room.roomType}
                    </td>
                    <td className="px-md py-md font-body text-body-md tabular-nums">
                      {occPct}% ({room.occupancy}/{room.capacity})
                    </td>
                    <td className={cn("px-md py-md font-title text-title-md tabular-nums", pill.energyCls)}>
                      {estKwh} kWh
                    </td>
                    <td className="px-md py-md">
                      <span
                        className={cn(
                          "px-sm py-xs rounded-full font-label text-[11px] font-semibold",
                          pill.cls
                        )}
                      >
                        {pill.label}
                      </span>
                    </td>
                    <td className="px-md py-md text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-xs">
                        <Link
                          to={`/classrooms/${room.id}`}
                          className="font-label text-label-md text-primary hover:underline mr-sm"
                        >
                          Details
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(room)}
                          aria-label={`Edit ${room.name}`}
                          className="p-1.5 rounded-sm text-on-surface-muted hover:text-on-surface hover:bg-pale-sky"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingRoom(room)}
                          aria-label={`Delete ${room.name}`}
                          className="p-1.5 rounded-sm text-on-surface-muted hover:text-danger hover:bg-danger-container/60"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      )}

      <ClassroomFormModal
        isOpen={isFormOpen}
        initialClassroom={editingRoom}
        isSubmitting={isSubmitting}
        onSubmit={handleSaveClassroom}
        onClose={() => {
          setIsFormOpen(false);
          setEditingRoom(null);
        }}
      />

      {deletingRoom && (
        <ConfirmModal
          title={`Delete ${deletingRoom.name}?`}
          description={`This permanently removes ${deletingRoom.name} (${deletingRoom.building}) and its active alerts from your campus.`}
          confirmLabel="Delete Classroom"
          isLoading={isDeleting}
          onConfirm={handleConfirmDelete}
          onCancel={() => setDeletingRoom(null)}
        />
      )}
    </div>
  );
}
