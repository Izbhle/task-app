import { useEffect, useRef, useState } from "react";
import {
  Alert,
  BottomNavigation,
  BottomNavigationAction,
  Box,
  Button,
  IconButton,
  Snackbar,
  Stack,
  Typography,
} from "@mui/material";
import { Check, Plus, Settings as Gear, X } from "lucide-react";
import { registerSW } from "virtual:pwa-register";
import { periodText } from "./periods";
import { frequencies, periodStart } from "../domain/calendar";
import { type Goal, type Ticket } from "../domain/model";
import { critical, draw, reasons } from "../domain/schedule";
import { Boards, boards, icons, type Board } from "./Boards";
import { GoalEditor, TaskEditor } from "./Editors";
import { Modal, Picker } from "./controls";
import { Settings } from "./Settings";
import { useWorkspace } from "./useWorkspace";

type Editor =
  | { type: "task"; task?: Ticket }
  | { type: "goal"; goal?: Goal }
  | { type: "draw" };
function focusCard(id: string) {
  requestAnimationFrame(() => {
    const el = document.getElementById("tile-" + id);
    el?.scrollIntoView({ block: "center" });
    el?.focus({ preventScroll: true });
  });
}
export function App() {
  const {
    data,
    now,
    save,
    error,
    setError,
    refresh,
    notice,
    notify,
    dismiss,
    clear,
  } = useWorkspace();
  const [board, select] = useState<Board>("Aktuell");
  const [settings, configure] = useState(false);
  const [editor, edit] = useState<Editor>();
  const [places, setPlaces] = useState<string[]>([]);
  const [showWarnings, warn] = useState(false);
  const [update, setUpdate] = useState(false);
  const [offline, setOffline] = useState(false);
  const scroller = useRef<HTMLElement>(null);
  useEffect(() => {
    registerSW({
      onRegisteredSW: (_, registration) => {
        if (registration?.active) setOffline(true);
      },
      onNeedRefresh: () => setUpdate(true),
      onOfflineReady: () => setOffline(true),
      onRegisterError: () =>
        setError(
          "Offline-Installation fehlgeschlagen. Bitte online neu laden.",
        ),
    });
  }, [setError]);
  const count = data?.badge
    ? data.tasks.filter((t) => critical(t, data, now)).length
    : 0;
  useEffect(() => {
    if (!navigator.setAppBadge) return;
    void (
      count ? navigator.setAppBadge(count) : navigator.clearAppBadge()
    ).catch(() => {});
  }, [count]);
  function navigate(tab: Board) {
    select(tab);
    configure(false);
    scroller.current?.scrollTo(0, 0);
  }
  if (!data)
    return (
      <Box p={3}>
        {error ? (
          <Alert
            severity="error"
            action={<Button onClick={refresh}>Erneut versuchen</Button>}
          >
            {error}
          </Alert>
        ) : (
          "Wird geladen …"
        )}
      </Box>
    );
  const warnings = showWarnings
    ? data.tasks.flatMap((t) => {
        if (t.accepted !== null || !critical(t, data, now)) return [];
        const why = reasons(t, data, now);
        return why.length ? [t.title + " – " + why.join(" · ")] : [];
      })
    : [];
  const props = { data, now, save, close: () => edit(undefined) };
  const active = board === "Aktuell";
  async function takeNext() {
    let result: ReturnType<typeof draw> | undefined;
    const ok = await save((s, n) => {
      result = draw(s, places, n);
    });
    if (!ok || !result) return;
    edit(undefined);
    warn(!!result.warnings.length);
    notify(result.message);
    if (result.id) focusCard(result.id);
    else scroller.current?.scrollTo(0, 0);
  }
  function primary() {
    if (active) {
      setPlaces(data?.selected ?? []);
      edit({ type: "draw" });
    } else edit(board === "Vorgeplant" ? { type: "task" } : { type: "goal" });
  }
  return (
    <div className="shell">
      <header className="frame">
        <Box>
          <Typography
            variant="body2"
            color="text.secondary"
            fontWeight={650}
            mb={0.5}
          >
            {settings
              ? "App anpassen"
              : new Date(now).toLocaleDateString("de-DE", {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                })}
          </Typography>
          <Typography variant="h1">
            {settings ? "Einstellungen" : board}
          </Typography>
        </Box>
        <IconButton
          aria-label={settings ? "Zurück zum Board" : "Einstellungen"}
          color="primary"
          sx={{ bgcolor: "background.paper", flexShrink: 0 }}
          onClick={() => {
            configure(!settings);
            scroller.current?.scrollTo(0, 0);
          }}
        >
          {settings ? <Check /> : <Gear size={23} />}
        </IconButton>
      </header>
      <main
        className="frame"
        ref={scroller}
        key={settings ? "settings" : board}
      >
        {update && (
          <Alert sx={{ mb: 2 }} severity="info">
            Update bereit. Speichere deine Eingaben und schließe alle
            App-Fenster. Öffne die App danach erneut.
          </Alert>
        )}
        {settings ? (
          <>
            <Settings
              {...props}
              reset={() => {
                clear();
                warn(false);
                navigate("Aktuell");
                notify("Sicherung wiederhergestellt");
              }}
            />
            {offline && (
              <Typography variant="body2" textAlign="center" mt={2}>
                Offline verfügbar
              </Typography>
            )}
          </>
        ) : (
          <>
            {active &&
              frequencies.map((f) => {
                const reminder = data.reminders[f];
                if (
                  !reminder.enabled ||
                  (reminder.seen && reminder.seen >= periodStart(f, now)) ||
                  !data.goals.some(
                    (g) => g.frequency === f && g.status === "Offen",
                  )
                )
                  return null;
                return (
                  <Alert
                    key={f}
                    severity="info"
                    sx={{ mb: 1 }}
                    onClose={() =>
                      save((s, n) => {
                        s.reminders[f].seen = periodStart(f, n);
                      })
                    }
                  >
                    {periodText[f].prompt}
                  </Alert>
                );
              })}
            {active &&
              data.backupHint &&
              now - (data.lastExport ?? data.started) >= 30 * 86400000 && (
                <Alert severity="info" sx={{ mb: 1 }}>
                  Zeit für eine Datensicherung in den Einstellungen.
                </Alert>
              )}
            {active && warnings.length > 0 && (
              <Alert
                severity="error"
                sx={{ mb: 1 }}
                onClose={() => warn(false)}
              >
                {warnings.map((w, i) => (
                  <div key={i}>{w}</div>
                ))}
              </Alert>
            )}
            <Boards
              {...props}
              board={board}
              notify={notify}
              editGoal={(goal) => edit({ type: "goal", goal })}
              editTask={(task) => edit({ type: "task", task })}
            />
          </>
        )}
      </main>
      {!settings && board !== "Abgeschlossen" && (
        <footer className="frame">
          <Button
            variant="contained"
            fullWidth
            sx={{ minHeight: 54, fontSize: "1rem" }}
            startIcon={active ? undefined : <Plus size={19} />}
            onClick={primary}
          >
            {active
              ? "Nächste Aufgabe"
              : board === "Vorgeplant"
                ? "Neue Aufgabe"
                : "Neuer Vorsatz"}
          </Button>
        </footer>
      )}
      <Box component="nav" bgcolor="background.paper" aria-label="Boards">
        <BottomNavigation
          showLabels
          value={settings ? false : board}
          sx={{ height: "auto", minHeight: 70 }}
          onChange={(_, tab: Board) => navigate(tab)}
        >
          {boards.map((label, i) => {
            const Icon = icons[i];
            return (
              <BottomNavigationAction
                key={label}
                value={label}
                aria-current={!settings && board === label ? "page" : undefined}
                icon={<Icon size={22} strokeWidth={1.85} />}
                label={label}
              />
            );
          })}
        </BottomNavigation>
      </Box>
      {editor?.type === "draw" && (
        <Modal
          title="Wo bist du?"
          close={props.close}
          actions={
            <Button variant="contained" onClick={takeNext}>
              Aufgabe ziehen
            </Button>
          }
        >
          <Typography color="text.secondary">
            {data.places.length
              ? "Mehrere Orte möglich"
              : "Orte kannst du in den Einstellungen hinzufügen."}
          </Typography>
          <Picker
            focus
            label="Orte"
            options={data.places}
            value={places}
            change={setPlaces}
          />
          <Typography variant="body2" color="text.secondary">
            Ohne Auswahl ziehst du nur ortsunabhängige Aufgaben.
          </Typography>
        </Modal>
      )}
      {editor?.type === "task" && (
        <TaskEditor
          {...props}
          task={editor.task}
          accepted={() => navigate("Aktuell")}
        />
      )}
      {editor?.type === "goal" && (
        <GoalEditor {...props} goal={editor.goal} currentPeriod={active} />
      )}
      {notice && (
        <Snackbar
          sx={{
            "&.MuiSnackbar-root": {
              top: "calc(10px + env(safe-area-inset-top))",
              right: { xs: "76px", sm: "auto" },
            },
            "& .MuiSnackbarContent-root": { minWidth: 0, paddingBlock: 0 },
            "& .MuiSnackbarContent-action": { paddingLeft: 0 },
          }}
          key={notice.key}
          open
          autoHideDuration={
            notice.undo ? (data.permanentUndo ? null : 10000) : 3000
          }
          onClose={(_, reason) => {
            if (reason !== "clickaway") dismiss();
          }}
          anchorOrigin={{ horizontal: "center", vertical: "top" }}
          message={<span role="status">{notice.text}</span>}
          action={
            <Stack direction="row">
              {notice.undo && (
                <Button
                  color="inherit"
                  onClick={async () => {
                    if (notice.undo && (await save(notice.undo))) dismiss(true);
                  }}
                >
                  Rückgängig
                </Button>
              )}
              <IconButton
                color="inherit"
                aria-label="Schließen"
                onClick={() => dismiss()}
              >
                <X size={18} />
              </IconButton>
            </Stack>
          }
        />
      )}
      {error && (
        <Modal
          title="Änderung nicht gespeichert"
          close={() => setError("")}
          actions={null}
        >
          <Alert severity="error">{error}</Alert>
        </Modal>
      )}
    </div>
  );
}
