const pad = (n: number) => String(n).padStart(2, "0");
export function day(ms: number) {
  const d = new Date(ms);
  return [
    String(d.getFullYear()).padStart(4, "0"),
    pad(d.getMonth() + 1),
    pad(d.getDate()),
  ].join("-");
}
export function local(date: string, offset = 0, minutes = 0) {
  const d = new Date(date + "T00:00:00");
  d.setDate(d.getDate() + offset);
  d.setHours(0, minutes, 0, 0);
  return d.getTime();
}
export function monday(ms: number) {
  return day(local(day(ms), -((new Date(ms).getDay() + 6) % 7)));
}
export function isoWeek(start: string) {
  const thursday = new Date(start + "T00:00Z");
  // A new weekly schedule can start midweek. ISO years follow that week's Thursday.
  const daysSinceMonday = (thursday.getUTCDay() + 6) % 7;
  thursday.setUTCDate(thursday.getUTCDate() + 3 - daysSinceMonday);
  const year = thursday.getUTCFullYear();
  const week =
    Math.floor((thursday.getTime() - Date.UTC(year, 0, 1)) / (7 * 86400000)) +
    1;
  return "KW " + week + " · " + year;
}
export function time(ms: number) {
  const d = new Date(ms);
  return pad(d.getHours()) + ":" + pad(d.getMinutes());
}
export function dateLabel(ms: number, year = false) {
  return new Date(ms).toLocaleDateString("de-DE", {
    day: "numeric",
    month: "short",
    year: year ? "numeric" : undefined,
  });
}
export function minuteLabel(m: number) {
  return pad(Math.floor(m / 60)) + ":" + pad(m % 60);
}
export function minutes(s: string) {
  const [h, m] = s.split(":").map(Number);
  return h * 60 + m;
}

export const frequencies = ["daily", "weekly", "monthly"] as const;
export type Frequency = (typeof frequencies)[number];

export function periodStart(frequency: Frequency, ms: number) {
  switch (frequency) {
    case "daily":
      return day(ms);
    case "weekly":
      return monday(ms);
    case "monthly":
      return day(ms).slice(0, 7) + "-01";
  }
}

// A schedule change can start partway through a calendar week or month.
// Find the next calendar boundary, even for these shorter first periods.
export function nextReset(frequency: Frequency, start: string) {
  switch (frequency) {
    case "daily":
      return local(start, 1);
    case "weekly":
      return local(monday(local(start)), 7);
    case "monthly": {
      const first = new Date(local(start));
      first.setMonth(first.getMonth() + 1, 1);
      // A DST gap at the original midnight must not shift the next month.
      return first.setHours(0, 0, 0, 0);
    }
  }
}
