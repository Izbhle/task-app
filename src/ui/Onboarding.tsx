import { createContext, useContext, useEffect, useRef } from "react";
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useLocale } from "../i18n/LanguageProvider";
import { isLanguage, languages, type Locale } from "../i18n/locale";
import { empty, newGoal, newTicket } from "../domain/model";
import { endTask, requireItem, saveTicket } from "../domain/changes";
import { createPracticeStore } from "../data/store";
import type { Board } from "./Boards";

// Stable semantic journey IDs; navigate the actual screens. The localized
// explanations and the end-to-end journey tests evolve with these chapters.
export const tourChapters = [
  { id: "pool", board: "Vorgeplant", settings: false },
  { id: "contexts", board: "Vorgeplant", settings: true },
  { id: "draw", board: "Aktuell", settings: false },
  { id: "finish", board: "Aktuell", settings: false },
  { id: "goals", board: "Vorsätze", settings: false },
  { id: "currentGoal", board: "Aktuell", settings: false },
  { id: "archive", board: "Abgeschlossen", settings: false },
  { id: "settings", board: "Abgeschlossen", settings: true },
] as const satisfies readonly {
  id: keyof Locale["text"]["tour"];
  board: Board;
  settings: boolean;
}[];

export function practiceStore(locale: Locale, now = Date.now()) {
  const sample = locale.text.tourSamples;
  const data = empty(now);
  const place = crypto.randomUUID();
  const profile = crypto.randomUUID();
  data.places.push({ id: place, name: sample.place });
  data.profiles.push({
    id: profile,
    name: sample.window,
    days: [1, 2, 3, 4, 5, 6, 0],
    start: 0,
    end: 1440,
  });
  const task = (title: string) => ({
    ...newTicket(crypto.randomUUID(), now),
    title,
  });
  saveTicket(
    data,
    {
      ...task(sample.task),
      priority: "Hoch",
      places: [place],
      profiles: [profile],
    },
    now,
  );
  saveTicket(data, task(sample.otherTask), now);
  saveTicket(data, task(sample.activeTask), now, true);
  const archived = task(sample.archivedTask);
  saveTicket(data, archived, now, true);
  const active = requireItem(data.tasks, archived.id);
  endTask(data, active, "Abgeschlossen", now);
  data.goals.push({
    ...newGoal(crypto.randomUUID(), now),
    title: sample.goal,
    standard: sample.target,
    defaultUnits: 2,
  });
  // Keep the example's day/period stable while the user is practicing.
  return createPracticeStore(data, () => now);
}

export const TourContext = createContext<null | { exit: () => void }>(null);
export function useTour() {
  return useContext(TourContext);
}

export function TourWelcome({
  start,
  skip,
}: {
  start: () => void;
  skip: () => void;
}) {
  const { text, language, setLanguage } = useLocale();
  return (
    <Dialog
      open
      disableRestoreFocus
      onClose={(_, reason) => {
        if (reason === "escapeKeyDown") skip();
      }}
      aria-labelledby="tour-welcome-title"
    >
      <DialogTitle id="tour-welcome-title">{text.tourWelcome}</DialogTitle>
      <DialogContent>
        <Stack gap={2} pt={1}>
          <Typography>{text.tourWelcomeBody}</Typography>
          <TextField
            label={text.language}
            select
            value={language}
            onChange={(event) => {
              if (isLanguage(event.target.value))
                setLanguage(event.target.value);
            }}
            slotProps={{ select: { native: true } }}
          >
            {Object.entries(languages).map(([code, name]) => (
              <option key={code} value={code} lang={code}>
                {name}
              </option>
            ))}
          </TextField>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ flexWrap: "wrap" }}>
        <Button onClick={skip}>{text.tourSkip}</Button>
        <Button variant="contained" autoFocus onClick={start}>
          {text.tourStart}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// Highlight the actual destination, not a mock tab. Textual guidance plus
// programmatic focus make the cue usable independently of color or motion.
export const tourDestinationDescription =
  "tour-step-heading tour-transition-help";
export const tourDestinationStyle = {
  outline: "3px solid",
  outlineColor: "primary.main",
  color: "primary.main",
  outlineOffset: "-3px",
  bgcolor: "var(--app-action-surface)",
  borderRadius: "8px",
} as const;

export function TourCoach({
  step,
  pendingStep,
  cancelTransition,
  back,
  next,
  exit,
}: {
  step: number;
  pendingStep?: number;
  cancelTransition: () => void;
  back: () => void;
  next: () => void;
  exit: () => void;
}) {
  const { text } = useLocale();
  const chapter = tourChapters[Math.max(0, step)];
  const destination =
    pendingStep === undefined ? undefined : tourChapters[pendingStep];
  const navigating = destination !== undefined;
  const finishing = !navigating && step === tourChapters.length - 1;
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (navigating) return; // Planner focuses the actual destination control.
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: "nearest" });
  }, [step, navigating]);
  return (
    <Paper
      component="section"
      aria-labelledby="tour-step-heading"
      data-tour-step={step < 0 ? "start" : chapter.id}
      data-tour-transition={destination?.id}
      elevation={0}
      sx={{
        p: 2,
        mb: 2,
        border: "1px solid",
        borderColor: "divider",
        borderRadius: "18px",
      }}
    >
      <Stack gap={1.25}>
        <Typography color="text.secondary" variant="body2" role="status">
          {text.tourProgress(Math.max(1, step + 1), tourChapters.length)}
        </Typography>
        <Typography
          component="h2"
          id="tour-step-heading"
          ref={heading}
          tabIndex={-1}
          variant="h6"
        >
          {destination
            ? text.tourTransitionTitle(
                destination.settings
                  ? text.settings
                  : text.board[destination.board],
              )
            : text.tour[chapter.id].title}
        </Typography>
        <Typography
          id={destination ? "tour-transition-help" : undefined}
          role={destination ? "status" : undefined}
          variant="body2"
        >
          {destination
            ? destination.settings
              ? text.tourTransitionSettings
              : text.tourTransitionTab
            : text.tour[chapter.id].body}
        </Typography>
        <Stack direction="row" flexWrap="wrap" alignItems="center" gap={1}>
          {!finishing && (
            <Button onClick={exit} color="inherit">
              {text.tourExit}
            </Button>
          )}
          {navigating ? (
            step >= 0 &&
            pendingStep !== step && (
              <Button onClick={cancelTransition}>
                {text.tourCancelTransition(step + 1)}
              </Button>
            )
          ) : (
            <>
              <Button onClick={back} disabled={step === 0}>
                {text.tourBack}
              </Button>
              <Button onClick={next} variant="contained">
                {finishing ? text.tourFinish : text.tourNext}
              </Button>
            </>
          )}
        </Stack>
      </Stack>
    </Paper>
  );
}
