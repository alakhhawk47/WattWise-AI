import { useState, useEffect } from "react";
import { Loader2, Save, X } from "lucide-react";
import type { Classroom, ClassroomFormInput } from "@/types";
import type { RoomType } from "@/types/database";
import { cn } from "@/lib/utils";

const ROOM_TYPES: RoomType[] = [
  "Lecture Hall",
  "Laboratory",
  "Seminar Hall",
  "Other",
];

interface ClassroomFormFieldsProps {
  initialClassroom?: Classroom | null;
  submitLabel?: string;
  cancelLabel?: string;
  isSubmitting?: boolean;
  onSubmit: (input: ClassroomFormInput) => Promise<void> | void;
  onCancel?: () => void;
}

interface FormErrors {
  name?: string;
  building?: string;
  floor?: string;
  capacity?: string;
  lightsCount?: string;
  fansCount?: string;
  acCount?: string;
  estimatedPowerCapacity?: string;
}

export function ClassroomFormFields({
  initialClassroom,
  submitLabel,
  cancelLabel = "Cancel",
  isSubmitting = false,
  onSubmit,
  onCancel,
}: ClassroomFormFieldsProps) {
  const [name, setName] = useState("");
  const [building, setBuilding] = useState("");
  const [floor, setFloor] = useState("1");
  const [roomType, setRoomType] = useState<RoomType>("Lecture Hall");
  const [capacity, setCapacity] = useState("45");
  const [lightsCount, setLightsCount] = useState("6");
  const [fansCount, setFansCount] = useState("4");
  const [acCount, setAcCount] = useState("0");
  const [otherEquipment, setOtherEquipment] = useState("");
  const [estimatedPowerCapacity, setEstimatedPowerCapacity] = useState("");
  const [errors, setErrors] = useState<FormErrors>({});

  useEffect(() => {
    if (initialClassroom) {
      setName(initialClassroom.name);
      setBuilding(initialClassroom.building);
      setFloor(String(initialClassroom.floor));
      setRoomType(initialClassroom.roomType || "Lecture Hall");
      setCapacity(String(initialClassroom.capacity));
      setLightsCount(String(initialClassroom.lightsCount));
      setFansCount(String(initialClassroom.fansCount));
      setAcCount(String(initialClassroom.acCount));
      setOtherEquipment(initialClassroom.otherEquipment || "");
      setEstimatedPowerCapacity(
        initialClassroom.estimatedPowerCapacity != null
          ? String(initialClassroom.estimatedPowerCapacity)
          : ""
      );
      setErrors({});
    } else {
      setName("");
      setBuilding("");
      setFloor("1");
      setRoomType("Lecture Hall");
      setCapacity("45");
      setLightsCount("6");
      setFansCount("4");
      setAcCount("0");
      setOtherEquipment("");
      setEstimatedPowerCapacity("");
      setErrors({});
    }
  }, [initialClassroom]);

  const validate = (): boolean => {
    const nextErrors: FormErrors = {};

    if (!name.trim()) {
      nextErrors.name = "Classroom name or number is required.";
    }
    if (!building.trim()) {
      nextErrors.building = "Building name is required.";
    }

    const parsedFloor = Number(floor);
    if (floor.trim() === "" || !Number.isInteger(parsedFloor) || parsedFloor < -5 || parsedFloor > 150) {
      nextErrors.floor = "Enter a valid floor number (e.g., 0, 1, 2).";
    }

    const parsedCap = Number(capacity);
    if (capacity.trim() === "" || !Number.isInteger(parsedCap) || parsedCap < 1 || parsedCap > 2000) {
      nextErrors.capacity = "Maximum capacity must be at least 1.";
    }

    const parsedLights = Number(lightsCount);
    if (lightsCount.trim() === "" || !Number.isInteger(parsedLights) || parsedLights < 0) {
      nextErrors.lightsCount = "Must be 0 or greater.";
    }

    const parsedFans = Number(fansCount);
    if (fansCount.trim() === "" || !Number.isInteger(parsedFans) || parsedFans < 0) {
      nextErrors.fansCount = "Must be 0 or greater.";
    }

    const parsedAc = Number(acCount);
    if (acCount.trim() === "" || !Number.isInteger(parsedAc) || parsedAc < 0) {
      nextErrors.acCount = "Must be 0 or greater.";
    }

    if (estimatedPowerCapacity.trim() !== "") {
      const parsedPower = Number(estimatedPowerCapacity);
      if (Number.isNaN(parsedPower) || parsedPower <= 0 || parsedPower > 500) {
        nextErrors.estimatedPowerCapacity = "Must be a positive number in kW.";
      }
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    await onSubmit({
      name: name.trim(),
      building: building.trim(),
      floor: Number(floor),
      roomType,
      capacity: Number(capacity),
      lightsCount: Number(lightsCount),
      fansCount: Number(fansCount),
      acCount: Number(acCount),
      otherEquipment: otherEquipment.trim(),
      estimatedPowerCapacity:
        estimatedPowerCapacity.trim() !== "" ? Number(estimatedPowerCapacity) : null,
    });
  };

  const inputClass = (hasError?: string) =>
    cn(
      "w-full min-h-[42px] rounded-[10px] border bg-surface px-3.5 py-2 text-body-md text-on-surface placeholder:text-on-surface-muted focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors",
      hasError ? "border-danger focus:ring-danger/20" : "border-border"
    );

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {/* Classroom Name / Number */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-foreground">
            Classroom Name / Number <span className="text-destructive">*</span>
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Room 101 or CS Lab 2"
            className={inputClass(errors.name)}
          />
          {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
        </div>

        {/* Building Name */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-foreground">
            Building Name <span className="text-destructive">*</span>
          </label>
          <input
            type="text"
            value={building}
            onChange={(e) => setBuilding(e.target.value)}
            placeholder="e.g., Block A or Engineering Wing"
            className={inputClass(errors.building)}
          />
          {errors.building && <p className="text-xs text-destructive">{errors.building}</p>}
        </div>

        {/* Floor Number */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-foreground">
            Floor Number <span className="text-destructive">*</span>
          </label>
          <input
            type="number"
            value={floor}
            onChange={(e) => setFloor(e.target.value)}
            placeholder="1"
            className={inputClass(errors.floor)}
          />
          {errors.floor && <p className="text-xs text-destructive">{errors.floor}</p>}
        </div>

        {/* Room Type */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-foreground">
            Room Type <span className="text-destructive">*</span>
          </label>
          <select
            value={roomType}
            onChange={(e) => setRoomType(e.target.value as RoomType)}
            className={inputClass()}
          >
            {ROOM_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </div>

        {/* Maximum Capacity */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-foreground">
            Maximum Capacity (Seats) <span className="text-destructive">*</span>
          </label>
          <input
            type="number"
            min={1}
            value={capacity}
            onChange={(e) => setCapacity(e.target.value)}
            placeholder="45"
            className={inputClass(errors.capacity)}
          />
          {errors.capacity && <p className="text-xs text-destructive">{errors.capacity}</p>}
        </div>

        {/* Estimated Power Capacity (optional) */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-foreground">
            Estimated Power Capacity (kW) <span className="text-xs font-normal text-muted-foreground">(Optional)</span>
          </label>
          <input
            type="number"
            step="0.1"
            min="0.1"
            value={estimatedPowerCapacity}
            onChange={(e) => setEstimatedPowerCapacity(e.target.value)}
            placeholder="Auto-calculated if left blank"
            className={inputClass(errors.estimatedPowerCapacity)}
          />
          {errors.estimatedPowerCapacity && (
            <p className="text-xs text-destructive">{errors.estimatedPowerCapacity}</p>
          )}
        </div>
      </div>

      {/* Equipment Counts */}
      <div className="rounded-lg border border-border bg-pale-sky/45 p-md space-y-3">
        <p className="font-title text-title-md text-on-surface">Electrical Equipment Configuration</p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-foreground">
              Number of Lights <span className="text-destructive">*</span>
            </label>
            <input
              type="number"
              min={0}
              value={lightsCount}
              onChange={(e) => setLightsCount(e.target.value)}
              className={inputClass(errors.lightsCount)}
            />
            {errors.lightsCount && <p className="text-xs text-destructive">{errors.lightsCount}</p>}
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-foreground">
              Number of Fans <span className="text-destructive">*</span>
            </label>
            <input
              type="number"
              min={0}
              value={fansCount}
              onChange={(e) => setFansCount(e.target.value)}
              className={inputClass(errors.fansCount)}
            />
            {errors.fansCount && <p className="text-xs text-destructive">{errors.fansCount}</p>}
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-foreground">
              Number of AC Units <span className="text-destructive">*</span>
            </label>
            <input
              type="number"
              min={0}
              value={acCount}
              onChange={(e) => setAcCount(e.target.value)}
              className={inputClass(errors.acCount)}
            />
            {errors.acCount && <p className="text-xs text-destructive">{errors.acCount}</p>}
          </div>
        </div>

        {/* Other Electrical Equipment */}
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-foreground">
            Other Electrical Equipment <span className="text-xs font-normal text-muted-foreground">(Optional)</span>
          </label>
          <input
            type="text"
            value={otherEquipment}
            onChange={(e) => setOtherEquipment(e.target.value)}
            placeholder="e.g., Smart Board, Projector, 25 Lab Workstations"
            className={inputClass()}
          />
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end pt-2">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-[10px] border border-border bg-surface-card px-4 py-2 font-label text-label-md text-on-surface hover:bg-pale-sky transition-colors disabled:opacity-50"
          >
            <X className="h-3.5 w-3.5" />
            {cancelLabel}
          </button>
        )}
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-[10px] bg-primary px-5 py-2 font-label text-label-md text-on-primary hover:bg-primary/90 transition-colors disabled:opacity-50"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Saving...
            </>
          ) : (
            <>
              <Save className="h-3.5 w-3.5" />
              {submitLabel || (initialClassroom ? "Save Changes" : "Save Classroom")}
            </>
          )}
        </button>
      </div>
    </form>
  );
}
