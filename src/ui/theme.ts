import { createTheme, type PaletteMode } from "@mui/material";

// The palette and app-specific CSS roles share one mode-selected source.
// See docs/style-guide.md before assigning a role to another component.
export const appColors = {
  light: {
    primary: "#066450",
    secondary: "#7140b0",
    canvas: "#f3f6f3",
    paper: "#ffffff",
    text: "#14372e",
    muted: "#507066",
    urgent: "#ac321a",
    goalSurface: "#f0eafb",
    actionSurface: "#e0f2e9",
    structuralDivider: "#dae5df",
  },
  dark: {
    primary: "#83e3c5",
    secondary: "#cdb1ff",
    canvas: "#10201d",
    paper: "#1a302b",
    text: "#effaf5",
    muted: "#bed5cc",
    urgent: "#ffb4a9",
    goalSurface: "#352b48",
    actionSurface: "#1b4037",
    structuralDivider: "#355047",
  },
} as const;

export function createAppTheme(mode: PaletteMode) {
  const colors = appColors[mode];
  return createTheme({
    palette: {
      mode,
      primary: { main: colors.primary },
      secondary: { main: colors.secondary },
      background: { default: colors.canvas, paper: colors.paper },
      text: { primary: colors.text, secondary: colors.muted },
      error: { main: colors.urgent },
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
            "--app-goal-surface": colors.goalSurface,
            "--app-action-surface": colors.actionSurface,
            "--app-structural-divider": colors.structuralDivider,
            "--app-canvas": colors.canvas,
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
