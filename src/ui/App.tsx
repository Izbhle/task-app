import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from "react";
import {
  Alert,
  BottomNavigation,
  BottomNavigationAction,
  Box,
  Button,
  IconButton,
  Typography,
} from "@mui/material";
import { Check, Plus, Settings as Gear } from "lucide-react";
import { registerScopedWorker } from "../worker";
import { useEnvironment } from "./EnvironmentProvider";
import { useLocale } from "../i18n/LanguageProvider";
import { frequencies, periodStart } from "../domain/calendar";
import { type Goal, type Ticket } from "../domain/model";
import {
  critical,
  confirmDraw,
  previewDraw,
  reasons,
} from "../domain/schedule";
import { Boards, boards, icons, type Board } from "./Boards";
import { GoalEditor, TaskEditor } from "./Editors";
import { Modal, Picker } from "./controls";
import { Settings } from "./Settings";
import { useAppBadge, type AppBadge } from "./useAppBadge";
import { useWorkspace } from "./useWorkspace";
import { Notifications } from "./Notifications";
import { useWhatsNew, WhatsNewDialog } from "./WhatsNew";
import { holdUpdate, updateHeld } from "./updateSafety";
import {
  practiceStore,
  tourChapters,
  TourCoach,
  TourContext,
  TourWelcome,
  tourDestinationDescription,
  tourDestinationStyle,
} from "./Onboarding";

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
type View = { board: Board; settings: boolean };
const home: View = { board: "Aktuell", settings: false };
function sameScreen(a: View, b: View) {
  return a.settings === b.settings && (a.settings || a.board === b.board);
}
type Practice = ReturnType<typeof practiceStore>;

export function App() {
  const { environment, store } = useEnvironment();
  const locale = useLocale();
  const workspace = useWorkspace(store);
  const { data, now, existingWorkspace, onboarding, setError } = workspace;
  const [session, setSession] = useState<Practice>();
  const [returnView, setReturnView] = useState<View>(home);
  const [dismissed, dismissWelcome] = useState(false);
  const [focusAfterTour, setFocusAfterTour] = useState(false);
  const [offline, setOffline] = useState(false);
  const settling = useRef(false);
  const safe = useRef(false);
  const welcome = Boolean(
    data && onboarding === "pending" && !dismissed && !session,
  );
  // A resumed pending first launch is still a new installation for What's New.
  const whatsNew = useWhatsNew(existingWorkspace, onboarding === "pending");
  useEffect(() => {
    if (import.meta.env.DEV) return;
    return registerScopedWorker(
      environment,
      () => setOffline(true),
      () => setError("offlineError"),
      () => safe.current && !updateHeld(),
    );
  }, [environment, setError]);
  const count = data?.badge
    ? data.tasks.filter((t) => critical(t, data, now)).length
    : 0;
  const badge = useAppBadge(
    environment.name === "prod",
    Boolean(session),
    data?.badge,
    count,
  );

  function startPractice(view: View) {
    if (settling.current) return;
    // The real store and current real notices stay in the mounted App. The
    // practice planner gets an entirely separate in-memory store.
    safe.current = false;
    setReturnView(view);
    setSession(practiceStore(locale));
  }

  async function finishPractice(status: "completed" | "skipped") {
    if (settling.current) return;
    settling.current = true;
    const release = holdUpdate();
    try {
      await store.finishOnboarding(status);
      await workspace.refresh();
    } catch {
      setError("saveFailed");
    } finally {
      dismissWelcome(true);
      setFocusAfterTour(true);
      setSession(undefined);
      settling.current = false;
      release();
    }
  }

  return session ? (
    <PracticePlanner
      store={session}
      view={returnView}
      safe={safe}
      offline={offline}
      finish={finishPractice}
    />
  ) : (
    <>
      <Planner
        workspace={workspace}
        view={returnView}
        safe={safe}
        offline={offline}
        welcome={welcome}
        restoreFocus={focusAfterTour}
        whatsNew={whatsNew}
        badge={badge}
        startPractice={startPractice}
      />
      {welcome && (
        <TourWelcome
          start={() => startPractice(home)}
          skip={() => void finishPractice("skipped")}
        />
      )}
    </>
  );
}

function PracticePlanner({
  store,
  view,
  safe,
  offline,
  finish,
}: {
  store: Practice;
  view: View;
  safe: RefObject<boolean>;
  offline: boolean;
  finish: (status: "completed" | "skipped") => Promise<void>;
}) {
  const workspace = useWorkspace(store, false);
  return (
    <TourContext.Provider value={{ exit: () => void finish("skipped") }}>
      <Planner
        workspace={workspace}
        view={view}
        safe={safe}
        offline={offline}
        finishPractice={finish}
      />
    </TourContext.Provider>
  );
}

function Planner({
  workspace,
  view,
  safe,
  offline,
  welcome = false,
  restoreFocus = false,
  whatsNew,
  startPractice,
  finishPractice,
  badge,
}: {
  workspace: ReturnType<typeof useWorkspace>;
  view: View;
  safe: RefObject<boolean>;
  offline: boolean;
  welcome?: boolean;
  restoreFocus?: boolean;
  whatsNew?: ReturnType<typeof useWhatsNew>;
  badge?: AppBadge;
  startPractice?: (view: View) => void;
  finishPractice?: (status: "completed" | "skipped") => Promise<void>;
}) {
  const { environment } = useEnvironment();
  const locale = useLocale();
  const { text, dateLabel, timeLabel, format } = locale;
  const {
    data,
    existingWorkspace,
    now,
    save,
    error,
    setError,
    refresh,
    notices,
    notify,
    dismiss,
    clear,
  } = workspace;
  const practice = Boolean(finishPractice);
  // Even the opening move to the task pool is demonstrated on the actual
  // navigation control. A requested chapter is not active until arrival.
  const [step, setStep] = useState(practice ? -1 : 0);
  const [pendingStep, requestStep] = useState<number | undefined>(
    practice ? 0 : undefined,
  );
  const [board, select] = useState<Board>(view.board);
  const [settings, configure] = useState(view.settings);
  const [editor, edit] = useState<Editor>();
  const [places, setPlaces] = useState<string[]>([]);
  const [drawChanged, setDrawChanged] = useState(false);
  const previousPreview = useRef<string | undefined>(undefined);
  const pointerChoice = useRef<string | undefined>(undefined);
  const keyboardChoice = useRef<string | undefined>(undefined);
  const [showWarnings, warn] = useState(false);
  const scroller = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const settingsButton = useRef<HTMLButtonElement>(null);
  const navigationButtons = useRef<
    Partial<Record<Board, HTMLButtonElement | null>>
  >({});
  const pendingChapter =
    pendingStep === undefined ? undefined : tourChapters[pendingStep];
  const focusDestination = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (!pendingChapter) {
      focusDestination.current = undefined;
      return;
    }
    if (!data || focusDestination.current === pendingStep) return;
    const target = pendingChapter.settings
      ? settingsButton.current
      : navigationButtons.current[pendingChapter.board];
    if (target) {
      focusDestination.current = pendingStep;
      target.focus({ preventScroll: true });
    }
  }, [data, pendingStep, pendingChapter]);
  const replayButton = useRef<HTMLButtonElement>(null);
  const focusRestored = useRef(false);
  useEffect(() => {
    if (
      !restoreFocus ||
      focusRestored.current ||
      practice ||
      welcome ||
      !data ||
      error ||
      whatsNew?.notes
    )
      return;
    focusRestored.current = true;
    (settings
      ? (replayButton.current ?? heading.current)
      : heading.current
    )?.focus();
  }, [restoreFocus, practice, welcome, data, error, whatsNew?.notes, settings]);
  useLayoutEffect(() => {
    safe.current = Boolean(
      !practice &&
      !welcome &&
      data &&
      existingWorkspace !== undefined &&
      !editor &&
      !error &&
      !notices.some((notice) => notice.undo) &&
      !whatsNew?.notes,
    );
  }, [
    practice,
    welcome,
    data,
    existingWorkspace,
    editor,
    error,
    notices,
    whatsNew?.notes,
    safe,
  ]);
  function arrive(next: number) {
    const chapter = tourChapters[next];
    if (!chapter) return;
    edit(undefined);
    setStep(next);
    requestStep(undefined);
    select(chapter.board);
    configure(chapter.settings);
    scroller.current?.scrollTo(0, 0);
  }
  function changeStep(next: number) {
    if (next === tourChapters.length) {
      void finishPractice?.("completed");
      return;
    }
    const chapter = tourChapters[next];
    if (!chapter) return;
    if (sameScreen({ board, settings }, chapter)) arrive(next);
    else {
      // Announce and highlight, but keep the current screen and step until
      // the person actually follows the indicated navigation control.
      requestStep(next);
      scroller.current?.scrollTo(0, 0);
    }
  }
  function openView(next: View, activated?: Board | "settings") {
    if (
      pendingStep !== undefined &&
      pendingChapter &&
      activated ===
        (pendingChapter.settings ? "settings" : pendingChapter.board) &&
      sameScreen(next, pendingChapter)
    ) {
      arrive(pendingStep);
      return;
    }
    select(next.board);
    configure(next.settings);
    scroller.current?.scrollTo(0, 0);
  }
  function navigate(tab: Board) {
    // Programmatic navigation from another planner action is not evidence
    // that the person followed the highlighted tour control.
    openView({ board: tab, settings: false });
  }
  function cancelTransition() {
    const current = tourChapters[step];
    if (!current) return;
    if (sameScreen({ board, settings }, current)) requestStep(undefined);
    else {
      // If the person explored another screen, guide them back to the
      // current chapter with the same visible cue, never teleport.
      requestStep(step);
      scroller.current?.scrollTo(0, 0);
    }
  }
  const cueSettings = Boolean(pendingChapter?.settings);
  const selectedPlaces = places.filter((id) =>
    data?.places.some((place) => place.id === id),
  );
  const preview =
    data && editor?.type === "draw"
      ? previewDraw(data, selectedPlaces, now)
      : undefined;
  const previewKey = preview ? JSON.stringify(preview.candidate) : undefined;
  useEffect(() => {
    if (
      previousPreview.current !== undefined &&
      previewKey !== undefined &&
      previousPreview.current !== previewKey
    )
      setDrawChanged(true);
    previousPreview.current = previewKey;
    if (previewKey === undefined) {
      pointerChoice.current = undefined;
      keyboardChoice.current = undefined;
    }
  }, [previewKey]);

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
  function warningText(title: string, why: ReturnType<typeof reasons>) {
    return (
      title +
      " – " +
      why
        .map((reason) => {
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
        })
        .join(" · ")
    );
  }
  const warnings = showWarnings
    ? data.tasks.flatMap((t) => {
        if (t.accepted !== null || !critical(t, data, now)) return [];
        const why = reasons(t, data, now);
        return why.length ? [warningText(t.title, why)] : [];
      })
    : [];
  const props = { data, now, save, close: () => edit(undefined) };
  const active = board === "Aktuell";
  async function takeNext() {
    if (!preview?.candidate) return;
    const expected = preview.candidate;
    let result: ReturnType<typeof confirmDraw> | undefined;
    const ok = await save((s, n) => {
      result = confirmDraw(s, selectedPlaces, n, expected);
    });
    if (!ok || !result) return;
    if (result.outcome === "stale") {
      setDrawChanged(true);
      return;
    }
    edit(undefined);
    warn(!!result.warnings.length);
    notify("taskAccepted");
    if (result.id) focusCard(result.id);
  }
  function primary() {
    if (active) {
      setPlaces(data?.selected ?? []);
      setDrawChanged(false);
      pointerChoice.current = undefined;
      keyboardChoice.current = undefined;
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
          {practice && (
            <Typography fontWeight={800} color="text.secondary">
              {text.tourPractice}
            </Typography>
          )}
          <Typography variant="h1" ref={heading} tabIndex={-1}>
            {settings ? text.settings : text.board[board]}
          </Typography>
        </Box>
        <IconButton
          ref={settingsButton}
          aria-label={settings ? text.backToBoard : text.settings}
          aria-describedby={
            cueSettings ? tourDestinationDescription : undefined
          }
          data-tour-target={cueSettings ? "settings" : undefined}
          color={settings ? "primary" : "default"}
          sx={{
            bgcolor: "background.paper",
            color: settings ? "primary.main" : "text.secondary",
            flexShrink: 0,
            ...(cueSettings
              ? { ...tourDestinationStyle, borderRadius: "50%" }
              : {}),
          }}
          onClick={() => openView({ board, settings: !settings }, "settings")}
        >
          {settings ? <Check /> : <Gear size={23} />}
        </IconButton>
      </header>
      <div className="board-area">
        <main
          className="frame"
          ref={scroller}
          key={settings ? "settings" : board}
        >
          {practice && (
            <TourCoach
              step={step}
              pendingStep={pendingStep}
              cancelTransition={cancelTransition}
              back={() => changeStep(step - 1)}
              next={() => changeStep(step + 1)}
              exit={() => void finishPractice?.("skipped")}
            />
          )}
          {settings ? (
            <>
              <Settings
                {...props}
                practice={practice}
                badge={badge}
                replayFocusRef={replayButton}
                replayTour={
                  startPractice
                    ? () => startPractice({ board, settings: true })
                    : undefined
                }
                showWhatsNew={whatsNew?.version ? whatsNew.reopen : undefined}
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
                  sx={{
                    mb: 1,
                    overflowWrap: "anywhere",
                    "& .MuiAlert-message": { minWidth: 0 },
                  }}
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
        {notices.length > 0 && (
          <Notifications
            notices={notices}
            permanentUndo={data.permanentUndo}
            save={save}
            dismiss={dismiss}
          />
        )}
      </div>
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
        className={
          "standalone" in navigator && navigator.standalone === true
            ? "ios-standalone-nav"
            : undefined
        }
        bgcolor="background.paper"
        aria-label={text.boardsLabel}
      >
        <BottomNavigation
          showLabels
          value={settings ? false : board}
          sx={{ height: "auto", minHeight: 70 }}
          onChange={(_, tab: Board) =>
            openView({ board: tab, settings: false }, tab)
          }
        >
          {boards.map((label, i) => {
            const Icon = icons[i];
            const cueTab =
              pendingChapter &&
              !pendingChapter.settings &&
              pendingChapter.board === label;
            return (
              <BottomNavigationAction
                key={label}
                ref={(el) => {
                  navigationButtons.current[label] = el;
                }}
                value={label}
                aria-describedby={
                  cueTab ? tourDestinationDescription : undefined
                }
                data-tour-target={cueTab ? label : undefined}
                aria-current={!settings && board === label ? "page" : undefined}
                icon={<Icon size={22} strokeWidth={1.85} />}
                label={text.board[label]}
                sx={{
                  minWidth: 0,
                  px: 0.5,
                  ...(cueTab ? tourDestinationStyle : {}),
                  "& .MuiBottomNavigationAction-label": {
                    whiteSpace: "normal",
                    overflowWrap: "anywhere",
                    textAlign: "center",
                    lineHeight: 1.15,
                  },
                }}
              />
            );
          })}
        </BottomNavigation>
      </Box>
      {editor?.type === "draw" && preview && (
        <Modal
          title={text.drawWhere}
          close={props.close}
          actions={
            <Button
              key={previewKey}
              disabled={!preview.candidate}
              variant="contained"
              // A new candidate is a new actionable element. An activation
              // started on the old name cannot be retargeted to the new one.
              onPointerDown={(event) => {
                if (event.isPrimary) {
                  pointerChoice.current = previewKey;
                  keyboardChoice.current = undefined;
                }
              }}
              onPointerCancel={() => {
                pointerChoice.current = undefined;
              }}
              onKeyDown={(event) => {
                if (event.key !== "Enter" && event.key !== " ") return;
                if (event.repeat) {
                  event.preventDefault();
                  return;
                }
                keyboardChoice.current = previewKey;
              }}
              onKeyUp={(event) => {
                if (event.key === " " && keyboardChoice.current !== previewKey)
                  event.preventDefault();
              }}
              onClick={(event) => {
                const started =
                  event.detail === 0
                    ? keyboardChoice.current
                    : pointerChoice.current;
                pointerChoice.current = undefined;
                keyboardChoice.current = undefined;
                // Detail zero also supports direct assistive activation.
                if (
                  event.detail > 1 ||
                  (started !== previewKey &&
                    (started !== undefined || event.detail !== 0))
                )
                  return;
                void takeNext();
              }}
              sx={{
                minWidth: 0,
                maxWidth: "100%",
                overflowWrap: "anywhere",
                whiteSpace: "normal",
              }}
            >
              {preview.candidate
                ? text.drawTask(preview.candidate.title)
                : preview.outcome === "empty"
                  ? text.drawEmpty
                  : text.drawNoMatch}
            </Button>
          }
        >
          <Typography variant="body2">{text.drawActionHelp}</Typography>
          <Typography color="text.secondary">
            {data.places.length ? text.drawMultiple : text.drawAddPlaces}
          </Typography>
          <Picker
            focus
            label={text.places}
            emptyLabel={text.noPlacesSelected}
            options={data.places}
            value={selectedPlaces}
            change={(next) => {
              setPlaces(next);
              setDrawChanged(false);
            }}
          />
          <Typography variant="body2" color="text.secondary">
            {text.drawNoPlaces}
          </Typography>
          {drawChanged && preview.candidate && (
            <Alert severity="info">{text.drawChanged}</Alert>
          )}
          {!preview.candidate && preview.warnings.length > 0 && (
            <Alert
              severity="error"
              sx={{
                overflowWrap: "anywhere",
                "& .MuiAlert-message": { minWidth: 0 },
              }}
            >
              {preview.warnings.map((w, index) => (
                <div key={index}>{warningText(w.title, w.reasons)}</div>
              ))}
            </Alert>
          )}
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
      {whatsNew?.notes && whatsNew.version && (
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
