import { useState, type ReactNode } from "react";
import {
  Alert,
  Button,
  ButtonBase,
  FormControlLabel,
  MenuItem,
  Paper,
  Stack,
  Switch,
  TextField,
  Typography,
} from "@mui/material";
import { ChevronRight, Download, Upload } from "lucide-react";
import { type State, type Profile, type Place } from "../domain/model";
import { periodText } from "./periods";
import {
  frequencies,
  dateLabel,
  day,
  minuteLabel,
  minutes,
  time,
} from "../domain/calendar";
import { replaceLinks, RuleError } from "../domain/changes";
import { effective } from "../domain/schedule";
import { parseBackup, serialize, type Change } from "../data/store";
import { Modal, Remove } from "./controls";
import { useFormSave, type Save } from "./useWorkspace";

type Props = { data: State; now: number; save: Save; reset: () => void };
const days = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
const order = [1, 2, 3, 4, 5, 6, 0];
function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Stack gap={1}>
      <Typography
        component="h2"
        variant="body2"
        color="text.secondary"
        fontWeight={650}
      >
        {title}
      </Typography>
      <Paper elevation={0} className="group" sx={{ borderRadius: "18px" }}>
        {children}
      </Paper>
    </Stack>
  );
}
function describe(p: Profile) {
  const span =
    p.days.length === 7
      ? "Täglich"
      : order
          .filter((i) => p.days.includes(i))
          .map((i) => days[i])
          .join(", ");
  return (
    span +
    " · " +
    (p.start === 0 && p.end === 1440
      ? "Ganztägig"
      : minuteLabel(p.start) + "–" + minuteLabel(p.end))
  );
}
type Edit = { item?: Place | Profile; profile: boolean };
function EditContext({
  data,
  now,
  save: currentSave,
  edit,
  close,
}: Props & { edit: Edit; close: () => void }) {
  const save = useFormSave(currentSave);
  const { item, profile } = edit;
  const kind = profile ? "profiles" : "places";
  const title = profile ? "Zeitprofil" : "Ort";
  const [draft, set] = useState<Profile>(() => ({
    days: order,
    start: 0,
    end: 1440,
    id: crypto.randomUUID(),
    name: "",
    ...item,
  }));
  const [replacement, replace] = useState("");
  const affected = data.tasks.filter((t) => item && t[kind].includes(item.id));
  const allDay = draft.start === 0 && draft.end === 1440;
  const [confirmed, confirm] = useState(false);
  const invalid =
    profile &&
    (!draft.days.length ||
      draft.start >= draft.end ||
      !Number.isFinite(draft.start + draft.end));
  const update: Change = (s) => {
    const name = draft.name.trim();
    if (profile)
      s.profiles = [
        ...s.profiles.filter((p) => p.id !== draft.id),
        { ...draft, name },
      ];
    else
      s.places = [
        ...s.places.filter((p) => p.id !== draft.id),
        { id: draft.id, name },
      ];
  };
  const remove: Change = (s) => replaceLinks(s, kind, draft.id, replacement);
  function expiring(change: Change) {
    if (!profile || !affected.length) return 0;
    const copy = structuredClone(data);
    change(copy, now);
    return copy.tasks.filter((t) => effective(t, copy) <= now).length;
  }
  const lost = invalid ? 0 : expiring(update);
  const removed = expiring(remove);
  async function commit(change: Change, deleting = false) {
    const ok = await save(
      (s, n) => {
        change(s, n);
        const count = s.tasks.filter((t) => effective(t, s) <= n).length;
        if (count > (deleting ? removed : lost))
          throw new RuleError("Neue Abläufe erkannt. Bitte erneut prüfen.");
      },
      title + (deleting ? " gelöscht" : " gespeichert"),
      deleting || !!lost,
    );
    if (ok) close();
    return ok;
  }
  return (
    <Modal
      title={title + (item ? " bearbeiten" : " hinzufügen")}
      close={close}
      actions={
        <Button
          variant="contained"
          disabled={!draft.name.trim() || invalid || (!!lost && !confirmed)}
          onClick={() => commit(update)}
        >
          Speichern
        </Button>
      }
    >
      <TextField
        autoFocus
        label="Name"
        value={draft.name}
        onChange={(e) => set({ ...draft, name: e.target.value })}
      />
      {profile && (
        <>
          <Stack
            direction="row"
            flexWrap="wrap"
            role="group"
            aria-label="Wochentage"
          >
            {order.map((i) => (
              <Button
                key={i}
                sx={{ minWidth: 44 }}
                aria-pressed={draft.days.includes(i)}
                variant={draft.days.includes(i) ? "contained" : "text"}
                onClick={() => {
                  confirm(false);
                  set({
                    ...draft,
                    days: draft.days.includes(i)
                      ? draft.days.filter((d) => d !== i)
                      : [...draft.days, i],
                  });
                }}
              >
                {days[i]}
              </Button>
            ))}
          </Stack>
          <FormControlLabel
            label="Ganztägig"
            control={
              <Switch
                checked={allDay}
                onChange={(_, checked) => {
                  confirm(false);
                  set({
                    ...draft,
                    start: checked ? 0 : 480,
                    end: checked ? 1440 : 1020,
                  });
                }}
              />
            }
          />
          {!allDay && (
            <Stack gap={2}>
              {(["start", "end"] as const).map((field) => (
                <TextField
                  key={field}
                  label={field === "start" ? "Beginn" : "Ende"}
                  type="time"
                  value={
                    draft[field] === 1440 ? "00:00" : minuteLabel(draft[field])
                  }
                  slotProps={{ inputLabel: { shrink: true } }}
                  onChange={(e) => {
                    confirm(false);
                    set({
                      ...draft,
                      [field]:
                        field === "end" && e.target.value === "00:00"
                          ? 1440
                          : minutes(e.target.value),
                    });
                  }}
                />
              ))}
            </Stack>
          )}
          {invalid && (
            <Alert severity="warning">
              Wähle mindestens einen Tag und ein gültiges Zeitfenster. Für
              Zeiträume über Mitternacht zwei Profile verwenden.
            </Alert>
          )}
          {!!lost && (
            <FormControlLabel
              label={lost + " Aufgaben laufen sofort ab. Änderung bestätigen."}
              control={
                <Switch checked={confirmed} onChange={(_, v) => confirm(v)} />
              }
            />
          )}
        </>
      )}
      {item && (
        <Remove name={item.name} remove={() => commit(remove, true)}>
          <Typography>Betroffene Aufgaben: {affected.length}</Typography>
          <TextField
            label="Ersatz"
            select
            value={replacement}
            slotProps={{
              inputLabel: { shrink: true },
              select: { displayEmpty: true },
            }}
            onChange={(e) => replace(e.target.value)}
          >
            <MenuItem value="">Verknüpfungen entfernen</MenuItem>
            {data[kind]
              .filter((p) => p.id !== item.id)
              .map((p) => (
                <MenuItem key={p.id} value={p.id}>
                  {p.name}
                </MenuItem>
              ))}
          </TextField>
          {!replacement && affected.some((t) => t[kind].length === 1) && (
            <Typography>
              Ohne weitere Einschränkung gilt die Aufgabe{" "}
              {profile ? "jederzeit" : "überall"}.
            </Typography>
          )}
          {!!removed && (
            <Alert severity="warning">
              {removed} Aufgaben laufen sofort ab.
            </Alert>
          )}
        </Remove>
      )}
    </Modal>
  );
}

function Backup({ data, save, reset }: Props) {
  const [incoming, set] = useState<{ data: State; restore: Save }>();
  const [error, setError] = useState("");
  async function download() {
    setError("");
    let content = "",
      date = "";
    const ok = await save((s, n) => {
      s.lastExport = n;
      content = serialize(s, n);
      date = day(n);
    });
    if (!ok) return;
    const link = document.createElement("a");
    link.download = "aufgaben-" + date + ".json";
    link.href = URL.createObjectURL(
      new Blob([content], { type: "application/json" }),
    );
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  }
  return (
    <Group title="Datensicherung">
      <Stack p={2} gap={1.5}>
        <Typography variant="body2">
          Deine Daten bleiben auf diesem Gerät. Die JSON-Datei ist
          unverschlüsselt und lesbar. Bitte prüfe selbst, ob sie gespeichert
          wurde.
        </Typography>
        <Typography color="text.secondary" variant="body2">
          Letzter Export:{" "}
          {data.lastExport
            ? dateLabel(data.lastExport, true) + " · " + time(data.lastExport)
            : "Noch keiner"}
        </Typography>
        <Button
          startIcon={<Download size={18} />}
          variant="outlined"
          onClick={download}
        >
          Daten exportieren
        </Button>
        <Button component="label" startIcon={<Upload size={18} />}>
          Daten importieren
          <input
            hidden
            type="file"
            accept=".json,application/json"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              setError("");
              try {
                set({ data: parseBackup(await file.text()), restore: save });
              } catch {
                setError(
                  "Sicherung ungültig oder Version nicht unterstützt. Deine Daten bleiben erhalten.",
                );
              }
            }}
          />
        </Button>
        {error && <Alert severity="error">{error}</Alert>}
        {incoming && (
          <Modal
            title="Alle Daten ersetzen?"
            close={() => set(undefined)}
            actions={
              <Button
                variant="contained"
                onClick={async () => {
                  if (
                    await incoming.restore((s) => {
                      Object.assign(s, incoming.data);
                    })
                  ) {
                    set(undefined);
                    reset();
                  }
                }}
              >
                Alles ersetzen
              </Button>
            }
          >
            <Typography>
              {incoming.data.tasks.length} Aufgaben ·{" "}
              {incoming.data.goals.length} Vorsätze ·{" "}
              {incoming.data.history.length} Archiveinträge ·{" "}
              {incoming.data.places.length} Orte ·{" "}
              {incoming.data.profiles.length} Zeitprofile
            </Typography>
            <Typography>
              Alle bisherigen Daten und Einstellungen werden überschrieben. Dies
              kann nicht rückgängig gemacht werden.
            </Typography>
          </Modal>
        )}
      </Stack>
    </Group>
  );
}
export function Settings(props: Props) {
  const { data, save } = props;
  const [edit, setEdit] = useState<Edit>();
  const groups: { profile: boolean; items: (Profile | Place)[] }[] = [
    { profile: false, items: data.places },
    { profile: true, items: data.profiles },
  ];
  const options = [
    ["backupHint", "Nach 30 Tagen an Sicherung erinnern"],
    ["permanentUndo", "Rückgängig ohne Zeitlimit"],
    ["badge", "Kritische Aufgaben am App-Symbol anzeigen"],
  ] as const;
  return (
    <Stack gap={2.5}>
      {groups.map(({ profile, items }) => (
        <Group key={String(profile)} title={profile ? "Zeitprofile" : "Orte"}>
          {items.map((item) => (
            <ButtonBase
              key={item.id}
              className="row"
              onClick={() => setEdit({ item, profile })}
            >
              <span>
                {item.name}
                {"days" in item && (
                  <Typography
                    component="span"
                    display="block"
                    color="text.secondary"
                    variant="body2"
                  >
                    {describe(item)}
                  </Typography>
                )}
              </span>
              <ChevronRight size={18} />
            </ButtonBase>
          ))}
          <Button
            sx={{ width: "100%", justifyContent: "start", p: 2 }}
            onClick={() => setEdit({ profile })}
          >
            + {profile ? "Zeitprofil" : "Ort"} hinzufügen
          </Button>
        </Group>
      ))}
      <Group title="Hinweise und Bedienung">
        <Stack p={2} gap={1}>
          {frequencies.map((f) => (
            <FormControlLabel
              key={f}
              label={periodText[f].hint}
              control={
                <Switch
                  checked={data.reminders[f].enabled}
                  onChange={(_, checked) =>
                    void save((s) => {
                      s.reminders[f].enabled = checked;
                    })
                  }
                />
              }
            />
          ))}
          {options.map(([key, label]) => (
            <FormControlLabel
              key={key}
              label={label}
              control={
                <Switch
                  checked={data[key]}
                  disabled={key === "badge" && !navigator.setAppBadge}
                  onChange={(_, checked) =>
                    void save((s) => {
                      s[key] = checked;
                    })
                  }
                />
              }
            />
          ))}
          {!navigator.setAppBadge && (
            <Typography variant="body2" color="text.secondary">
              App-Symbole werden hier nicht unterstützt.
            </Typography>
          )}
        </Stack>
      </Group>
      <Backup {...props} />
      {edit && (
        <EditContext {...props} edit={edit} close={() => setEdit(undefined)} />
      )}
    </Stack>
  );
}
