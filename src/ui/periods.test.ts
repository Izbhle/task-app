import { expect, it } from "vitest";
import { periodLabel } from "./periods";

it.each([
  ["2027-01-01", "KW 53 · 2026"],
  ["2027-01-31", "KW 4 · 2027"],
  ["2027-02-01", "KW 5 · 2027"],
])(
  "labels the ISO week containing a goal's actual start on %s",
  (start, label) => {
    expect(periodLabel("weekly", start)).toBe(label);
  },
);
