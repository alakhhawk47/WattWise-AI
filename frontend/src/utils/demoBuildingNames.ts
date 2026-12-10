const DEMO_BUILDING_LABELS: Record<string, string> = {
  UnivClass_Stephanie: "Classroom Sample 01",
  UnivClass_Sylvia: "Classroom Sample 02",
  UnivClass_Seb: "Classroom Sample 03",
  UnivClass_Tammy: "Classroom Sample 04",
  UnivLab_Santiago: "Laboratory Sample 01",
  UnivLab_Marie: "Laboratory Sample 02",
};

/**
 * Returns a clean user-facing building name for historical Explore Demo buildings
 * while leaving institutional My Campus building names untouched.
 */
export function getDisplayBuildingName(
  buildingName?: string | null,
  originalBuildingId?: string | null
): string {
  if (originalBuildingId && DEMO_BUILDING_LABELS[originalBuildingId]) {
    return DEMO_BUILDING_LABELS[originalBuildingId];
  }
  if (buildingName && DEMO_BUILDING_LABELS[buildingName]) {
    return DEMO_BUILDING_LABELS[buildingName];
  }
  return buildingName || "Campus Meter";
}

export function isDemoBuildingName(
  buildingName?: string | null,
  originalBuildingId?: string | null
): boolean {
  return Boolean(
    (originalBuildingId && DEMO_BUILDING_LABELS[originalBuildingId]) ||
      (buildingName && DEMO_BUILDING_LABELS[buildingName])
  );
}

/**
 * Formats an ISO timestamp or Date into separate short local date and HH:mm time strings.
 */
export function formatLocalDateAndTime(
  ts: string | Date,
  timeZone = "UTC"
): { date: string; time: string } {
  const d = ts instanceof Date ? ts : new Date(ts);
  if (Number.isNaN(d.getTime())) {
    return { date: "—", time: "—" };
  }
  let safeTz = timeZone || "UTC";
  try {
    new Intl.DateTimeFormat("en-GB", { timeZone: safeTz }).format(d);
  } catch {
    safeTz = "UTC";
  }

  const date = d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: safeTz,
  });

  const parts = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: safeTz,
  }).formatToParts(d);
  const hh = parts.find((p) => p.type === "hour")?.value || "00";
  const mm = parts.find((p) => p.type === "minute")?.value || "00";
  const normalizedHour = hh === "24" ? "00" : hh;

  return { date, time: `${normalizedHour}:${mm}` };
}
