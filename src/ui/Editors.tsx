import { useTour, tourMark } from "./Onboarding";
import { UnitPicker } from "./GoalUnits";
import { useLayoutEffect, useRef, useState } from "react";
import {
  Alert,
  Button,
  Collapse,
  FormControlLabel,
  MenuItem,
  Stack,
  Switch,
  TextField,
  Typography,
  ToggleButton,
  ToggleButtonGroup,
  useMediaQuery,
} from "@mui/material";
import { ChevronDown, ChevronUp } from "lucide-react";
import { Modal, Picker } from "./controls";
import { useLocale } from "../i18n/LanguageProvider";
import {
  frequencies,
  nextReset,
  day,
  local,
  minutes,
  time,
} from "../domain/calendar";
import {
  newGoal,
  unitTarget,
  unitLimit,
  newTicket,
  priorities,
  type Goal,
  type State,
  type Ticket,
} from "../domain/model";
import {
  requireItem,
  RuleError,
  saveTicket,
  updateSchedule,
  setUnitDefault,
} from "../domain/changes";
import { deadline, effective } from "../domain/schedule";
import { useFormSave, type Save } from "./useWorkspace";

type Props = { data: State; now: number; save: Save; close: () => void };
export function Notes({
  value,
  set,
}: {
  value: string;
  set: (v: string) => void;
}) {
  const { text } = useLocale();
  return (
    <TextField
      label={text.notes}
      value={value}
      onChange={(e) => set(e.target.value)}
      multiline
      minRows={2}
    />
  );
}
function OptionalField({
  label,
  clearLabel,
  type,
  value,
  change,
  hint,
}: {
  label: string;
  clearLabel: string;
  type: "date" | "time";
  value: string;
  change: (value: string) => void;
  hint?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  // Keep the native reset baseline empty, even when opening a saved task.
  // A controlled React value also writes the input's defaultValue.
  useLayoutEffect(() => {
    const input = ref.current;
    if (!input) return;
    if (input.value !== value) input.value = value;
  }, [value]);

  function sync() {
    const input = ref.current;
    if (input && input.value !== value) change(input.value);
  }

  return (
    <Stack gap={0.5} alignItems="start">
      <TextField
        fullWidth
        label={label}
        type={type}
        helperText={hint}
        inputRef={ref}
        slotProps={{ inputLabel: { shrink: true } }}
        onInput={() => {
          const input = ref.current;
          sync();
          // iPhone Reset emits an empty input event without ending editing.
          if (
            input &&
            value &&
            input.value === "" &&
            !input.validity.badInput &&
            input.ownerDocument.activeElement === input &&
            /iPhone/.test(navigator.userAgent)
          ) {
            input.blur();
          }
        }}
        onChange={sync}
        onBlur={sync}
      />
      <Button
        aria-disabled={!value}
        onClick={value ? () => change("") : undefined}
        sx={{
          minHeight: 44,
          '&[aria-disabled="true"]': {
            color: "text.disabled",
            pointerEvents: "none",
          },
        }}
      >
        {clearLabel}
      </Button>
    </Stack>
  );
}

export function TaskEditor({
  data,
  now,
  save: currentSave,
  close,
  task,
  accepted,
}: Props & { task?: Ticket; accepted: () => void }) {
  const { text, dateLabel, timeLabel } = useLocale();
  const tour = useTour();
  const [t, set] = useState(() => task ?? newTicket(crypto.randomUUID(), now));
  const [more, setMore] = useState(!!task);
  const save = useFormSave(currentSave);
  const [invalid, setInvalid] = useState(false);
  const due = typeof t.due === "number" ? day(t.due) : (t.due ?? "");
  const at = typeof t.due === "number" ? time(t.due) : "";
  const end = effective(t, data);
  // Native input/change/blur and switch activation can occur in the same
  // interaction. Compose edits against the latest draft rather than replacing
  // other fields with a callback's render snapshot.
  function setDueDate(date: string) {
    set((draft) => {
      const clock = typeof draft.due === "number" ? time(draft.due) : "";
      return {
        ...draft,
        due: date ? (clock ? local(date, 0, minutes(clock)) : date) : null,
        important: !!date && draft.important,
      };
    });
  }
  function setDueTime(clock: string) {
    set((draft) => {
      const date = typeof draft.due === "number" ? day(draft.due) : draft.due;
      if (!date) return draft;
      return {
        ...draft,
        due: clock ? local(date, 0, minutes(clock)) : date,
      };
    });
  }
  async function submit(direct = false) {
    if (!t.title.trim()) {
      setInvalid(true);
      return;
    }
    if (
      await save(
        (s, n) => {
          if (task) requireItem(s.tasks, task.id);
          saveTicket(s, t, n, direct);
        },
        direct ? "taskAccepted" : task ? "saved" : "taskPlanned",
      )
    ) {
      if (
        !direct &&
        tour?.ids.place &&
        tour.ids.window &&
        t.places.includes(tour.ids.place) &&
        t.profiles.includes(tour.ids.window)
      )
        tour.act("taskSave", t.id);
      close();
      if (direct) accepted();
    }
  }
  return (
    <Modal
      title={task ? text.editTask : text.newTask}
      close={close}
      actions={
        <Button
          {...tourMark(tour, "taskSave")}
          variant="contained"
          onClick={() => submit()}
        >
          {task ? text.save : text.plan}
        </Button>
      }
    >
      <TextField
        {...tourMark(tour, "taskTitle")}
        autoFocus
        label={text.title}
        value={t.title}
        error={invalid && !t.title.trim()}
        helperText={invalid && !t.title.trim() ? text.titleRequired : undefined}
        onChange={(e) => {
          set({ ...t, title: e.target.value });
          if (e.target.value.trim()) tour?.act("taskTitle");
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.nativeEvent.isComposing) void submit();
        }}
      />
      <Notes value={t.notes} set={(notes) => set({ ...t, notes })} />
      <Button
        {...tourMark(tour, "taskDetails")}
        aria-expanded={more}
        onClick={() => {
          setMore(!more);
          if (!more) tour?.act("taskDetails");
        }}
        endIcon={more ? <ChevronUp /> : <ChevronDown />}
      >
        {text.moreOptions}
      </Button>
      <Collapse in={more} unmountOnExit>
        <Stack gap={2} pt={1}>
          <TextField
            select
            label={text.priority}
            value={t.priority}
            onChange={(e) =>
              set({
                ...t,
                priority:
                  priorities.find((p) => p === e.target.value) ?? "Normal",
              })
            }
          >
            {priorities.map((p) => (
              <MenuItem key={p} value={p}>
                {text.priorities[p]}
              </MenuItem>
            ))}
          </TextField>
          <Picker
            guideAction="taskPlaces"
            label={text.places}
            emptyLabel={text.noPlacesSelected}
            options={data.places}
            value={t.places}
            change={(places) => {
              set({ ...t, places });
              if (tour?.ids.place && places.includes(tour.ids.place))
                tour.act("taskPlaces");
            }}
          />
          <Picker
            guideAction="taskWindows"
            label={text.profiles}
            emptyLabel={text.anytime}
            options={data.profiles}
            value={t.profiles}
            change={(profiles) => {
              set({ ...t, profiles });
              if (tour?.ids.window && profiles.includes(tour.ids.window))
                tour.act("taskWindows");
            }}
          />
          <OptionalField
            label={text.availableFrom}
            clearLabel={text.clearAvailableFrom}
            type="date"
            value={t.from ?? ""}
            change={(from) => set({ ...t, from: from || null })}
          />
          <OptionalField
            label={text.due}
            clearLabel={text.clearDue}
            type="date"
            value={due}
            change={setDueDate}
          />
          {due && (
            <>
              <OptionalField
                label={text.clockTime}
                clearLabel={text.clearTime}
                type="time"
                hint={text.endOfDayHint}
                value={at}
                change={setDueTime}
              />
              <FormControlLabel
                label={text.importantHint}
                onMouseDown={(event) => {
                  // WebKit can blur a focused native date/time input during
                  // label mousedown, moving the scrolled dialog under the
                  // pointer before mouseup. Keep that one native edit focused
                  // until the associated label's normal click activation.
                  // This does not intercept touch scrolling or keyboard input.
                  const focused =
                    event.currentTarget.ownerDocument.activeElement;
                  if (
                    event.button === 0 &&
                    focused instanceof HTMLInputElement &&
                    (focused.type === "date" || focused.type === "time") &&
                    event.currentTarget
                      .closest('[role="dialog"]')
                      ?.contains(focused)
                  )
                    event.preventDefault();
                }}
                control={
                  <Switch
                    checked={t.important}
                    onChange={(_, important) =>
                      set((draft) => ({
                        ...draft,
                        important: !!draft.due && important,
                      }))
                    }
                  />
                }
              />
              {end <= now ? (
                <Alert severity="warning">{text.noChanceBeforeDue}</Alert>
              ) : (
                end < deadline(t) && (
                  <Stack gap={0.5}>
                    <Typography>
                      {text.lastChanceAt(dateLabel(end), timeLabel(end))}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {text.lastChanceHint}
                    </Typography>
                  </Stack>
                )
              )}
            </>
          )}
        </Stack>
      </Collapse>
      {!task && (
        <Button
          onClick={() => submit(true)}
          sx={{ bgcolor: "var(--app-action-surface)" }}
        >
          {text.acceptDirectly}
        </Button>
      )}
    </Modal>
  );
}

export function GoalEditor({
  now,
  save: currentSave,
  close,
  goal,
  currentPeriod,
}: Props & { goal?: Goal; currentPeriod: boolean }) {
  const { text, dateLabel } = useLocale();
  const tour = useTour();
  const [g, set] = useState(() => goal ?? newGoal(crypto.randomUUID(), now));
  const compact = useMediaQuery("(max-width: 20.99em)");
  const [frequency, choose] = useState(
    g.nextSchedule?.frequency ?? g.frequency,
  );
  const [nextTarget, setNextTarget] = useState(
    g.nextSchedule?.standard ?? g.standard,
  );
  const [unitInput, setUnitInput] = useState<number | null>(null);
  const units = unitInput ?? (currentPeriod ? unitTarget(g) : g.defaultUnits);
  const minimum = currentPeriod ? g.completedUnits + 1 : 1;
  const period = text.periods[currentPeriod ? g.frequency : frequency];
  const futureOnly =
    g.status !== "Offen" ||
    g.unitOverride !== null ||
    units <= g.completedUnits;
  const unitField = (
    <UnitPicker
      guideAction={currentPeriod ? undefined : "goalCount"}
      label={currentPeriod ? text.periodUnits : text.defaultUnits}
      value={units}
      onChange={(value) => {
        setUnitInput(value);
        if (value >= 2 && !currentPeriod) tour?.act("goalCount");
      }}
      minimum={minimum}
      maximum={unitLimit}
      hint={
        currentPeriod
          ? text.unitSummary(g.completedUnits, g.defaultUnits)
          : futureOnly
            ? text.unitsNextRepeat
            : text.unitsPerPeriod(period.unit)
      }
    />
  );
  const changing = !!goal && frequency !== g.frequency;
  const deferred = changing && goal.status !== "Offen";
  const standard = deferred ? nextTarget : g.standard;
  const save = useFormSave(currentSave);
  const [invalid, setInvalid] = useState(false);
  async function submit() {
    if (!g.title.trim()) {
      setInvalid(true);
      return;
    }
    if (
      await save((s, n) => {
        if (!goal)
          s.goals.push({
            ...newGoal(g.id, n, frequency),
            title: g.title.trim(),
            standard: g.standard,
            defaultUnits: units,
            notes: g.notes,
            rank: Math.max(-1, ...s.goals.map((i) => i.rank)) + 1,
          });
        else {
          const old = requireItem(s.goals, g.id);
          if (currentPeriod) {
            if (old.periodStart !== g.periodStart || old.status !== "Offen")
              throw new RuleError("periodEndedReopen");
            old.override = g.override;
            if (unitInput !== null)
              old.unitOverride = units === old.defaultUnits ? null : units;
            old.periodNotes = g.periodNotes;
          } else {
            if (old.periodStart !== g.periodStart)
              throw new RuleError("periodChangedReopen");
            updateSchedule(old, frequency, standard, n);
            setUnitDefault(old, units);
            old.title = g.title.trim();
            old.notes = g.notes;
          }
        }
      }, "goalSaved")
    ) {
      if (!goal && units >= 2) tour?.act("goalSave", g.id);
      close();
    }
  }
  return (
    <Modal
      title={
        currentPeriod ? period.editTarget : goal ? text.editGoal : text.newGoal
      }
      close={close}
      actions={
        <Button
          {...tourMark(tour, "goalSave")}
          variant="contained"
          color="secondary"
          onClick={submit}
        >
          {text.save}
        </Button>
      }
    >
      {currentPeriod ? (
        <>
          <Typography>{g.title}</Typography>
          <TextField
            autoFocus
            label={period.target}
            value={g.override ?? g.standard}
            onChange={(e) => set({ ...g, override: e.target.value })}
          />
          {unitField}
          <Button
            onClick={() => {
              set({ ...g, override: null });
              if (g.defaultUnits >= minimum) setUnitInput(g.defaultUnits);
            }}
          >
            {text.useDefault}
          </Button>
          {g.defaultUnits < minimum && (
            <Typography variant="body2" color="text.secondary">
              {text.defaultCountProtected}
            </Typography>
          )}
          <Notes
            value={g.periodNotes ?? g.notes}
            set={(periodNotes) => set({ ...g, periodNotes })}
          />
        </>
      ) : (
        <>
          <TextField
            {...tourMark(tour, "goalTitle")}
            autoFocus
            label={text.title}
            value={g.title}
            onChange={(e) => {
              set({ ...g, title: e.target.value });
              if (e.target.value.trim()) tour?.act("goalTitle");
            }}
            error={invalid && !g.title.trim()}
            helperText={
              invalid && !g.title.trim() ? text.titleRequired : undefined
            }
          />
          <Stack gap={0.75}>
            <Typography variant="body2" fontWeight={650} color="text.secondary">
              {text.repeat}
            </Typography>
            <ToggleButtonGroup
              {...tourMark(tour, "goalRepeat")}
              exclusive
              fullWidth
              color="secondary"
              orientation={compact ? "vertical" : "horizontal"}
              aria-label={text.repeat}
              value={frequency}
              onChange={(_, value) => {
                // Selecting the already-active repeat is a valid explicit
                // choice (exclusive ToggleButtonGroup reports null).
                if (value) choose(value);
                tour?.act("goalRepeat");
              }}
              sx={{
                "& button": {
                  width: compact ? "100%" : "auto",
                  flex: "1 1 auto",
                  px: 0.25,
                  minHeight: 44,
                  fontSize: ".875rem",
                  lineHeight: 1.3,
                  overflowWrap: "anywhere",
                },
              }}
            >
              {frequencies.map((f) => (
                <ToggleButton key={f} value={f}>
                  {text.periods[f].label}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
            <Typography variant="body2" color="text.secondary" role="status">
              {deferred
                ? text.deferredRepeat(
                    text.periods[frequency].label,
                    dateLabel(
                      nextReset(goal.frequency, goal.periodStart),
                      true,
                    ),
                  )
                : (changing ? text.applyImmediately : "") +
                  text.nextRepeatOn(
                    dateLabel(
                      nextReset(
                        frequency,
                        !goal || (changing && day(now) > goal.periodStart)
                          ? day(now)
                          : goal.periodStart,
                      ),
                      true,
                    ),
                  )}
            </Typography>
          </Stack>
          <TextField
            {...tourMark(tour, "goalTarget")}
            label={period.defaultTarget}
            value={standard}
            onChange={(e) => {
              if (deferred) setNextTarget(e.target.value);
              else set({ ...g, standard: e.target.value });
              if (e.target.value.trim()) tour?.act("goalTarget");
            }}
          />
          {unitField}
          <Notes value={g.notes} set={(notes) => set({ ...g, notes })} />
        </>
      )}
    </Modal>
  );
}
