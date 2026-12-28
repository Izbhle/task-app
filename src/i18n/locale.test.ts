import { expect, it } from "vitest";
import { de } from "./de";
import { en } from "./en";
import { getLocale } from "./locale";
import { local } from "../domain/calendar";

function catalogShape(catalog: object): unknown {
  return Object.fromEntries(
    Object.entries(catalog).map(([key, value]) => [
      key,
      typeof value === "object" ? catalogShape(value) : typeof value,
    ]),
  );
}

it("supplies the same entries and formatter types in each catalog", () => {
  expect(catalogShape(en)).toEqual(catalogShape(de));
});

it("localizes display dates and keeps 24-hour times", () => {
  const ms = local("2027-01-30", 0, 17 * 60 + 15);
  const german = getLocale("de");
  const english = getLocale("en");
  expect(german.dateLabel(ms, true)).toMatch(/^30\. Jan\.? 2027$/);
  expect(english.dateLabel(ms, true)).toBe("30 Jan 2027");
  expect(german.timeLabel(ms)).toBe("17:15 Uhr");
  expect(english.timeLabel(ms)).toBe("17:15");
});
