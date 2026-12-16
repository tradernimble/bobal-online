const WEEKDAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

export type ShowtimeFields = {
  startsAt?: string | null;
  endsAt?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  dateTime?: string | null;
};

export function showtimeStart(item?: ShowtimeFields | null) {
  return item?.startsAt || item?.startTime || item?.dateTime || "";
}

export function showtimeEnd(item?: ShowtimeFields | null) {
  return item?.endsAt || item?.endTime || "";
}

function parseShowtime(value?: string | null) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Weekday, day, and month from the UTC calendar date. Admin stores the
 * typed wall clock on the UTC fields, so this matches the website.
 * No year.
 */
export function formatShowDate(value?: string | null) {
  const date = parseShowtime(value);
  if (!date) return "";
  return `${WEEKDAYS[date.getUTCDay()]}, ${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]}`;
}

/** 12-hour clock with lowercase am/pm, from the UTC clock (admin wall clock). */
export function formatShowClock(value?: string | null) {
  const date = parseShowtime(value);
  if (!date) return "";
  const hours24 = date.getUTCHours();
  const suffix = hours24 >= 12 ? "pm" : "am";
  const hours = hours24 % 12 || 12;
  const minutes = String(date.getUTCMinutes()).padStart(2, "0");
  return `${hours}:${minutes} ${suffix}`;
}

/** Start–end range. Missing end time returns the start clock only. */
export function formatShowTimeRange(startsAt?: string | null, endsAt?: string | null) {
  const start = formatShowClock(startsAt);
  if (!start) return "";
  const end = formatShowClock(endsAt);
  return end ? `${start} \u2013 ${end}` : start;
}

export function formatShowtime(item?: ShowtimeFields | null) {
  const start = showtimeStart(item);
  return {
    date: formatShowDate(start),
    time: formatShowTimeRange(start, showtimeEnd(item)),
  };
}

export function showTitle(show?: { name?: string | null; title?: string | null } | null) {
  return show?.name?.trim() || show?.title?.trim() || "";
}

export function bookingShowName(booking: {
  show?: { name?: string | null; title?: string | null } | null;
  showtime?: { show?: { name?: string | null; title?: string | null } | null } | null;
}) {
  return showTitle(booking.show) || showTitle(booking.showtime?.show) || "Show";
}
