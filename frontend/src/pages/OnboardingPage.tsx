import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  Zap,
  Building2,
  School,
  CheckCircle2,
  Plus,
  Pencil,
  Trash2,
  ArrowRight,
  ArrowLeft,
  Loader2,
  LogOut,
  Users,
  Lightbulb,
  Fan,
  Wind,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/components/ui/Toast";
import { collegeService } from "@/services/collegeService";
import { classroomService } from "@/services/classroomService";
import { CollegeFormFields } from "@/components/college/CollegeFormFields";
import { ClassroomFormFields } from "@/components/classrooms/ClassroomFormFields";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import type { Classroom, ClassroomFormInput, CollegeFormInput } from "@/types";
import { cn } from "@/lib/utils";

export function OnboardingPage() {
  const {
    user,
    college,
    setCollegeState,
    markOnboardingComplete,
    signOut,
  } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [step, setStep] = useState<1 | 2>(() => (college ? 2 : 1));
  const [isSavingCollege, setIsSavingCollege] = useState(false);

  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [isLoadingRooms, setIsLoadingRooms] = useState(false);
  const [isSavingRoom, setIsSavingRoom] = useState(false);
  const [showRoomForm, setShowRoomForm] = useState(true);
  const [editingRoom, setEditingRoom] = useState<Classroom | null>(null);
  const [deletingRoom, setDeletingRoom] = useState<Classroom | null>(null);
  const [isDeletingRoom, setIsDeletingRoom] = useState(false);
  const [isCompleting, setIsCompleting] = useState(false);

  // Sync step & existing classrooms if college already exists (e.g., page reload mid-onboarding)
  useEffect(() => {
    if (college?.id) {
      setIsLoadingRooms(true);
      classroomService
        .getClassrooms(college.id)
        .then((rooms) => {
          setClassrooms(rooms);
          if (rooms.length > 0) {
            setShowRoomForm(false);
          }
        })
        .catch((err) => {
          console.warn("⚠️ Failed to load onboarding classrooms:", err);
        })
        .finally(() => setIsLoadingRooms(false));
    }
  }, [college?.id]);

  const handleSaveCollege = async (input: CollegeFormInput) => {
    if (!user?.id) return;
    setIsSavingCollege(true);
    try {
      const saved = await collegeService.upsertCollegeForOwner(user.id, input);
      setCollegeState(saved);
      showToast({
        title: "Institution Saved",
        message: `${saved.institution_name} has been configured. Now add your classrooms.`,
        type: "success",
      });
      setStep(2);
    } catch (err) {
      showToast({
        title: "Setup Failed",
        message: err instanceof Error ? err.message : "Could not save institution details.",
        type: "error",
        duration: 4500,
      });
    } finally {
      setIsSavingCollege(false);
    }
  };

  const handleSaveClassroom = async (input: ClassroomFormInput) => {
    if (!college?.id) return;
    setIsSavingRoom(true);
    try {
      if (editingRoom) {
        const updated = await classroomService.updateClassroom(
          editingRoom.id,
          college.id,
          input
        );
        setClassrooms((prev) =>
          prev.map((r) => (r.id === updated.id ? updated : r))
        );
        showToast({
          title: "Classroom Updated",
          message: `${updated.name} has been updated.`,
          type: "success",
        });
        setEditingRoom(null);
        setShowRoomForm(false);
      } else {
        const created = await classroomService.createClassroom(college.id, input);
        setClassrooms((prev) => [...prev, created]);
        showToast({
          title: "Classroom Added",
          message: `${created.name} saved to ${college.institution_name}.`,
          type: "success",
        });
        setShowRoomForm(false);
      }
    } catch (err) {
      showToast({
        title: "Classroom Error",
        message: err instanceof Error ? err.message : "Failed to save classroom.",
        type: "error",
        duration: 4500,
      });
    } finally {
      setIsSavingRoom(false);
    }
  };

  const handleConfirmDeleteRoom = async () => {
    if (!deletingRoom || !college?.id) return;
    setIsDeletingRoom(true);
    try {
      await classroomService.deleteClassroom(deletingRoom.id, college.id);
      setClassrooms((prev) => prev.filter((r) => r.id !== deletingRoom.id));
      if (editingRoom?.id === deletingRoom.id) {
        setEditingRoom(null);
      }
      showToast({
        title: "Classroom Deleted",
        message: `${deletingRoom.name} was removed.`,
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
      setIsDeletingRoom(false);
    }
  };

  const handleFinishOnboarding = async () => {
    if (!college?.id) return;
    setIsCompleting(true);
    try {
      await markOnboardingComplete(college.id);
      showToast({
        title: "Campus Ready!",
        message: `Welcome to ${college.institution_name}'s WattWise AI dashboard.`,
        type: "success",
      });
      navigate("/dashboard", { replace: true });
    } catch (err) {
      showToast({
        title: "Could Not Complete Setup",
        message: err instanceof Error ? err.message : "Please try again.",
        type: "error",
      });
    } finally {
      setIsCompleting(false);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    navigate("/", { replace: true });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-watt-green-950/15 via-background to-background">
      {/* Top Bar */}
      <header className="border-b border-border bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary shadow-sm">
              <Zap className="h-5 w-5 text-primary-foreground" />
            </div>
            <div>
              <span className="text-base font-bold text-foreground">WattWise AI</span>
              <span className="ml-2 hidden rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary sm:inline-block">
                Campus Onboarding
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden text-xs text-muted-foreground sm:inline">
              {user?.email}
            </span>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12 space-y-8 animate-fade-in">
        {/* Stepper Indicator */}
        <div className="flex items-center justify-center gap-3 sm:gap-6">
          <button
            type="button"
            onClick={() => setStep(1)}
            className={cn(
              "flex items-center gap-2.5 rounded-full border px-4 py-2 text-xs sm:text-sm font-semibold transition-all",
              step === 1
                ? "border-primary bg-primary text-primary-foreground shadow-sm"
                : "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
            )}
          >
            {step > 1 || college ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary-foreground/20 text-xs">
                1
              </span>
            )}
            <span>1. Institution Setup</span>
          </button>

          <div className="h-px w-8 sm:w-16 bg-border" />

          <div
            className={cn(
              "flex items-center gap-2.5 rounded-full border px-4 py-2 text-xs sm:text-sm font-semibold transition-all",
              step === 2
                ? "border-primary bg-primary text-primary-foreground shadow-sm"
                : "border-border bg-card text-muted-foreground"
            )}
          >
            <span
              className={cn(
                "flex h-5 w-5 items-center justify-center rounded-full text-xs",
                step === 2 ? "bg-primary-foreground/20" : "bg-muted"
              )}
            >
              2
            </span>
            <span>2. Classroom Setup</span>
          </div>
        </div>

        {/* STEP 1: COLLEGE ONBOARDING WIZARD */}
        {step === 1 && (
          <div className="rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-lg space-y-6 animate-slide-up">
            <div className="flex items-start gap-4 border-b border-border pb-5">
              <div className="rounded-2xl bg-primary/10 p-3 shrink-0">
                <Building2 className="h-6 w-6 text-primary" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-foreground">
                  Set Up Your Institution
                </h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  Let's configure your campus to start monitoring energy consumption.
                </p>
              </div>
            </div>

            <CollegeFormFields
              initialCollege={college}
              defaultEmail={user?.email || ""}
              submitLabel="Save & Continue"
              showContinueArrow={true}
              isSubmitting={isSavingCollege}
              onSubmit={handleSaveCollege}
            />
          </div>
        )}

        {/* STEP 2: CLASSROOM CONFIGURATION */}
        {step === 2 && (
          <div className="space-y-6 animate-slide-up">
            <div className="rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-lg space-y-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-border pb-5">
                <div className="flex items-start gap-4">
                  <div className="rounded-2xl bg-primary/10 p-3 shrink-0">
                    <School className="h-6 w-6 text-primary" />
                  </div>
                  <div>
                    <h1 className="text-2xl font-bold text-foreground">
                      Configure Classrooms
                    </h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Add classrooms for{" "}
                      <span className="font-semibold text-foreground">
                        {college?.institution_name || "your institution"}
                      </span>{" "}
                      to begin simulated IoT energy tracking.
                    </p>
                  </div>
                </div>

                {!showRoomForm && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingRoom(null);
                      setShowRoomForm(true);
                    }}
                    className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground shadow-sm hover:bg-primary/90 transition-colors shrink-0"
                  >
                    <Plus className="h-4 w-4" />
                    Add Classroom
                  </button>
                )}
              </div>

              {/* Classroom Add / Edit Form */}
              {showRoomForm && (
                <div className="rounded-2xl border border-primary/20 bg-muted/20 p-4 sm:p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold text-foreground">
                      {editingRoom
                        ? `Edit Classroom: ${editingRoom.name}`
                        : classrooms.length > 0
                        ? "Add Another Classroom"
                        : "Add Your First Classroom"}
                    </h2>
                  </div>

                  <ClassroomFormFields
                    initialClassroom={editingRoom}
                    submitLabel={editingRoom ? "Save Classroom" : "Save Classroom"}
                    isSubmitting={isSavingRoom}
                    onSubmit={handleSaveClassroom}
                    onCancel={
                      classrooms.length > 0 || editingRoom
                        ? () => {
                            setEditingRoom(null);
                            setShowRoomForm(false);
                          }
                        : undefined
                    }
                  />
                </div>
              )}

              {/* Saved Classrooms List */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-foreground">
                    Configured Classrooms ({classrooms.length})
                  </h3>
                  {!showRoomForm && classrooms.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingRoom(null);
                        setShowRoomForm(true);
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Multiple Classrooms
                    </button>
                  )}
                </div>

                {isLoadingRooms ? (
                  <div className="flex items-center justify-center py-8 text-sm text-muted-foreground gap-2">
                    <Loader2 className="h-4 w-4 animate-spin text-primary" />
                    Loading classrooms...
                  </div>
                ) : classrooms.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border bg-muted/20 p-6 text-center text-xs text-muted-foreground">
                    No classrooms added yet. Add classrooms above or click{" "}
                    <span className="font-semibold text-foreground">Skip for Now</span> to set them up later from your dashboard.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {classrooms.map((room) => (
                      <div
                        key={room.id}
                        className="flex flex-col justify-between rounded-xl border border-border bg-card p-4 shadow-xs space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <p className="text-sm font-bold text-foreground">{room.name}</p>
                              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                                {room.roomType}
                              </span>
                            </div>
                            <p className="text-xs text-muted-foreground mt-0.5">
                              {room.building} • Floor {room.floor}
                            </p>
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingRoom(room);
                                setShowRoomForm(true);
                              }}
                              aria-label={`Edit ${room.name}`}
                              className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingRoom(room)}
                              aria-label={`Delete ${room.name}`}
                              className="rounded-lg p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground pt-2 border-t border-border/60">
                          <span className="inline-flex items-center gap-1">
                            <Users className="h-3 w-3 text-primary" />
                            {room.capacity} seats
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Lightbulb className="h-3 w-3 text-amber-500" />
                            {room.lightsCount} lights
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Fan className="h-3 w-3 text-cyan-500" />
                            {room.fansCount} fans
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Wind className="h-3 w-3 text-blue-500" />
                            {room.acCount} AC
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Navigation Footer */}
              <div className="flex flex-col-reverse gap-3 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-border bg-card px-4 py-2 text-xs font-semibold text-foreground hover:bg-muted transition-colors"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back to Institution
                </button>

                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <button
                    type="button"
                    onClick={handleFinishOnboarding}
                    disabled={isCompleting}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-border bg-muted/40 px-4 py-2 text-xs font-semibold text-muted-foreground hover:bg-muted hover:text-foreground transition-colors disabled:opacity-50"
                  >
                    Skip for Now
                  </button>

                  <button
                    type="button"
                    onClick={handleFinishOnboarding}
                    disabled={isCompleting}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground shadow-md shadow-primary/20 hover:bg-primary/90 transition-colors disabled:opacity-50"
                  >
                    {isCompleting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Launching Dashboard...
                      </>
                    ) : (
                      <>
                        Continue to Dashboard
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {deletingRoom && (
        <ConfirmModal
          title={`Delete ${deletingRoom.name}?`}
          description={`Are you sure you want to remove ${deletingRoom.name} (${deletingRoom.building}) from ${college?.institution_name}?`}
          isLoading={isDeletingRoom}
          onConfirm={handleConfirmDeleteRoom}
          onCancel={() => setDeletingRoom(null)}
        />
      )}
    </div>
  );
}
