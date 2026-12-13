import { useState, useEffect } from "react";
import { Loader2, Save, Pencil, X, CheckCircle2 } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useApp } from "@/context/AppContext";
import { useToast } from "@/components/ui/Toast";
import { collegeService } from "@/services/collegeService";
import type { InstitutionType } from "@/types/database";
import { cn } from "@/lib/utils";

const INSTITUTION_TYPES: InstitutionType[] = [
  "Engineering College",
  "University",
  "School",
  "Other",
];

export function InstitutionProfilePage() {
  const { user, college, setCollegeState } = useAuth();
  const { classrooms } = useApp();
  const { showToast } = useToast();

  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);

  const [institutionName, setInstitutionName] = useState("");
  const [institutionType, setInstitutionType] = useState<InstitutionType>("Engineering College");
  const [campusName, setCampusName] = useState("");
  const [city, setCity] = useState("");
  const [stateName, setStateName] = useState("");
  const [address, setAddress] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (college) {
      setInstitutionName(college.institution_name || "");
      setInstitutionType(college.institution_type || "Engineering College");
      setCampusName(college.campus_name || "");
      setCity(college.city || "");
      setStateName(college.state || "");
      setAddress(college.address || "");
      setContactEmail(college.contact_email || "");
      setContactPhone(college.contact_phone || "");
    }
  }, [college]);

  const totalCapacity = classrooms.reduce((sum, r) => sum + r.capacity, 0);

  const handleCancel = () => {
    if (college) {
      setInstitutionName(college.institution_name || "");
      setInstitutionType(college.institution_type || "Engineering College");
      setCampusName(college.campus_name || "");
      setCity(college.city || "");
      setStateName(college.state || "");
      setAddress(college.address || "");
      setContactEmail(college.contact_email || "");
      setContactPhone(college.contact_phone || "");
    }
    setErrors({});
    setIsEditing(false);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!college?.id || !user?.id) return;

    const next: Record<string, string> = {};
    if (!institutionName.trim()) next.institution_name = "Institution Name is required.";
    if (!city.trim()) next.city = "City is required.";
    if (!stateName.trim()) next.state = "State is required.";
    if (!address.trim()) next.address = "Address is required.";
    if (!contactEmail.trim()) {
      next.contact_email = "Contact Email is required.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim())) {
      next.contact_email = "Enter a valid email address.";
    }

    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setIsSaving(true);
    try {
      const updated = await collegeService.updateCollege(college.id, user.id, {
        institution_name: institutionName.trim(),
        institution_type: institutionType,
        campus_name: campusName.trim() || "Main Campus",
        city: city.trim(),
        state: stateName.trim(),
        address: address.trim(),
        contact_email: contactEmail.trim(),
        contact_phone: contactPhone.trim(),
      });
      setCollegeState(updated);
      setIsEditing(false);
      setSavedBanner(true);
      window.setTimeout(() => setSavedBanner(false), 4500);
      showToast({
        title: "Institution Updated",
        message: `${updated.institution_name} details saved.`,
        type: "success",
      });
    } catch (err) {
      showToast({
        title: "Update Failed",
        message: err instanceof Error ? err.message : "Could not save institution details.",
        type: "error",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const fieldClass = (err?: string) =>
    cn(
      "w-full px-3.5 py-2.5 min-h-[42px] rounded-[10px] border text-body-md transition-colors focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15",
      isEditing
        ? "bg-surface-card text-on-surface border-border"
        : "bg-surface text-on-surface border-border/80 opacity-85 cursor-default",
      err && "border-danger"
    );

  return (
    <div className="flex flex-col gap-lg animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-md">
        <div>
          <h1 className="font-display text-headline-md md:text-headline-lg-mobile text-on-surface">
            Institution Profile
          </h1>
          <p className="font-body text-body-md text-on-surface-muted mt-xs">
            Manage the campus metadata and contact directory associated with your account.
          </p>
        </div>

        {!isEditing && (
          <button
            type="button"
            onClick={() => setIsEditing(true)}
            className="px-4 py-2 min-h-[42px] inline-flex items-center gap-2 rounded-xl bg-primary text-on-primary font-label text-label-md font-semibold hover:bg-primary/90 shadow-xs w-fit transition-colors cursor-pointer"
          >
            <Pencil className="h-4 w-4" />
            Edit Details
          </button>
        )}
      </div>

      {savedBanner && (
        <div
          role="status"
          className="rounded-lg bg-efficient-container border border-efficient/40 p-md flex items-center gap-sm animate-fade-in"
        >
          <CheckCircle2 className="h-5 w-5 text-efficient shrink-0" />
          <p className="font-body text-body-md text-on-efficient-container">
            Institution details saved. Updated campus identity is now reflected across your
            dashboard and PDF reports.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-lg items-start">
        {/* Left Deep Slate Overview Card */}
        <aside className="lg:col-span-4 bg-primary text-on-primary rounded-lg p-lg shadow-sm flex flex-col gap-lg">
          <div>
            <span className="px-sm py-xs rounded-full bg-slate-blue text-on-slate-blue font-label text-label-sm">
              Institution Overview
            </span>
            <h2 className="font-display text-headline-sm text-on-primary mt-md">
              {college?.institution_name || "Your Institution"}
            </h2>
            <p className="font-body text-body-sm text-mist-blue mt-xs">
              {college?.campus_name || "Main Campus"} ·{" "}
              {college?.institution_type || "Educational Institution"}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-md pt-md border-t border-mist-blue/20">
            <div>
              <p className="font-body text-body-sm text-mist-blue">Total Classrooms</p>
              <p className="font-display text-headline-md text-on-primary tabular-nums mt-0.5">
                {classrooms.length}
              </p>
            </div>
            <div>
              <p className="font-body text-body-sm text-mist-blue">Total Capacity</p>
              <p className="font-display text-headline-md text-on-primary tabular-nums mt-0.5">
                {totalCapacity}
              </p>
            </div>
            <div className="col-span-2">
              <p className="font-body text-body-sm text-mist-blue">Campus Location</p>
              <p className="font-title text-title-md text-on-primary mt-0.5">
                {[college?.city, college?.state].filter(Boolean).join(", ") || "Location not set"}
              </p>
            </div>
          </div>
        </aside>

        {/* Right Editable Sections */}
        <form onSubmit={handleSave} className="lg:col-span-8 flex flex-col gap-lg" noValidate>
          <section className="bg-surface-card border border-border rounded-lg p-lg shadow-sm flex flex-col gap-md">
            <h2 className="font-display text-headline-sm text-on-surface border-b border-border pb-sm">
              Institution Information
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-md">
              <div className="flex flex-col gap-xs md:col-span-2">
                <label className="font-label text-label-md text-on-surface-muted">
                  Institution Name <span className="text-terracotta-deep">*</span>
                </label>
                <input
                  type="text"
                  disabled={!isEditing}
                  value={institutionName}
                  onChange={(e) => setInstitutionName(e.target.value)}
                  className={fieldClass(errors.institution_name)}
                />
                {errors.institution_name && (
                  <p className="text-xs text-danger">{errors.institution_name}</p>
                )}
              </div>

              <div className="flex flex-col gap-xs">
                <label className="font-label text-label-md text-on-surface-muted">
                  Institution Type
                </label>
                <select
                  disabled={!isEditing}
                  value={institutionType}
                  onChange={(e) => setInstitutionType(e.target.value as InstitutionType)}
                  className={fieldClass()}
                >
                  {INSTITUTION_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-xs">
                <label className="font-label text-label-md text-on-surface-muted">Campus Name</label>
                <input
                  type="text"
                  disabled={!isEditing}
                  value={campusName}
                  onChange={(e) => setCampusName(e.target.value)}
                  className={fieldClass()}
                />
              </div>

              <div className="flex flex-col gap-xs">
                <label className="font-label text-label-md text-on-surface-muted">
                  City <span className="text-terracotta-deep">*</span>
                </label>
                <input
                  type="text"
                  disabled={!isEditing}
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className={fieldClass(errors.city)}
                />
                {errors.city && <p className="text-xs text-danger">{errors.city}</p>}
              </div>

              <div className="flex flex-col gap-xs">
                <label className="font-label text-label-md text-on-surface-muted">
                  State <span className="text-terracotta-deep">*</span>
                </label>
                <input
                  type="text"
                  disabled={!isEditing}
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  className={fieldClass(errors.state)}
                />
                {errors.state && <p className="text-xs text-danger">{errors.state}</p>}
              </div>

              <div className="flex flex-col gap-xs md:col-span-2">
                <label className="font-label text-label-md text-on-surface-muted">
                  Address <span className="text-terracotta-deep">*</span>
                </label>
                <input
                  type="text"
                  disabled={!isEditing}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className={fieldClass(errors.address)}
                />
                {errors.address && <p className="text-xs text-danger">{errors.address}</p>}
              </div>
            </div>
          </section>

          <section className="bg-surface-card border border-border rounded-lg p-lg shadow-sm flex flex-col gap-md">
            <h2 className="font-display text-headline-sm text-on-surface border-b border-border pb-sm">
              Contact Information
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-md">
              <div className="flex flex-col gap-xs">
                <label className="font-label text-label-md text-on-surface-muted">
                  Contact Email <span className="text-terracotta-deep">*</span>
                </label>
                <input
                  type="email"
                  disabled={!isEditing}
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  className={fieldClass(errors.contact_email)}
                />
                {errors.contact_email && (
                  <p className="text-xs text-danger">{errors.contact_email}</p>
                )}
              </div>

              <div className="flex flex-col gap-xs">
                <label className="font-label text-label-md text-on-surface-muted">
                  Contact Phone (optional)
                </label>
                <input
                  type="tel"
                  disabled={!isEditing}
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  className={fieldClass()}
                />
              </div>
            </div>

            {isEditing && (
              <div className="flex flex-wrap items-center justify-end gap-sm pt-md border-t border-border">
                <button
                  type="button"
                  onClick={handleCancel}
                  disabled={isSaving}
                  className="px-md py-sm min-h-[42px] inline-flex items-center gap-xs rounded-[10px] border border-border bg-surface-card font-label text-label-md text-on-surface hover:bg-pale-sky disabled:opacity-50"
                >
                  <X className="h-4 w-4" />
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 min-h-[42px] inline-flex items-center gap-2 rounded-xl bg-primary text-on-primary font-label text-label-md font-semibold hover:bg-primary/90 shadow-xs disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {isSaving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  {isSaving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            )}
          </section>
        </form>
      </div>
    </div>
  );
}
