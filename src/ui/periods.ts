import {
  dateLabel,
  isoWeek,
  local,
  nextReset,
  type Frequency,
} from "../domain/calendar";

export const periodText = {
  daily: {
    label: "Täglich",
    target: "Tagesziel",
    forPeriod: "Für heute",
    unit: "Tag",
    hint: "An Tagesziele erinnern",
    prompt: "Neuer Tag – passen deine Tagesziele noch?",
  },
  weekly: {
    label: "Wöchentlich",
    target: "Wochenziel",
    forPeriod: "Für diese Woche",
    unit: "Woche",
    hint: "An Wochenziele erinnern",
    prompt: "Neue Woche – passen deine Wochenziele noch?",
  },
  monthly: {
    label: "Monatlich",
    target: "Monatsziel",
    forPeriod: "Für diesen Monat",
    unit: "Monat",
    hint: "An Monatsziele erinnern",
    prompt: "Neuer Monat – passen deine Monatsziele noch?",
  },
} satisfies Record<Frequency, Record<string, string>>;

export function periodLabel(frequency: Frequency, start: string) {
  switch (frequency) {
    case "daily":
      return dateLabel(local(start), true);
    case "weekly":
      return isoWeek(start);
    case "monthly":
      return new Date(local(start)).toLocaleDateString("de-DE", {
        month: "long",
        year: "numeric",
      });
  }
}

export function periodRange(frequency: Frequency, start: string) {
  return frequency === "daily"
    ? dateLabel(local(start), true)
    : dateLabel(local(start)) +
        " – " +
        dateLabel(nextReset(frequency, start) - 1, true);
}
