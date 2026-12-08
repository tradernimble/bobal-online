/**
 * Show times are the clock time entered in admin, stored on the UTC fields.
 * Formatting in UTC keeps the show page and checkout on the same clock,
 * instead of shifting India browsers by +5:30.
 */
const SHOW_TIME_ZONE = "UTC";

export function formatShowClock(value?: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: SHOW_TIME_ZONE,
  });
}

export function formatShowTimeRange(startsAt?: string | null, endsAt?: string | null) {
  const start = formatShowClock(startsAt);
  if (!start) return "";
  const end = formatShowClock(endsAt);
  return end ? `${start} – ${end}` : start;
}

export function formatShowDateLong(value?: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: SHOW_TIME_ZONE,
  });
}

/** Admin picker value `YYYY-MM-DDTHH:mm` is the clock customers should see. */
export function wallClockToIso(value: string) {
  const match = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})/.exec(value.trim());
  if (!match) return new Date(value).toISOString();
  return new Date(`${match[1]}:00.000Z`).toISOString();
}

/** Inverse of wallClockToIso for the admin date picker. */
export function isoToWallClockInput(value?: string) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  const hour = String(date.getUTCHours()).padStart(2, "0");
  const minute = String(date.getUTCMinutes()).padStart(2, "0");
  return `${date.getUTCFullYear()}-${month}-${day}T${hour}:${minute}`;
}
