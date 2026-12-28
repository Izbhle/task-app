import { de } from "./de";
import { en } from "./en";
import { time } from "../domain/calendar";

export const languages = {
  de: "Deutsch",
  en: "English",
};
export type Language = keyof typeof languages;
export const defaultLanguage: Language = "de";
export const languageKey = "izbhle-task-app.language";

export function isLanguage(value: unknown): value is Language {
  return value === "de" || value === "en";
}

const catalogs = { de, en };
const formats = { de: "de-DE", en: "en-GB" };

export function getLocale(language: Language) {
  const format = formats[language];
  const text = catalogs[language];
  return {
    text,
    format,
    dateLabel: (ms: number, year = false) =>
      new Date(ms).toLocaleDateString(format, {
        day: "numeric",
        month: "short",
        year: year ? "numeric" : undefined,
      }),
    timeLabel: (ms: number) => text.timeLabel(time(ms)),
  };
}

export type Locale = ReturnType<typeof getLocale>;
export type TextKey = {
  [K in keyof typeof de]: (typeof de)[K] extends string ? K : never;
}[keyof typeof de];
export type Message = TextKey | ((locale: Locale) => string);

export function messageText(message: Message, locale: Locale) {
  return typeof message === "string" ? locale.text[message] : message(locale);
}
