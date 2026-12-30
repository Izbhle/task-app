import { createRoot } from "react-dom/client";
import {
  createTheme,
  CssBaseline,
  ThemeProvider,
  useMediaQuery,
} from "@mui/material";
import { useMemo } from "react";
import { LanguageProvider } from "./i18n/LanguageProvider";
import { App } from "./ui/App";
import { resolveEnvironment } from "./environment";
import { EnvironmentProvider } from "./ui/EnvironmentProvider";
import "./ui/style.css";

function Root() {
  const dark = useMediaQuery("(prefers-color-scheme: dark)");
  const theme = useMemo(
    () =>
      createTheme({
        palette: {
          mode: dark ? "dark" : "light",
          primary: { main: dark ? "#83e3c5" : "#066450" },
          secondary: { main: dark ? "#cdb1ff" : "#7140b0" },
          background: {
            default: dark ? "#10201d" : "#f3f6f3",
            paper: dark ? "#1a302b" : "#ffffff",
          },
          text: {
            primary: dark ? "#effaf5" : "#14372e",
            secondary: dark ? "#bed5cc" : "#507066",
          },
          error: { main: dark ? "#ffb4a9" : "#ac321a" },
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
                color: dark ? "#bed5cc" : "#507066",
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
      }),
    [dark],
  );
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline enableColorScheme />
      <LanguageProvider>
        <App />
      </LanguageProvider>
    </ThemeProvider>
  );
}
const meta = (name: string) =>
  document.querySelector<HTMLMetaElement>(`meta[name="${name}"]`)?.content ??
  null;
const environment = resolveEnvironment(
  meta("task-app-environment"),
  meta("task-app-version"),
  window.location,
);
const root = createRoot(document.getElementById("root")!);
root.render(
  environment ? (
    <EnvironmentProvider environment={environment}>
      <Root />
    </EnvironmentProvider>
  ) : (
    <p role="alert">
      Ungültige App-Umgebung. Keine Daten geöffnet. / Invalid app environment.
      No data opened.
    </p>
  ),
);
