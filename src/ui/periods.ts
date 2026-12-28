import { isoWeek, local, nextReset, type Frequency } from "../domain/calendar";
import type { Locale } from "../i18n/locale";

export function periodLabel(
  frequency: Frequency,
  start: string,
  locale: Locale,
) {
  switch (frequency) {
    case "daily":
      return locale.dateLabel(local(start), true);
    case "weekly": {
      const { week, year } = isoWeek(start);
      return locale.text.weekLabel(week, year);
    }
    case "monthly":
      return new Date(local(start)).toLocaleDateString(locale.format, {
        month: "long",
        year: "numeric",
      });
  }
}

export function periodRange(
  frequency: Frequency,
  start: string,
  { dateLabel }: Locale,
) {
  return frequency === "daily"
    ? dateLabel(local(start), true)
    : dateLabel(local(start)) +
        " – " +
        dateLabel(nextReset(frequency, start) - 1, true);
}
