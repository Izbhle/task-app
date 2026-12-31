import { useEffect, useLayoutEffect, useRef, useState } from "react";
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
import { registerScopedWorker } from "../worker";
import { useEnvironment } from "./EnvironmentProvider";
import { useLocale } from "../i18n/LanguageProvider";
import { messageText } from "../i18n/locale";
import { frequencies, periodStart } from "../domain/calendar";
import { type Goal, type Ticket } from "../domain/model";
import { critical, draw, reasons } from "../domain/schedule";
import { Boards, boards, icons, type Board } from "./Boards";
import { GoalEditor, TaskEditor } from "./Editors";
import { Modal, Picker } from "./controls";
import { Settings } from "./Settings";
import { useWorkspace } from "./useWorkspace";
import { useWhatsNew, WhatsNewDialog } from "./WhatsNew";
import { updateHeld } from "./updateSafety";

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
  const { environment } = useEnvironment();
  const locale = useLocale();
  const { text, dateLabel, timeLabel, format } = locale;
  const {
    data,
    existingWorkspace,
    isBusy,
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
  const whatsNew = useWhatsNew(existingWorkspace);
  const [board, select] = useState<Board>("Aktuell");
  const [settings, configure] = useState(false);
  const [editor, edit] = useState<Editor>();
  const [places, setPlaces] = useState<string[]>([]);
  const [showWarnings, warn] = useState(false);
  const [offline, setOffline] = useState(false);
  const scroller = useRef<HTMLElement>(null);
  const safe = useRef(false);
  useLayoutEffect(() => {
    safe.current = Boolean(
      data &&
      existingWorkspace !== undefined &&
      !editor &&
      !error &&
      !notice?.undo &&
      !whatsNew.notes,
    );
  }, [data, existingWorkspace, editor, error, notice, whatsNew.notes]);
  useEffect(() => {
    if (import.meta.env.DEV) return;
    return registerScopedWorker(
      environment,
      () => setOffline(true),
      () => setError("offlineError"),
      () => safe.current && !isBusy() && !updateHeld(),
    );
  }, [environment, setError, isBusy]);
  const count = data?.badge
    ? data.tasks.filter((t) => critical(t, data, now)).length
    : 0;
  useEffect(() => {
    if (environment.name === "test" || !navigator.setAppBadge) return;
    void (
      count ? navigator.setAppBadge(count) : navigator.clearAppBadge()
    ).catch(() => {});
  }, [count, environment.name]);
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
            action={<Button onClick={refresh}>{text.retry}</Button>}
          >
            {text[error]}
          </Alert>
        ) : (
          text.loading
        )}
      </Box>
    );
  const warnings = showWarnings
    ? data.tasks.flatMap((t) => {
        if (t.accepted !== null || !critical(t, data, now)) return [];
        const why = reasons(t, data, now).map((reason) => {
          switch (reason.kind) {
            case "place":
              return text.placeRequired(text.eitherPlace(reason.places));
            case "noTime":
              return text.noTimeWindow;
            case "availableFrom":
              return text.possibleFrom(
                dateLabel(reason.at),
                timeLabel(reason.at),
              );
          }
        });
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
    notify(
      result.outcome === "accepted"
        ? "taskAccepted"
        : result.outcome === "noMatch"
          ? "drawNoMatch"
          : "drawEmpty",
    );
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
              ? text.configureApp
              : new Date(now).toLocaleDateString(format, {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                })}
          </Typography>
          {environment.name === "test" && (
            <Typography color="warning.main" fontWeight={800}>
              TEST
            </Typography>
          )}
          <Typography variant="h1">
            {settings ? text.settings : text.board[board]}
          </Typography>
        </Box>
        <IconButton
          aria-label={settings ? text.backToBoard : text.settings}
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
        {settings ? (
          <>
            <Settings
              {...props}
              showWhatsNew={whatsNew.version ? whatsNew.reopen : undefined}
              reset={() => {
                clear();
                warn(false);
                navigate("Aktuell");
                notify("backupRestored");
              }}
            />
            {offline && (
              <Typography variant="body2" textAlign="center" mt={2}>
                {text.offlineReady}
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
                    closeText={text.close}
                    onClose={() =>
                      save((s, n) => {
                        s.reminders[f].seen = periodStart(f, n);
                      })
                    }
                  >
                    {text.periods[f].prompt}
                  </Alert>
                );
              })}
            {active &&
              data.backupHint &&
              now - (data.lastExport ?? data.started) >= 30 * 86400000 && (
                <Alert severity="info" sx={{ mb: 1 }}>
                  {text.backupReminder}
                </Alert>
              )}
            {active && warnings.length > 0 && (
              <Alert
                severity="error"
                sx={{ mb: 1 }}
                closeText={text.close}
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
              ? text.nextTask
              : board === "Vorgeplant"
                ? text.newTask
                : text.newGoal}
          </Button>
        </footer>
      )}
      <Box
        component="nav"
        bgcolor="background.paper"
        aria-label={text.boardsLabel}
      >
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
                label={text.board[label]}
              />
            );
          })}
        </BottomNavigation>
      </Box>
      {editor?.type === "draw" && (
        <Modal
          title={text.drawWhere}
          close={props.close}
          actions={
            <Button variant="contained" onClick={takeNext}>
              {text.drawTask}
            </Button>
          }
        >
          <Typography color="text.secondary">
            {data.places.length ? text.drawMultiple : text.drawAddPlaces}
          </Typography>
          <Picker
            focus
            label={text.places}
            emptyLabel={text.noPlacesSelected}
            options={data.places}
            value={places}
            change={setPlaces}
          />
          <Typography variant="body2" color="text.secondary">
            {text.drawNoPlaces}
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
          message={
            <span role="status">{messageText(notice.text, locale)}</span>
          }
          action={
            <Stack direction="row">
              {notice.undo && (
                <Button
                  color="inherit"
                  onClick={async () => {
                    if (notice.undo && (await save(notice.undo))) dismiss(true);
                  }}
                >
                  {text.undo}
                </Button>
              )}
              <IconButton
                color="inherit"
                aria-label={text.close}
                onClick={() => dismiss()}
              >
                <X size={18} />
              </IconButton>
            </Stack>
          }
        />
      )}
      {whatsNew.notes && whatsNew.version && (
        <WhatsNewDialog
          notes={whatsNew.notes}
          version={whatsNew.version}
          close={whatsNew.close}
        />
      )}
      {error && (
        <Modal
          title={text.changeNotSaved}
          close={() => setError(null)}
          actions={null}
        >
          <Alert severity="error">{text[error]}</Alert>
        </Modal>
      )}
    </div>
  );
}
