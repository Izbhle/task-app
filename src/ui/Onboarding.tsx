import { createContext, useContext } from "react";
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Paper,
  LinearProgress,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useLocale } from "../i18n/LanguageProvider";
import { isLanguage, languages, type Locale } from "../i18n/locale";
import { empty } from "../domain/model";
import { createPracticeStore } from "../data/store";

// Each milestone corresponds to a real, semantically meaningful action.
export const tourActions = [
  "goalNav",
  "goalNew",
  "goalTitle",
  "goalRepeat",
  "goalTarget",
  "goalCount",
  "goalSave",
  "nowGoal",
  "goalOpen",
  "goalUnit",
  "poolNav",
  "settingsOpen",
  "placeNew",
  "placeEdit",
  "windowNew",
  "windowEdit",
  "poolReturn",
  "taskNew",
  "taskTitle",
  "taskDetails",
  "taskPlaces",
  "taskWindows",
  "taskSave",
  "nowTask",
  "drawOpen",
  "drawPlaces",
  "drawAccept",
  "taskOpen",
  "taskComplete",
  "archiveNav",
  "archiveOpen",
  "finish",
] as const;
export type TourAction = (typeof tourActions)[number];
export type TourGuide = {
  step: TourAction;
  act: (action: TourAction, id?: string) => void;
  reset: (from: readonly TourAction[], to: TourAction) => void;
  ids: { goal?: string; place?: string; window?: string; task?: string };
  exit: () => void;
  restart: () => void;
};
export function practiceStore(_locale: Locale, now = Date.now()) {
  // Comfortable deterministic daytime practice, independent of real time
  // window restrictions and without seeding or persisting any real data.
  const date = new Date(now);
  date.setHours(12, 0, 0, 0);
  const clock = date.valueOf();
  return createPracticeStore(empty(clock), () => clock);
}
export const TourContext = createContext<TourGuide | null>(null);
export function useTour() {
  return useContext(TourContext);
}
export function tourMark(
  tour: TourGuide | null,
  action: TourAction,
  applies = true,
) {
  return {
    "data-tour-target": tour?.step === action && applies ? action : undefined,
  };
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

export function TourCue({ tour }: { tour: TourGuide }) {
  const { text } = useLocale();
  const index = tourActions.indexOf(tour.step);
  return (
    <Stack gap={0.75} data-tour-cue={tour.step}>
      <LinearProgress
        variant="determinate"
        value={(100 * index) / (tourActions.length - 1)}
        aria-label={text.tourProgressLabel}
        aria-valuetext={text.tourProgressValue(index, tourActions.length - 1)}
      />
      <Typography role="status" variant="body2">
        {text.tourWhy[tour.step]}
      </Typography>
    </Stack>
  );
}

export function TourCoach({ tour }: { tour: TourGuide }) {
  const { text } = useLocale();
  return (
    <Paper
      component="section"
      aria-label={text.tourPractice}
      data-tour-step={tour.step}
      elevation={0}
      sx={{
        p: 1.5,
        mb: 1.5,
        border: "1px solid",
        borderColor: "divider",
        borderRadius: "18px",
      }}
    >
      <TourCue tour={tour} />
      {tour.step === "finish" ? (
        <Button
          {...tourMark(tour, "finish")}
          variant="contained"
          onClick={() => tour.act("finish")}
        >
          {text.tourFinish}
        </Button>
      ) : (
        <Stack direction="row" flexWrap="wrap">
          <Button size="small" color="inherit" onClick={tour.exit}>
            {text.tourExit}
          </Button>
          <Button size="small" onClick={tour.restart}>
            {text.tourRestart}
          </Button>
        </Stack>
      )}
    </Paper>
  );
}
