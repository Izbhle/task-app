import { UnitPicker } from "./GoalUnits";
import { useState } from "react";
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
const clearDateButton = {
  minHeight: 44,
  '&[aria-disabled="true"]': {
    color: "text.disabled",
    pointerEvents: "none",
  },
};
export function TaskEditor({
  data,
  now,
  save: currentSave,
  close,
  task,
  accepted,
}: Props & { task?: Ticket; accepted: () => void }) {
  const { text, dateLabel, timeLabel } = useLocale();
  const [t, set] = useState(() => task ?? newTicket(crypto.randomUUID(), now));
  const [more, setMore] = useState(!!task);
  const save = useFormSave(currentSave);
  const [invalid, setInvalid] = useState(false);
  const due = typeof t.due === "number" ? day(t.due) : (t.due ?? "");
  const at = typeof t.due === "number" ? time(t.due) : "";
  const end = effective(t, data);
  function setDue(date: string, clock: string) {
    set({
      ...t,
      due: date ? (clock ? local(date, 0, minutes(clock)) : date) : null,
      important: !!date && t.important,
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
      close();
      if (direct) accepted();
    }
  }
  return (
    <Modal
      title={task ? text.editTask : text.newTask}
      close={close}
      actions={
        <Button variant="contained" onClick={() => submit()}>
          {task ? text.save : text.plan}
        </Button>
      }
    >
      <TextField
        autoFocus
        label={text.title}
        value={t.title}
        error={invalid && !t.title.trim()}
        helperText={invalid && !t.title.trim() ? text.titleRequired : undefined}
        onChange={(e) => set({ ...t, title: e.target.value })}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.nativeEvent.isComposing) void submit();
        }}
      />
      <Notes value={t.notes} set={(notes) => set({ ...t, notes })} />
      <Button
        aria-expanded={more}
        onClick={() => setMore(!more)}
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
            label={text.places}
            emptyLabel={text.noPlacesSelected}
            options={data.places}
            value={t.places}
            change={(places) => set({ ...t, places })}
          />
          <Picker
            label={text.profiles}
            emptyLabel={text.anytime}
            options={data.profiles}
            value={t.profiles}
            change={(profiles) => set({ ...t, profiles })}
          />
          <Stack gap={0.5} alignItems="start">
            <TextField
              fullWidth
              label={text.availableFrom}
              type="date"
              slotProps={{ inputLabel: { shrink: true } }}
              value={t.from ?? ""}
              onChange={(e) => set({ ...t, from: e.target.value || null })}
            />
            <Button
              aria-disabled={!t.from}
              onClick={t.from ? () => set({ ...t, from: null }) : undefined}
              sx={clearDateButton}
            >
              {text.clearAvailableFrom}
            </Button>
          </Stack>
          <Stack gap={0.5} alignItems="start">
            <TextField
              fullWidth
              label={text.due}
              type="date"
              slotProps={{ inputLabel: { shrink: true } }}
              value={due}
              onChange={(e) => setDue(e.target.value, at)}
            />
            <Button
              aria-disabled={!due}
              onClick={due ? () => setDue("", "") : undefined}
              sx={clearDateButton}
            >
              {text.clearDue}
            </Button>
          </Stack>
          {due && (
            <>
              <TextField
                label={text.clockTime}
                type="time"
                helperText={text.endOfDayHint}
                slotProps={{ inputLabel: { shrink: true } }}
                value={at}
                onChange={(e) => setDue(due, e.target.value)}
              />
              <FormControlLabel
                label={text.importantHint}
                control={
                  <Switch
                    checked={t.important}
                    onChange={(_, important) => set({ ...t, important })}
                  />
                }
              />
              {end <= now ? (
                <Alert severity="warning">{text.noChanceBeforeDue}</Alert>
              ) : (
                end < deadline(t) && (
                  <Typography>
                    {text.lastChanceAt(dateLabel(end), timeLabel(end))}
                  </Typography>
                )
              )}
            </>
          )}
        </Stack>
      </Collapse>
      {!task && (
        <Button onClick={() => submit(true)} sx={{ bgcolor: "var(--tone)" }}>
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
  const futureOnly =
    g.status !== "Offen" ||
    g.unitOverride !== null ||
    units <= g.completedUnits;
  const unitField = (
    <UnitPicker
      label={currentPeriod ? text.periodUnits : text.defaultUnits}
      value={units}
      onChange={setUnitInput}
      minimum={minimum}
      maximum={unitLimit}
      hint={
        currentPeriod
          ? text.unitSummary(g.completedUnits, g.defaultUnits)
          : futureOnly
            ? text.unitsNextRepeat
            : text.unitsPerRepeat
      }
    />
  );
  const changing = !!goal && frequency !== g.frequency;
  const deferred = changing && goal.status !== "Offen";
  const standard = deferred ? nextTarget : g.standard;
  const period = text.periods[currentPeriod ? g.frequency : frequency];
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
    )
      close();
  }
  return (
    <Modal
      title={
        currentPeriod ? period.editTarget : goal ? text.editGoal : text.newGoal
      }
      close={close}
      actions={
        <Button variant="contained" color="secondary" onClick={submit}>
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
          <Notes
            value={g.periodNotes ?? g.notes}
            set={(periodNotes) => set({ ...g, periodNotes })}
          />
        </>
      ) : (
        <>
          <TextField
            autoFocus
            label={text.title}
            value={g.title}
            onChange={(e) => set({ ...g, title: e.target.value })}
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
              exclusive
              fullWidth
              color="secondary"
              orientation={compact ? "vertical" : "horizontal"}
              aria-label={text.repeat}
              value={frequency}
              onChange={(_, value) => {
                if (value) choose(value);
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
            label={period.defaultTarget}
            value={standard}
            onChange={(e) =>
              deferred
                ? setNextTarget(e.target.value)
                : set({ ...g, standard: e.target.value })
            }
          />
          {unitField}
          <Notes value={g.notes} set={(notes) => set({ ...g, notes })} />
        </>
      )}
    </Modal>
  );
}
