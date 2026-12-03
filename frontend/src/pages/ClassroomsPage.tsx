// Classrooms Page — Dynamic College-Scoped Classroom Management
// Search, filter by building/status, and full CRUD (Add, Edit, Delete with confirmation)

import { useState, useMemo } from "react";
import {
  School,
  Filter,
  Plus,
  Search,
  Building2,
  Pencil,
  Trash2,
  X,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useApp } from "@/context/AppContext";
import { useToast } from "@/components/ui/Toast";
import { ClassroomCard } from "@/components/dashboard/ClassroomCard";
import { ClassroomFormModal } from "@/components/classrooms/ClassroomFormModal";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import type { Classroom, ClassroomFormInput, ClassroomStatus } from "@/types";
import { cn } from "@/lib/utils";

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

  const filteredClassrooms = classrooms.filter((room) => {
    const matchesStatus = statusFilter === "all" || room.status === statusFilter;
    const matchesBuilding =
      buildingFilter === "all" || room.building === buildingFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      room.name.toLowerCase().includes(q) ||
      room.building.toLowerCase().includes(q) ||
      room.roomType.toLowerCase().includes(q) ||
      room.status.toLowerCase().includes(q);
    return matchesStatus && matchesBuilding && matchesSearch;
  });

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
      if (buildingFilter !== "all" && !classrooms.some((r) => r.id !== deletingRoom.id && r.building === buildingFilter)) {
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
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-primary/10 p-2.5">
            <School className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-foreground">Classrooms Management</h1>
            <p className="text-sm text-muted-foreground">
              {college?.institution_name || "Your Institution"} ·{" "}
              <span className="font-semibold text-foreground font-mono">
                {classrooms.length}
              </span>{" "}
              configured {classrooms.length === 1 ? "classroom" : "classrooms"}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleOpenAdd}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-xs font-semibold text-primary-foreground shadow-sm hover:bg-primary/90 transition-colors shrink-0"
        >
          <Plus className="h-4 w-4" />
          Add Classroom
        </button>
      </div>

      {/* Search, Building Filter & Status Filter Bar */}
      {classrooms.length > 0 && (
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center flex-1">
            {/* Search input */}
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search classrooms, buildings, types..."
                aria-label="Search classrooms"
                className="h-11 w-full rounded-xl border border-input bg-card pl-9 pr-8 text-xs sm:text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear classroom search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-1"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Building Filter */}
            <div className="relative min-w-[180px]">
              <Building2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <select
                value={buildingFilter}
                onChange={(e) => setBuildingFilter(e.target.value)}
                aria-label="Filter by building"
                className="h-11 w-full rounded-xl border border-input bg-card pl-9 pr-3 text-xs sm:text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="all">All Buildings ({buildings.length})</option>
                {buildings.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Status Filter Buttons */}
          <div className="flex max-w-full items-center gap-2 overflow-x-auto pb-1 lg:pb-0">
            <div className="inline-flex rounded-xl border border-border bg-card p-1 text-xs shrink-0">
              <button
                onClick={() => setStatusFilter("all")}
                className={cn(
                  "rounded-lg px-3 py-2 min-h-[38px] font-medium transition-colors whitespace-nowrap",
                  statusFilter === "all"
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                All ({classrooms.length})
              </button>
              <button
                onClick={() => setStatusFilter("normal")}
                className={cn(
                  "rounded-lg px-3 py-2 min-h-[38px] font-medium transition-colors whitespace-nowrap",
                  statusFilter === "normal"
                    ? "bg-emerald-500 text-white"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                Normal ({classrooms.filter((c) => c.status === "normal").length})
              </button>
              <button
                onClick={() => setStatusFilter("warning")}
                className={cn(
                  "rounded-lg px-3 py-2 min-h-[38px] font-medium transition-colors whitespace-nowrap",
                  statusFilter === "warning"
                    ? "bg-amber-500 text-white"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                Warning ({classrooms.filter((c) => c.status === "warning").length})
              </button>
              <button
                onClick={() => setStatusFilter("high-usage")}
                className={cn(
                  "rounded-lg px-3 py-2 min-h-[38px] font-medium transition-colors whitespace-nowrap",
                  statusFilter === "high-usage"
                    ? "bg-red-500 text-white"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                High Usage ({classrooms.filter((c) => c.status === "high-usage").length})
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Classroom Cards Grid or Empty States */}
      {classrooms.length === 0 ? (
        <div className="flex min-h-[320px] flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card p-8 text-center space-y-4">
          <div className="rounded-2xl bg-primary/10 p-4">
            <School className="h-10 w-10 text-primary" />
          </div>
          <div className="space-y-1 max-w-md">
            <h3 className="text-lg font-bold text-foreground">No classrooms added yet.</h3>
            <p className="text-xs text-muted-foreground">
              Add your first classroom to configure electrical loads and start monitoring
              energy consumption for {college?.institution_name || "your campus"}.
            </p>
          </div>
          <button
            type="button"
            onClick={handleOpenAdd}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-xs font-semibold text-primary-foreground shadow hover:bg-primary/90 transition-colors"
          >
            <Plus className="h-4 w-4" />
            Add Your First Classroom
          </button>
        </div>
      ) : filteredClassrooms.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredClassrooms.map((room) => (
            <div key={room.id} className="space-y-2">
              <ClassroomCard classroom={room} />
              <div className="flex items-center justify-between gap-2 px-1">
                <span className="truncate text-[11px] text-muted-foreground">
                  {room.lightsCount}L · {room.fansCount}F · {room.acCount}AC
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(room)}
                    aria-label={`Edit ${room.name}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1 text-[11px] font-medium text-foreground hover:bg-muted transition-colors"
                  >
                    <Pencil className="h-3 w-3" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingRoom(room)}
                    aria-label={`Delete ${room.name}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 dark:border-red-500/20 bg-red-50/50 dark:bg-red-500/10 px-2.5 py-1 text-[11px] font-medium text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-500/20 transition-colors"
                  >
                    <Trash2 className="h-3 w-3" />
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="flex min-h-[280px] flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card p-8 text-center">
          <Filter className="h-10 w-10 text-muted-foreground/40 mb-3" />
          <h3 className="text-base font-semibold text-foreground">
            No classrooms match your filters
          </h3>
          <p className="text-xs text-muted-foreground mt-1">
            Try resetting your building filter, status filter, or search query.
          </p>
          <button
            onClick={() => {
              setStatusFilter("all");
              setBuildingFilter("all");
              setSearchQuery("");
            }}
            className="mt-4 rounded-xl bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:bg-primary/90"
          >
            Reset Filters
          </button>
        </div>
      )}

      {/* Add / Edit Classroom Modal */}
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

      {/* Delete Confirmation Modal */}
      {deletingRoom && (
        <ConfirmModal
          title={`Delete ${deletingRoom.name}?`}
          description={`Deleting ${deletingRoom.name} (${deletingRoom.building}) will permanently remove its classroom configuration, associated alerts, AI recommendations, and simulated sensor readings.`}
          isLoading={isDeleting}
          onConfirm={handleConfirmDelete}
          onCancel={() => setDeletingRoom(null)}
        />
      )}
    </div>
  );
}
