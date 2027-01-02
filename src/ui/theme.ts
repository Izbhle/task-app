import { createTheme, type PaletteMode } from "@mui/material";

// The palette and app-specific CSS roles share one mode-selected source.
// See docs/style-guide.md before assigning a role to another component.
export const appColors = {
  light: {
    primary: "#066450",
    secondary: "#98572f",
    secondaryHover: "#7f4827",
    canvas: "#f5f5f2",
    paper: "#ffffff",
    text: "#252b29",
    muted: "#606963",
    urgent: "#ac321a",
    testAccent: "#965600",
    onAccent: "#ffffff",
    goalSurface: "#f5eee8",
    actionSurface: "#e8efea",
    illustrationBack: "#e8e7e1",
    illustrationFront: "#e1e7e2",
    structuralDivider: "#dedfda",
    componentDivider: "#c5ccc6",
    fieldBorder: "#7f8882",
  },
  dark: {
    primary: "#a4c8b9",
    secondary: "#dca27b",
    secondaryHover: "#c38e6b",
    canvas: "#1b1e1c",
    paper: "#262a27",
    text: "#f0f2ef",
    muted: "#b2b9b3",
    urgent: "#ffb4a9",
    testAccent: "#ffbd61",
    onAccent: "#1b1e1c",
    goalSurface: "#352e28",
    actionSurface: "#303d35",
    illustrationBack: "#30332f",
    illustrationFront: "#3a4039",
    structuralDivider: "#414641",
    componentDivider: "#59625b",
    fieldBorder: "#818a82",
  },
} as const;

export function createAppTheme(mode: PaletteMode) {
  const colors = appColors[mode];
  return createTheme({
    palette: {
      mode,
      primary: { main: colors.primary, contrastText: colors.onAccent },
      secondary: {
        main: colors.secondary,
        dark: colors.secondaryHover,
        contrastText: colors.onAccent,
      },
      background: { default: colors.canvas, paper: colors.paper },
      text: { primary: colors.text, secondary: colors.muted },
      error: { main: colors.urgent },
      warning: { main: colors.testAccent },
      divider: colors.componentDivider,
      action: { active: colors.muted },
    },
    shape: { borderRadius: 14 },
    typography: {
      fontFamily:
        '-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif',
      h1: {
        fontWeight: 730,
        fontSize: "clamp(1.65rem, 8vw, 2rem)",
        letterSpacing: "-0.035em",
        lineHeight: 1.16,
      },
      button: {
        textTransform: "none",
        fontSize: "0.94rem",
        fontWeight: 680,
      },
      body2: { fontSize: "0.875rem", lineHeight: 1.5 },
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          ":root": {
            "--app-primary": colors.primary,
            "--app-goal-surface": colors.goalSurface,
            "--app-action-surface": colors.actionSurface,
            "--app-structural-divider": colors.structuralDivider,
            "--app-canvas": colors.canvas,
            "--app-illustration-back": colors.illustrationBack,
            "--app-illustration-front": colors.illustrationFront,
          },
        },
      },
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: { root: { minHeight: 44, borderRadius: 13 } },
      },
      MuiIconButton: {
        styleOverrides: { root: { width: 44, height: 44 } },
      },
      MuiDialog: {
        defaultProps: { fullWidth: true, maxWidth: "xs" },
        styleOverrides: {
          paper: {
            borderRadius: 24,
            margin: 16,
            width: "calc(100% - 32px)",
          },
        },
      },
      MuiDialogTitle: {
        styleOverrides: {
          root: {
            fontSize: "1.4rem",
            fontWeight: 720,
            letterSpacing: "-.025em",
          },
        },
      },
      MuiDialogActions: {
        styleOverrides: {
          root: { padding: "12px 20px 20px", flexWrap: "wrap" },
        },
      },
      MuiAccordion: {
        defaultProps: { disableGutters: true, elevation: 0 },
        styleOverrides: {
          root: {
            "&:before": { display: "none" },
            backgroundImage: "none",
          },
        },
      },
      MuiTextField: { defaultProps: { fullWidth: true } },
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            "&:not(.Mui-focused):not(.Mui-error):not(.Mui-disabled) .MuiOutlinedInput-notchedOutline":
              {
                borderColor: colors.fieldBorder,
              },
            "&:not(.Mui-focused):not(.Mui-error):not(.Mui-disabled):hover .MuiOutlinedInput-notchedOutline":
              {
                borderColor: colors.text,
              },
          },
        },
      },
      MuiBottomNavigationAction: {
        styleOverrides: {
          root: {
            minWidth: 0,
            gap: 5,
            padding: "6px 0",
            "&.Mui-selected": { fontWeight: 750 },
          },
          label: {
            fontSize: "clamp(.615rem,2.85vw,.75rem)",
            "&.Mui-selected": {
              fontSize: "clamp(.615rem,2.85vw,.75rem)",
              fontWeight: 700,
            },
          },
        },
      },
    },
  });
}
