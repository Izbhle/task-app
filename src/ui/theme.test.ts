import { getContrastRatio } from "@mui/material/styles";
import { describe, expect, it } from "vitest";
import { appColors, createAppTheme } from "./theme";

for (const mode of ["light", "dark"] as const) {
  describe(mode + " semantic colors", () => {
    const colors = appColors[mode];
    const { palette } = createAppTheme(mode);

    it("binds the MUI palette to the app roles", () => {
      expect(palette.mode).toBe(mode);
      expect(palette.primary.main).toBe(colors.primary);
      expect(palette.secondary.main).toBe(colors.secondary);
      expect(palette.secondary.dark).toBe(colors.secondaryHover);
      expect(palette.background.default).toBe(colors.canvas);
      expect(palette.background.paper).toBe(colors.paper);
      expect(palette.text.primary).toBe(colors.text);
      expect(palette.text.secondary).toBe(colors.muted);
      expect(palette.error.main).toBe(colors.urgent);
      expect(palette.warning.main).toBe(colors.testAccent);
      expect(palette.warning.main).not.toBe(palette.secondary.main);
      expect(palette.primary.main).not.toBe(palette.secondary.main);
    });

    it("keeps normal text and meaningful accents legible on their surfaces", () => {
      for (const surface of [
        colors.canvas,
        colors.paper,
        colors.goalSurface,
        colors.actionSurface,
      ]) {
        expect(getContrastRatio(colors.text, surface)).toBeGreaterThanOrEqual(
          4.5,
        );
        expect(getContrastRatio(colors.muted, surface)).toBeGreaterThanOrEqual(
          4.5,
        );
      }
      expect(
        getContrastRatio(colors.primary, colors.actionSurface),
      ).toBeGreaterThanOrEqual(4.5);
      for (const surface of [colors.goalSurface, colors.paper, colors.canvas]) {
        expect(
          getContrastRatio(colors.secondary, surface),
        ).toBeGreaterThanOrEqual(4.5);
      }
      expect(
        getContrastRatio(
          palette.secondary.contrastText,
          palette.secondary.dark,
        ),
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        getContrastRatio(colors.urgent, colors.paper),
      ).toBeGreaterThanOrEqual(4.5);
    });
  });
}

for (const mode of ["light", "dark"] as const) {
  it(`${mode} keeps contained action text, ordinary outlines and TEST identity legible`, () => {
    const c = appColors[mode];
    const { palette } = createAppTheme(mode);
    for (const accent of [palette.primary, palette.secondary]) {
      expect(
        getContrastRatio(accent.contrastText, accent.main),
      ).toBeGreaterThanOrEqual(4.5);
    }
    for (const surface of [c.paper, c.canvas, c.goalSurface, c.actionSurface]) {
      expect(getContrastRatio(c.fieldBorder, surface)).toBeGreaterThanOrEqual(
        3,
      );
      expect(getContrastRatio(c.testAccent, surface)).toBeGreaterThanOrEqual(
        4.5,
      );
    }
    for (const surface of [c.illustrationBack, c.illustrationFront]) {
      expect(getContrastRatio(c.muted, surface)).toBeGreaterThanOrEqual(3);
    }
    expect(palette.action.active).toBe(c.muted);
    expect(palette.divider).toBe(c.componentDivider);
  });
}
