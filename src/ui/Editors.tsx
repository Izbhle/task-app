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
} from "@mui/material";
import { ChevronDown, ChevronUp } from "lucide-react";
import { Modal, Picker } from "./controls";
import { day, local, minutes, time, dateLabel } from "../domain/calendar";
import {
  newGoal,
  newTicket,
  priorities,
  type Goal,
  type State,
  type Ticket,
} from "../domain/model";
import { requireItem, RuleError, saveTicket } from "../domain/changes";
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
  weekly,
}: Props & { goal?: Goal; weekly: boolean }) {
  const [g, set] = useState(() => goal ?? newGoal(crypto.randomUUID(), now));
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
            ...newGoal(g.id, n),
            title: g.title.trim(),
            standard: g.standard,
            notes: g.notes,
            rank: Math.max(-1, ...s.goals.map((i) => i.rank)) + 1,
          });
        else {
          const old = requireItem(s.goals, g.id);
          if (weekly) {
            if (old.week !== g.week || old.status !== "Offen")
              throw new RuleError(
                "Woche bereits beendet. Bitte erneut öffnen.",
              );
            old.override = g.override;
            old.weekNotes = g.weekNotes;
          } else
            Object.assign(old, {
              title: g.title.trim(),
              standard: g.standard,
              notes: g.notes,
            });
        }
      }, "Vorsatz gespeichert")
    )
      close();
  }
  return (
    <Modal
      title={
        weekly
          ? "Wochenziel ändern"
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
      {weekly ? (
        <>
          <Typography>{g.title}</Typography>
          <TextField
            autoFocus
            label="Wochenziel"
            value={g.override ?? g.standard}
            onChange={(e) => set({ ...g, override: e.target.value })}
          />
          <Button onClick={() => set({ ...g, override: null })}>
            Standard übernehmen
          </Button>
          <Notes
            value={g.weekNotes ?? g.notes}
            set={(weekNotes) => set({ ...g, weekNotes })}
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
          <TextField
            label="Wochenziel als Standard"
            value={g.standard}
            onChange={(e) => set({ ...g, standard: e.target.value })}
          />
          <Notes value={g.notes} set={(notes) => set({ ...g, notes })} />
        </>
      )}
    </Modal>
  );
}
