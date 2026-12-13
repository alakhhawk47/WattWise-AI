import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, Plus, Pencil, Trash2 } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useApp } from "@/context/AppContext";
import { useToast } from "@/components/ui/Toast";
import { collegeService } from "@/services/collegeService";
import { classroomService } from "@/services/classroomService";
import { profileService } from "@/services/profileService";
import { ClassroomFormFields } from "@/components/classrooms/ClassroomFormFields";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { WattWiseLogo } from "@/components/ui/WattWiseLogo";
import { getInitials } from "@/utils";
import type { Classroom, ClassroomFormInput, CollegeFormInput } from "@/types";
import type { InstitutionType } from "@/types/database";
import { cn } from "@/lib/utils";
import sustainabilityLandscapeImg from "@/assets/stitch/sustainability_landscape.jpg";

type OnboardingStep = 1 | 2 | 3 | 4 | 5;

const STEPS: Array<{ id: OnboardingStep; code: string; label: string }> = [
  { id: 1, code: "01", label: "Admin Profile" },
  { id: 2, code: "02", label: "Institution Details" },
  { id: 3, code: "03", label: "Campus Configuration" },
  { id: 4, code: "04", label: "Classroom Setup" },
  { id: 5, code: "05", label: "Review & Finish" },
];

const INSTITUTION_TYPES: InstitutionType[] = [
  "Engineering College",
  "University",
  "School",
  "Other",
];

export function OnboardingPage() {
  const {
    user,
    profile,
    college,
    updateProfileState,
    setCollegeState,
    markOnboardingComplete,
    signOut,
  } = useAuth();
  const { reloadCollegeData } = useApp();
  const { showToast } = useToast();
  const navigate = useNavigate();

  // Resume at Classroom Setup if college record already exists
  const [step, setStep] = useState<OnboardingStep>(() => (college ? 4 : 1));

  // Step 1: Admin Profile state
  const [adminName, setAdminName] = useState(
    profile?.full_name || user?.user_metadata?.full_name || ""
  );
  const adminEmail = profile?.email || user?.email || "";
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  // Steps 2 & 3: Institution + Campus form state
  const [institutionName, setInstitutionName] = useState(college?.institution_name || "");
  const [institutionType, setInstitutionType] = useState<InstitutionType>(
    college?.institution_type || "Engineering College"
  );
  const [campusName, setCampusName] = useState(college?.campus_name || "");
  const [city, setCity] = useState(college?.city || "");
  const [stateName, setStateName] = useState(college?.state || "");
  const [address, setAddress] = useState(college?.address || "");
  const [contactEmail, setContactEmail] = useState(
    college?.contact_email || user?.email || ""
  );
  const [contactPhone, setContactPhone] = useState(college?.contact_phone || "");
  const [buildingCountHint, setBuildingCountHint] = useState("");
  const [campusNotes, setCampusNotes] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSavingCollege, setIsSavingCollege] = useState(false);

  // Step 4: Classroom setup state
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [isLoadingRooms, setIsLoadingRooms] = useState(false);
  const [isSavingRoom, setIsSavingRoom] = useState(false);
  const [showRoomForm, setShowRoomForm] = useState(true);
  const [editingRoom, setEditingRoom] = useState<Classroom | null>(null);
  const [deletingRoom, setDeletingRoom] = useState<Classroom | null>(null);
  const [isDeletingRoom, setIsDeletingRoom] = useState(false);

  // Step 5: Completion state
  const [isCompleting, setIsCompleting] = useState(false);

  useEffect(() => {
    if (profile?.full_name) setAdminName(profile.full_name);
  }, [profile?.full_name]);

  useEffect(() => {
    if (college) {
      setInstitutionName(college.institution_name || "");
      setInstitutionType(college.institution_type || "Engineering College");
      setCampusName(college.campus_name || "");
      setCity(college.city || "");
      setStateName(college.state || "");
      setAddress(college.address || "");
      setContactEmail(college.contact_email || user?.email || "");
      setContactPhone(college.contact_phone || "");
    } else if (user?.email) {
      setContactEmail((prev) => prev || user.email || "");
    }
  }, [college, user?.email]);

  useEffect(() => {
    if (college?.id) {
      setIsLoadingRooms(true);
      classroomService
        .getClassrooms(college.id)
        .then((rooms) => {
          setClassrooms(rooms);
          if (rooms.length > 0) setShowRoomForm(false);
        })
        .catch((err) => {
          console.warn("⚠️ Failed to load onboarding classrooms:", err);
        })
        .finally(() => setIsLoadingRooms(false));
    }
  }, [college?.id]);

  const avatarUrl =
    profile?.avatar_url || user?.user_metadata?.avatar_url || user?.user_metadata?.picture;

  const handleStep1Next = async () => {
    if (user?.id && adminName.trim() && adminName.trim() !== profile?.full_name) {
      setIsSavingProfile(true);
      try {
        const updated = await profileService.updateProfile(user.id, {
          full_name: adminName.trim(),
        });
        updateProfileState({ full_name: updated?.full_name || adminName.trim() });
      } catch (err) {
        console.warn("⚠️ Could not update profile name during onboarding:", err);
      } finally {
        setIsSavingProfile(false);
      }
    }
    setStep(2);
  };

  const handleStep2Next = () => {
    const next: Record<string, string> = {};
    if (!institutionName.trim()) next.institution_name = "College / Institution Name is required.";
    if (!city.trim()) next.city = "City is required.";
    if (!stateName.trim()) next.state = "State is required.";
    if (!address.trim()) next.address = "Full Address is required.";
    if (!contactEmail.trim()) {
      next.contact_email = "Contact Email is required.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim())) {
      next.contact_email = "Please enter a valid email address.";
    }

    setErrors(next);
    if (Object.keys(next).length > 0) return;
    setStep(3);
  };

  const handleSaveCollegeAndContinue = async () => {
    if (!user?.id) return;
    setIsSavingCollege(true);
    try {
      const payload: CollegeFormInput = {
        institution_name: institutionName.trim(),
        institution_type: institutionType,
        campus_name: campusName.trim() || "Main Campus",
        city: city.trim(),
        state: stateName.trim(),
        address: address.trim(),
        contact_email: contactEmail.trim(),
        contact_phone: contactPhone.trim(),
      };
      const saved = await collegeService.upsertCollegeForOwner(user.id, payload);
      setCollegeState(saved);
      showToast({
        title: "Institution Saved",
        message: `${saved.institution_name} saved to your account. Next, add classrooms.`,
        type: "success",
      });
      setStep(4);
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
        const updated = await classroomService.updateClassroom(editingRoom.id, college.id, input);
        setClassrooms((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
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
      if (editingRoom?.id === deletingRoom.id) setEditingRoom(null);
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
      await reloadCollegeData();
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

  const inputClass = (err?: string) =>
    cn(
      "w-full min-h-[42px] px-3.5 py-2.5 rounded-[10px] border bg-surface text-body-md text-on-surface placeholder:text-on-surface-muted focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15 transition-colors",
      err ? "border-danger focus:border-danger" : "border-border"
    );

  const distinctBuildings = new Set(classrooms.map((c) => c.building)).size || (buildingCountHint ? Number(buildingCountHint) : 0);

  return (
    <div className="relative min-h-screen flex items-center justify-center p-md md:p-xl font-body text-on-surface antialiased">
      <img
        src={sustainabilityLandscapeImg}
        alt="Scenic mountain background"
        className="fixed inset-0 w-full h-full object-cover"
      />
      <div className="fixed inset-0 bg-primary/40" aria-hidden="true" />

      <div className="relative z-10 w-full max-w-[1060px] bg-surface-card border border-border rounded-xl shadow-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Left Progress Sidebar */}
        <aside className="lg:col-span-4 bg-surface border-b lg:border-b-0 lg:border-r border-border p-lg md:p-xl flex flex-col justify-between gap-lg">
          <div className="flex flex-col gap-lg">
            <WattWiseLogo />

            <div>
              <h1 className="font-display text-headline-md text-on-surface">
                Set Up Your Institution
              </h1>
              <p className="font-body text-body-sm text-on-surface-muted mt-xs">
                Let&apos;s configure your campus to start monitoring energy consumption.
              </p>
            </div>

            <ol className="flex flex-col gap-xs" aria-label="Onboarding progress">
              {STEPS.map((s) => {
                const isCurrent = step === s.id;
                const isDone = step > s.id;
                return (
                  <li
                    key={s.id}
                    className={cn(
                      "flex items-center gap-sm px-sm py-sm rounded-sm transition-colors",
                      isCurrent && "bg-mist-blue/70"
                    )}
                  >
                    <span
                      className={cn(
                        "w-6 h-6 rounded-full font-label text-[11px] inline-flex items-center justify-center shrink-0",
                        isCurrent
                          ? "bg-primary text-on-primary"
                          : isDone
                            ? "bg-efficient-container text-on-efficient-container"
                            : "bg-surface-card border border-border text-on-surface-muted"
                      )}
                    >
                      {isDone ? "✓" : s.code}
                    </span>
                    <span
                      className={cn(
                        isCurrent
                          ? "font-label text-label-md text-on-surface font-semibold"
                          : isDone
                            ? "font-body text-body-md text-on-surface"
                            : "font-body text-body-md text-on-surface-muted"
                      )}
                    >
                      {s.label}
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>

          <div className="flex flex-col gap-sm pt-md border-t border-border">
            <p className="font-body text-body-sm text-on-surface-muted">
              Set up your campus workspace to monitor consumption and track efficiency.
            </p>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-xs font-label text-label-md text-on-surface-muted hover:text-danger transition-colors w-fit"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                logout
              </span>
              Sign Out
            </button>
          </div>
        </aside>

        {/* Right Active Form Panel */}
        <main className="lg:col-span-8 p-lg md:p-xl flex flex-col justify-between gap-lg bg-surface-card">
          {/* STEP 1: ADMIN PROFILE */}
          {step === 1 && (
            <section className="flex flex-col gap-lg">
              <div>
                <span className="font-label text-label-sm uppercase tracking-wider text-terracotta-deep">
                  Step 01 of 05
                </span>
                <h2 className="font-display text-headline-md text-on-surface mt-xs">Admin Profile</h2>
                <p className="font-body text-body-md text-on-surface-muted">
                  Confirm your administrator details synced from Google OAuth.
                </p>
              </div>

              <div className="flex items-center gap-md p-md rounded-lg bg-surface border border-border">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={adminName || "Admin"}
                    className="w-14 h-14 rounded-full object-cover border border-border shrink-0"
                  />
                ) : (
                  <span className="w-14 h-14 rounded-full bg-primary text-on-primary font-display text-headline-sm inline-flex items-center justify-center shrink-0">
                    {getInitials(adminName || adminEmail || "A")}
                  </span>
                )}
                <div className="min-w-0">
                  <p className="font-title text-title-md text-on-surface truncate">
                    {adminName || "Campus Administrator"}
                  </p>
                  <p className="font-body text-body-sm text-on-surface-muted truncate">
                    Synced from your signed-in Google account
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-md">
                <label className="flex flex-col gap-xs">
                  <span className="font-label text-label-md text-on-surface">Full Name</span>
                  <input
                    type="text"
                    value={adminName}
                    onChange={(e) => setAdminName(e.target.value)}
                    placeholder="Enter your full name"
                    className={inputClass()}
                  />
                </label>
                <label className="flex flex-col gap-xs">
                  <span className="font-label text-label-md text-on-surface">Account Email</span>
                  <input
                    type="email"
                    value={adminEmail}
                    disabled
                    className="w-full min-h-[42px] px-3.5 py-2.5 rounded-[10px] border border-border bg-pale-sky/50 text-body-md text-on-surface-muted cursor-not-allowed"
                  />
                </label>
              </div>

              <div className="flex items-center justify-end pt-md border-t border-border">
                <button
                  type="button"
                  onClick={handleStep1Next}
                  disabled={isSavingProfile}
                  className="px-5 py-2.5 min-h-[42px] rounded-xl bg-primary text-on-primary font-label text-label-md font-semibold hover:bg-primary/90 shadow-xs inline-flex items-center gap-2 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {isSavingProfile && <Loader2 className="h-4 w-4 animate-spin" />}
                  Next →
                </button>
              </div>
            </section>
          )}

          {/* STEP 2: INSTITUTION DETAILS */}
          {step === 2 && (
            <section className="flex flex-col gap-lg">
              <div>
                <span className="font-label text-label-sm uppercase tracking-wider text-terracotta-deep">
                  Step 02 of 05
                </span>
                <h2 className="font-display text-headline-md text-on-surface mt-xs">
                  Institution Details
                </h2>
                <p className="font-body text-body-md text-on-surface-muted">
                  Tell us about your college, university, or campus institution.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-md">
                <div className="flex flex-col gap-xs md:col-span-2">
                  <label className="font-label text-label-md text-on-surface">
                    College / Institution Name <span className="text-terracotta-deep">*</span>
                  </label>
                  <input
                    type="text"
                    value={institutionName}
                    onChange={(e) => setInstitutionName(e.target.value)}
                    placeholder="e.g., Green Valley Institute of Technology"
                    className={inputClass(errors.institution_name)}
                  />
                  {errors.institution_name && (
                    <p className="text-xs text-danger">{errors.institution_name}</p>
                  )}
                </div>

                <div className="flex flex-col gap-xs">
                  <label className="font-label text-label-md text-on-surface">
                    Institution Type <span className="text-terracotta-deep">*</span>
                  </label>
                  <select
                    value={institutionType}
                    onChange={(e) => setInstitutionType(e.target.value as InstitutionType)}
                    className={inputClass()}
                  >
                    {INSTITUTION_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-xs">
                  <label className="font-label text-label-md text-on-surface">
                    Contact Email <span className="text-terracotta-deep">*</span>
                  </label>
                  <input
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="facilities@institution.edu"
                    className={inputClass(errors.contact_email)}
                  />
                  {errors.contact_email && (
                    <p className="text-xs text-danger">{errors.contact_email}</p>
                  )}
                </div>

                <div className="flex flex-col gap-xs">
                  <label className="font-label text-label-md text-on-surface">
                    City <span className="text-terracotta-deep">*</span>
                  </label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="e.g., Bengaluru"
                    className={inputClass(errors.city)}
                  />
                  {errors.city && <p className="text-xs text-danger">{errors.city}</p>}
                </div>

                <div className="flex flex-col gap-xs">
                  <label className="font-label text-label-md text-on-surface">
                    State <span className="text-terracotta-deep">*</span>
                  </label>
                  <input
                    type="text"
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    placeholder="e.g., Karnataka"
                    className={inputClass(errors.state)}
                  />
                  {errors.state && <p className="text-xs text-danger">{errors.state}</p>}
                </div>

                <div className="flex flex-col gap-xs md:col-span-2">
                  <label className="font-label text-label-md text-on-surface">
                    Full Address <span className="text-terracotta-deep">*</span>
                  </label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Street, Sector, Pin Code"
                    className={inputClass(errors.address)}
                  />
                  {errors.address && <p className="text-xs text-danger">{errors.address}</p>}
                </div>

                <div className="flex flex-col gap-xs md:col-span-2">
                  <label className="font-label text-label-md text-on-surface">
                    Contact Phone <span className="font-normal text-on-surface-muted">(Optional)</span>
                  </label>
                  <input
                    type="tel"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className={inputClass()}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-md border-t border-border">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-md py-sm min-h-[42px] rounded-[10px] border border-border font-label text-label-md text-on-surface hover:bg-pale-sky"
                >
                  ← Back
                </button>
                <button
                  type="button"
                  onClick={handleStep2Next}
                  className="px-5 py-2.5 min-h-[42px] rounded-xl bg-primary text-on-primary font-label text-label-md font-semibold hover:bg-primary/90 shadow-xs transition-colors cursor-pointer"
                >
                  Next →
                </button>
              </div>
            </section>
          )}

          {/* STEP 3: CAMPUS CONFIGURATION */}
          {step === 3 && (
            <section className="flex flex-col gap-lg">
              <div>
                <span className="font-label text-label-sm uppercase tracking-wider text-terracotta-deep">
                  Step 03 of 05
                </span>
                <h2 className="font-display text-headline-md text-on-surface mt-xs">
                  Campus Configuration
                </h2>
                <p className="font-body text-body-md text-on-surface-muted">
                  Save your campus details before setting up classrooms.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-md">
                <label className="flex flex-col gap-xs">
                  <span className="font-label text-label-md text-on-surface">
                    Campus Name <span className="font-normal text-on-surface-muted">(Defaults to Main Campus)</span>
                  </span>
                  <input
                    type="text"
                    value={campusName}
                    onChange={(e) => setCampusName(e.target.value)}
                    placeholder="Main Campus / North Academic Campus"
                    className={inputClass()}
                  />
                </label>

                <label className="flex flex-col gap-xs">
                  <span className="font-label text-label-md text-on-surface">
                    Estimated Building Count (optional)
                  </span>
                  <input
                    type="number"
                    min={1}
                    value={buildingCountHint}
                    onChange={(e) => setBuildingCountHint(e.target.value)}
                    placeholder="e.g., 4"
                    className={inputClass()}
                  />
                </label>

                <label className="flex flex-col gap-xs md:col-span-2">
                  <span className="font-label text-label-md text-on-surface">
                    Operational Notes (optional)
                  </span>
                  <textarea
                    rows={3}
                    value={campusNotes}
                    onChange={(e) => setCampusNotes(e.target.value)}
                    placeholder="e.g., Typical lecture hours 08:30 AM to 05:30 PM across Science & Engineering blocks."
                    className="w-full px-3.5 py-2.5 rounded-[10px] border border-border bg-surface text-body-md text-on-surface placeholder:text-on-surface-muted focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
                  />
                </label>
              </div>

              <div className="flex items-center justify-between pt-md border-t border-border">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  disabled={isSavingCollege}
                  className="px-md py-sm min-h-[42px] rounded-[10px] border border-border font-label text-label-md text-on-surface hover:bg-pale-sky disabled:opacity-50"
                >
                  ← Back
                </button>
                <button
                  type="button"
                  onClick={handleSaveCollegeAndContinue}
                  disabled={isSavingCollege}
                  className="px-5 py-2.5 min-h-[42px] rounded-xl bg-primary text-on-primary font-label text-label-md font-semibold hover:bg-primary/90 shadow-xs inline-flex items-center gap-2 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {isSavingCollege && <Loader2 className="h-4 w-4 animate-spin" />}
                  {isSavingCollege ? "Saving..." : "Save & Continue →"}
                </button>
              </div>
            </section>
          )}

          {/* STEP 4: CLASSROOM SETUP */}
          {step === 4 && (
            <section className="flex flex-col gap-md">
              <div className="flex flex-wrap items-start justify-between gap-sm">
                <div>
                  <span className="font-label text-label-sm uppercase tracking-wider text-terracotta-deep">
                    Step 04 of 05
                  </span>
                  <h2 className="font-display text-headline-md text-on-surface mt-xs">
                    Classroom Setup
                  </h2>
                  <p className="font-body text-body-sm text-on-surface-muted">
                    Add classrooms for {college?.institution_name || "your campus"} or skip for now.
                  </p>
                </div>

                {!showRoomForm && !editingRoom && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingRoom(null);
                      setShowRoomForm(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-md py-xs min-h-[38px] rounded-[10px] border border-border bg-surface-card font-label text-label-md text-on-surface hover:bg-pale-sky"
                  >
                    <Plus className="h-4 w-4" />
                    Add Classroom
                  </button>
                )}
              </div>

              {isLoadingRooms ? (
                <div className="flex items-center gap-2 py-md text-body-sm text-on-surface-muted">
                  <Loader2 className="h-4 w-4 animate-spin text-primary" />
                  Loading saved classrooms...
                </div>
              ) : classrooms.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-sm">
                  {classrooms.map((room) => (
                    <div
                      key={room.id}
                      className="p-sm rounded-lg bg-pale-sky border border-border flex items-start justify-between gap-sm"
                    >
                      <div className="min-w-0">
                        <p className="font-title text-title-md text-on-surface truncate">
                          {room.name} · {room.building}
                        </p>
                        <p className="font-body text-body-sm text-on-surface-muted truncate">
                          {room.roomType} · {room.lightsCount} Lights, {room.fansCount} Fans, {room.acCount} AC
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingRoom(room);
                            setShowRoomForm(true);
                          }}
                          aria-label={`Edit ${room.name}`}
                          className="p-1.5 rounded-sm text-on-surface-muted hover:text-primary hover:bg-surface-card transition-colors"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingRoom(room)}
                          aria-label={`Delete ${room.name}`}
                          className="p-1.5 rounded-sm text-on-surface-muted hover:text-danger hover:bg-danger-container/60 transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {(showRoomForm || editingRoom) && (
                <div className="p-md rounded-lg bg-surface border border-border">
                  <h3 className="font-title text-title-md text-on-surface mb-sm">
                    {editingRoom ? `Edit ${editingRoom.name}` : "New Classroom"}
                  </h3>
                  <ClassroomFormFields
                    initialClassroom={editingRoom}
                    isSubmitting={isSavingRoom}
                    submitLabel={editingRoom ? "Save Classroom Changes" : "Save Classroom"}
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

              <div className="flex flex-wrap items-center justify-between gap-sm pt-md border-t border-border">
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="px-md py-sm min-h-[42px] rounded-[10px] border border-border font-label text-label-md text-on-surface hover:bg-pale-sky"
                >
                  ← Back to Campus
                </button>
                <div className="flex items-center gap-sm">
                  <button
                    type="button"
                    onClick={() => setStep(5)}
                    className="px-md py-sm min-h-[42px] rounded-[10px] text-on-surface-muted hover:text-on-surface font-label text-label-md"
                  >
                    Skip for Now
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep(5)}
                    className="px-5 py-2.5 min-h-[42px] rounded-xl bg-primary text-on-primary font-label text-label-md font-semibold hover:bg-primary/90 shadow-xs transition-colors cursor-pointer"
                  >
                    Continue →
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* STEP 5: REVIEW & FINISH */}
          {step === 5 && (
            <section className="flex flex-col gap-lg">
              <div>
                <span className="font-label text-label-sm uppercase tracking-wider text-terracotta-deep">
                  Step 05 of 05
                </span>
                <h2 className="font-display text-headline-md text-on-surface mt-xs">
                  Review & Finish
                </h2>
                <p className="font-body text-body-md text-on-surface-muted">
                  Your campus workspace is configured and ready to launch.
                </p>
              </div>

              <div className="bg-surface border border-border rounded-2xl p-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-3 border-b border-border pb-sm">
                  <p className="font-label text-[11px] uppercase tracking-wider text-on-surface-muted">
                    INSTITUTION
                  </p>
                  <p className="font-display text-headline-sm text-on-surface mt-0.5">
                    {college?.institution_name || institutionName}
                  </p>
                  <p className="font-body text-body-sm text-on-surface-muted">
                    {college?.institution_type || institutionType} · {college?.campus_name || campusName || "Main Campus"} · {college?.city || city}, {college?.state || stateName}
                  </p>
                </div>
                <div>
                  <p className="font-body text-body-sm text-on-surface-muted">Buildings Configured</p>
                  <p className="font-display text-headline-md text-primary tabular-nums mt-0.5">
                    {distinctBuildings}
                  </p>
                </div>
                <div>
                  <p className="font-body text-body-sm text-on-surface-muted">Classrooms Added</p>
                  <p className="font-display text-headline-md text-primary tabular-nums mt-0.5">
                    {classrooms.length}
                  </p>
                </div>
                <div>
                  <p className="font-body text-body-sm text-on-surface-muted">Workspace Status</p>
                  <p className="font-title text-title-md text-efficient mt-1">Ready</p>
                </div>
              </div>

              <div className="flex items-center justify-between pt-md border-t border-border">
                <button
                  type="button"
                  onClick={() => setStep(4)}
                  disabled={isCompleting}
                  className="px-md py-sm min-h-[42px] rounded-[10px] border border-border font-label text-label-md text-on-surface hover:bg-pale-sky disabled:opacity-50"
                >
                  ← Back
                </button>
                <button
                  type="button"
                  onClick={handleFinishOnboarding}
                  disabled={isCompleting}
                  className="px-6 py-2.5 min-h-[42px] inline-flex items-center gap-2 rounded-xl bg-primary text-on-primary font-label text-label-md font-semibold hover:bg-primary/90 shadow-xs disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {isCompleting && <Loader2 className="h-4 w-4 animate-spin" />}
                  {isCompleting ? "Launching..." : "Continue to Dashboard →"}
                </button>
              </div>
            </section>
          )}
        </main>
      </div>

      {deletingRoom && (
        <ConfirmModal
          title={`Remove ${deletingRoom.name}?`}
          description={`This removes ${deletingRoom.name} from ${college?.institution_name || "your campus"}.`}
          confirmLabel="Remove Classroom"
          isLoading={isDeletingRoom}
          onConfirm={handleConfirmDeleteRoom}
          onCancel={() => setDeletingRoom(null)}
        />
      )}
    </div>
  );
}
