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

export function TourCoach({
  step,
  back,
  next,
  exit,
}: {
  step: number;
  back: () => void;
  next: () => void;
  exit: () => void;
}) {
  const { text } = useLocale();
  const chapter = tourChapters[step];
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: "nearest" });
  }, [step]);
  return (
    <Paper
      component="section"
      aria-labelledby="tour-step-heading"
      data-tour-step={chapter.id}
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
          {text.tourProgress(step + 1, tourChapters.length)}
        </Typography>
        <Typography
          component="h2"
          id="tour-step-heading"
          ref={heading}
          tabIndex={-1}
          variant="h6"
        >
          {text.tour[chapter.id].title}
        </Typography>
        <Typography variant="body2">{text.tour[chapter.id].body}</Typography>
        <Stack direction="row" flexWrap="wrap" alignItems="center" gap={1}>
          <Button onClick={exit} color="inherit">
            {text.tourExit}
          </Button>
          <Button onClick={back} disabled={step === 0}>
            {text.tourBack}
          </Button>
          <Button onClick={next} variant="contained">
            {step === tourChapters.length - 1 ? text.tourFinish : text.tourNext}
          </Button>
        </Stack>
      </Stack>
    </Paper>
  );
}
