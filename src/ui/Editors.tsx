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
import { periodText } from "./periods";
import {
  frequencies,
  nextReset,
  day,
  local,
  minutes,
  time,
  dateLabel,
} from "../domain/calendar";
import {
  newGoal,
  unitTarget,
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
  return (
    <TextField
      label="Anmerkungen"
      value={value}
      onChange={(e) => set(e.target.value)}
      multiline
      minRows={2}
    />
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
        direct
          ? "Aufgabe übernommen"
          : task
            ? "Gespeichert"
            : "Aufgabe eingeplant",
      )
    ) {
      close();
      if (direct) accepted();
    }
  }
  return (
    <Modal
      title={task ? "Aufgabe bearbeiten" : "Neue Aufgabe"}
      close={close}
      actions={
        <Button variant="contained" onClick={() => submit()}>
          {task ? "Speichern" : "Einplanen"}
        </Button>
      }
    >
      <TextField
        autoFocus
        label="Titel"
        value={t.title}
        error={invalid && !t.title.trim()}
        helperText={
          invalid && !t.title.trim() ? "Bitte einen Titel eingeben." : undefined
        }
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
        Weitere Optionen
      </Button>
      <Collapse in={more} unmountOnExit>
        <Stack gap={2} pt={1}>
          <TextField
            select
            label="Priorität"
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
                {p}
              </MenuItem>
            ))}
          </TextField>
          <Picker
            label="Orte"
            options={data.places}
            value={t.places}
            change={(places) => set({ ...t, places })}
          />
          <Picker
            label="Zeitprofile"
            options={data.profiles}
            value={t.profiles}
            change={(profiles) => set({ ...t, profiles })}
          />
          <TextField
            label="Verfügbar ab"
            type="date"
            slotProps={{ inputLabel: { shrink: true } }}
            value={t.from ?? ""}
            onChange={(e) => set({ ...t, from: e.target.value || null })}
          />
          <TextField
            label="Frist"
            type="date"
            slotProps={{ inputLabel: { shrink: true } }}
            value={due}
            onChange={(e) => setDue(e.target.value, at)}
          />
          {due && (
            <>
              <TextField
                label="Uhrzeit"
                type="time"
                helperText="Ohne Uhrzeit gilt das Tagesende."
                slotProps={{ inputLabel: { shrink: true } }}
                value={at}
                onChange={(e) => setDue(due, e.target.value)}
              />
              <FormControlLabel
                label="Wichtig · Vorrang ab 48 Stunden vorher"
                control={
                  <Switch
                    checked={t.important}
                    onChange={(_, important) => set({ ...t, important })}
                  />
                }
              />
              {end <= now ? (
                <Alert severity="warning">
                  Keine Gelegenheit vor der Frist. Bitte Datum oder Zeitprofil
                  ändern.
                </Alert>
              ) : (
                end < deadline(t) && (
                  <Typography>
                    Letzte Gelegenheit: {dateLabel(end)} · {time(end)} Uhr
                  </Typography>
                )
              )}
            </>
          )}
        </Stack>
      </Collapse>
      {!task && (
        <Button onClick={() => submit(true)} sx={{ bgcolor: "var(--tone)" }}>
          Direkt übernehmen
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
  const [g, set] = useState(() => goal ?? newGoal(crypto.randomUUID(), now));
  const compact = useMediaQuery("(max-width: 20.99em)");
  const [frequency, choose] = useState(
    g.nextSchedule?.frequency ?? g.frequency,
  );
  const [nextTarget, setNextTarget] = useState(
    g.nextSchedule?.standard ?? g.standard,
  );
  const [unitInput, setUnitInput] = useState<string | null>(null);
  const unitValue =
    unitInput ?? String(currentPeriod ? unitTarget(g) : g.defaultUnits);
  const units = Number(unitValue);
  const minimum = currentPeriod ? g.completedUnits + 1 : 1;
  const validUnits =
    /^[0-9]+$/.test(unitValue) &&
    Number.isSafeInteger(units) &&
    units >= minimum;
  const futureOnly =
    g.status !== "Offen" ||
    g.unitOverride !== null ||
    units <= g.completedUnits;
  const unitField = (
    <TextField
      label={
        currentPeriod
          ? "Einheiten für diesen Zeitraum"
          : "Einheiten als Standard"
      }
      value={unitValue}
      slotProps={{ htmlInput: { inputMode: "numeric" } }}
      onChange={(e) => setUnitInput(e.target.value)}
      error={!validUnits}
      helperText={
        !validUnits
          ? "Ganze Zahl ab " + minimum + " eingeben."
          : currentPeriod
            ? g.completedUnits + " abgeschlossen · Standard: " + g.defaultUnits
            : futureOnly
              ? "Gilt ab der nächsten Wiederholung."
              : "Pro Wiederholung"
      }
    />
  );
  const changing = !!goal && frequency !== g.frequency;
  const deferred = changing && goal.status !== "Offen";
  const standard = deferred ? nextTarget : g.standard;
  const targetLabel =
    periodText[currentPeriod ? g.frequency : frequency].target;
  const save = useFormSave(currentSave);
  const [invalid, setInvalid] = useState(false);
  async function submit() {
    if (!validUnits) return;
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
              throw new RuleError(
                "Zeitraum bereits beendet. Bitte erneut öffnen.",
              );
            old.override = g.override;
            if (unitInput !== null)
              old.unitOverride = units === old.defaultUnits ? null : units;
            old.periodNotes = g.periodNotes;
          } else {
            if (old.periodStart !== g.periodStart)
              throw new RuleError(
                "Der Zeitraum hat gewechselt. Bitte erneut öffnen.",
              );
            updateSchedule(old, frequency, standard, n);
            setUnitDefault(old, units);
            old.title = g.title.trim();
            old.notes = g.notes;
          }
        }
      }, "Vorsatz gespeichert")
    )
      close();
  }
  return (
    <Modal
      title={
        currentPeriod
          ? targetLabel + " ändern"
          : goal
            ? "Vorsatz bearbeiten"
            : "Neuer Vorsatz"
      }
      close={close}
      actions={
        <Button variant="contained" color="secondary" onClick={submit}>
          Speichern
        </Button>
      }
    >
      {currentPeriod ? (
        <>
          <Typography>{g.title}</Typography>
          <TextField
            autoFocus
            label={targetLabel}
            value={g.override ?? g.standard}
            onChange={(e) => set({ ...g, override: e.target.value })}
          />
          {unitField}
          <Button
            onClick={() => {
              set({ ...g, override: null });
              if (g.defaultUnits >= minimum)
                setUnitInput(String(g.defaultUnits));
            }}
          >
            Standard übernehmen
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
            label="Titel"
            value={g.title}
            onChange={(e) => set({ ...g, title: e.target.value })}
            error={invalid && !g.title.trim()}
            helperText={
              invalid && !g.title.trim()
                ? "Bitte einen Titel eingeben."
                : undefined
            }
          />
          <Stack gap={0.75}>
            <Typography variant="body2" fontWeight={650} color="text.secondary">
              Wiederholung
            </Typography>
            <ToggleButtonGroup
              exclusive
              fullWidth
              color="secondary"
              orientation={compact ? "vertical" : "horizontal"}
              aria-label="Wiederholung"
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
                  {periodText[f].label}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
            <Typography variant="body2" color="text.secondary" role="status">
              {deferred
                ? periodText[frequency].label +
                  " ab " +
                  dateLabel(nextReset(goal.frequency, goal.periodStart), true) +
                  ". Der aktuelle Zeitraum bleibt abgeschlossen."
                : (changing ? "Gilt ab sofort. " : "") +
                  "Nächste Wiederholung am " +
                  dateLabel(
                    nextReset(
                      frequency,
                      !goal || (changing && day(now) > goal.periodStart)
                        ? day(now)
                        : goal.periodStart,
                    ),
                    true,
                  )}
            </Typography>
          </Stack>
          <TextField
            label={targetLabel + " als Standard"}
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
