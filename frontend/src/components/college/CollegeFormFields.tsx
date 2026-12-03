import { useState, useEffect } from "react";
import { Loader2, Save, ArrowRight } from "lucide-react";
import type { College, InstitutionType } from "@/types/database";
import type { CollegeFormInput } from "@/types";
import { cn } from "@/lib/utils";

const INSTITUTION_TYPES: InstitutionType[] = [
  "Engineering College",
  "University",
  "School",
  "Other",
];

interface CollegeFormFieldsProps {
  initialCollege?: College | null;
  defaultEmail?: string;
  submitLabel?: string;
  showContinueArrow?: boolean;
  isSubmitting?: boolean;
  onSubmit: (input: CollegeFormInput) => Promise<void> | void;
}

interface CollegeErrors {
  institution_name?: string;
  city?: string;
  state?: string;
  address?: string;
  contact_email?: string;
}

export function CollegeFormFields({
  initialCollege,
  defaultEmail = "",
  submitLabel = "Save & Continue",
  showContinueArrow = false,
  isSubmitting = false,
  onSubmit,
}: CollegeFormFieldsProps) {
  const [institutionName, setInstitutionName] = useState("");
  const [institutionType, setInstitutionType] = useState<InstitutionType>("Engineering College");
  const [campusName, setCampusName] = useState("");
  const [city, setCity] = useState("");
  const [stateName, setStateName] = useState("");
  const [address, setAddress] = useState("");
  const [contactEmail, setContactEmail] = useState(defaultEmail);
  const [contactPhone, setContactPhone] = useState("");
  const [errors, setErrors] = useState<CollegeErrors>({});

  useEffect(() => {
    if (initialCollege) {
      setInstitutionName(initialCollege.institution_name || "");
      setInstitutionType(initialCollege.institution_type || "Engineering College");
      setCampusName(initialCollege.campus_name || "");
      setCity(initialCollege.city || "");
      setStateName(initialCollege.state || "");
      setAddress(initialCollege.address || "");
      setContactEmail(initialCollege.contact_email || defaultEmail);
      setContactPhone(initialCollege.contact_phone || "");
    } else {
      setContactEmail((prev) => prev || defaultEmail);
    }
  }, [initialCollege, defaultEmail]);

  const validate = (): boolean => {
    const next: CollegeErrors = {};

    if (!institutionName.trim()) {
      next.institution_name = "College / Institution Name is required.";
    }
    if (!city.trim()) {
      next.city = "City is required.";
    }
    if (!stateName.trim()) {
      next.state = "State is required.";
    }
    if (!address.trim()) {
      next.address = "Full Address is required.";
    }
    if (!contactEmail.trim()) {
      next.contact_email = "Contact Email is required.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim())) {
      next.contact_email = "Please enter a valid email address.";
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    await onSubmit({
      institution_name: institutionName.trim(),
      institution_type: institutionType,
      campus_name: campusName.trim() || "Main Campus",
      city: city.trim(),
      state: stateName.trim(),
      address: address.trim(),
      contact_email: contactEmail.trim(),
      contact_phone: contactPhone.trim(),
    });
  };

  const inputClass = (err?: string) =>
    cn(
      "w-full min-h-[44px] rounded-xl border bg-muted/40 px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary transition-colors",
      err ? "border-destructive focus:ring-destructive" : "border-input"
    );

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {/* Institution Name */}
        <div className="space-y-1.5 sm:col-span-2">
          <label className="text-xs font-semibold text-foreground">
            College / Institution Name <span className="text-destructive">*</span>
          </label>
          <input
            type="text"
            value={institutionName}
            onChange={(e) => setInstitutionName(e.target.value)}
            placeholder="e.g., Green Valley Institute of Technology"
            className={inputClass(errors.institution_name)}
          />
          {errors.institution_name && (
            <p className="text-xs text-destructive">{errors.institution_name}</p>
          )}
        </div>

        {/* Institution Type */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-foreground">
            Institution Type <span className="text-destructive">*</span>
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

        {/* Campus Name */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-foreground">
            Campus Name <span className="text-xs font-normal text-muted-foreground">(Defaults to Main Campus)</span>
          </label>
          <input
            type="text"
            value={campusName}
            onChange={(e) => setCampusName(e.target.value)}
            placeholder="e.g., North Campus / Main Campus"
            className={inputClass()}
          />
        </div>

        {/* City */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-foreground">
            City <span className="text-destructive">*</span>
          </label>
          <input
            type="text"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="e.g., Bengaluru"
            className={inputClass(errors.city)}
          />
          {errors.city && <p className="text-xs text-destructive">{errors.city}</p>}
        </div>

        {/* State */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-foreground">
            State <span className="text-destructive">*</span>
          </label>
          <input
            type="text"
            value={stateName}
            onChange={(e) => setStateName(e.target.value)}
            placeholder="e.g., Karnataka"
            className={inputClass(errors.state)}
          />
          {errors.state && <p className="text-xs text-destructive">{errors.state}</p>}
        </div>

        {/* Full Address */}
        <div className="space-y-1.5 sm:col-span-2">
          <label className="text-xs font-semibold text-foreground">
            Full Address <span className="text-destructive">*</span>
          </label>
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Street, Sector, Pin Code"
            className={inputClass(errors.address)}
          />
          {errors.address && <p className="text-xs text-destructive">{errors.address}</p>}
        </div>

        {/* Contact Email */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-foreground">
            Contact Email <span className="text-destructive">*</span>
          </label>
          <input
            type="email"
            value={contactEmail}
            onChange={(e) => setContactEmail(e.target.value)}
            placeholder="admin@institution.edu"
            className={inputClass(errors.contact_email)}
          />
          {errors.contact_email && (
            <p className="text-xs text-destructive">{errors.contact_email}</p>
          )}
        </div>

        {/* Contact Phone */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-foreground">
            Contact Phone <span className="text-xs font-normal text-muted-foreground">(Optional)</span>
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

      <div className="flex justify-end pt-2">
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground shadow-md shadow-primary/20 hover:bg-primary/90 transition-colors disabled:opacity-50"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Saving...
            </>
          ) : (
            <>
              {!showContinueArrow && <Save className="h-4 w-4" />}
              {submitLabel}
              {showContinueArrow && <ArrowRight className="h-4 w-4" />}
            </>
          )}
        </button>
      </div>
    </form>
  );
}
