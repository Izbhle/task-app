import { createRoot } from "react-dom/client";
import { CssBaseline, ThemeProvider, useMediaQuery } from "@mui/material";
import { useMemo } from "react";
import { LanguageProvider } from "./i18n/LanguageProvider";
import { App } from "./ui/App";
import { resolveEnvironment } from "./environment";
import { EnvironmentProvider } from "./ui/EnvironmentProvider";
import { createAppTheme } from "./ui/theme";
import "./ui/style.css";

function Root() {
  const dark = useMediaQuery("(prefers-color-scheme: dark)");
  const theme = useMemo(() => createAppTheme(dark ? "dark" : "light"), [dark]);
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
