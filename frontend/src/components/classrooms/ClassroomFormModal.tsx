import { useEffect } from "react";
import { School, X } from "lucide-react";
import type { Classroom, ClassroomFormInput } from "@/types";
import { ClassroomFormFields } from "./ClassroomFormFields";

interface ClassroomFormModalProps {
  isOpen: boolean;
  initialClassroom?: Classroom | null;
  isSubmitting?: boolean;
  onSubmit: (input: ClassroomFormInput) => Promise<void>;
  onClose: () => void;
}

export function ClassroomFormModal({
  isOpen,
  initialClassroom,
  isSubmitting = false,
  onSubmit,
  onClose,
}: ClassroomFormModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isSubmitting) onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 modal-backdrop overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="classroom-modal-title"
    >
      <div className="my-auto w-full max-w-2xl rounded-lg border border-border bg-surface-card p-lg shadow-2xl animate-scale-in space-y-md max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3 border-b border-border pb-md">
          <div className="flex items-center gap-3">
            <div className="rounded-md bg-pale-sky border border-border p-2.5">
              <School className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h2 id="classroom-modal-title" className="font-headline text-headline-sm text-on-surface">
                {initialClassroom ? `Edit ${initialClassroom.name}` : "Add New Classroom"}
              </h2>
              <p className="text-body-sm text-on-surface-muted">
                Configure room capacity and electrical devices for energy monitoring.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close classroom modal"
            className="rounded-sm p-1.5 text-on-surface-muted hover:bg-pale-sky hover:text-on-surface transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <ClassroomFormFields
          initialClassroom={initialClassroom}
          isSubmitting={isSubmitting}
          onSubmit={onSubmit}
          onCancel={onClose}
        />
      </div>
    </div>
  );
}
