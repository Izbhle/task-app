import { useTour, tourMark } from "./Onboarding";
import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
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
import { useEnvironment } from "./EnvironmentProvider";
import { useLocale } from "../i18n/LanguageProvider";
import { isLanguage, languages, type Locale } from "../i18n/locale";
import {
  frequencies,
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
import { holdUpdate } from "./updateSafety";
import type { AppBadge } from "./useAppBadge";

type Props = {
  data: State;
  now: number;
  save: Save;
  reset: () => void;
  showWhatsNew?: () => void;
  practice?: boolean;
  badge?: AppBadge;
  replayTour?: () => void;
  replayFocusRef?: RefObject<HTMLButtonElement | null>;
};
const order = [1, 2, 3, 4, 5, 6, 0] as const;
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
function describe(p: Profile, { text }: Locale) {
  const span =
    p.days.length === 7
      ? text.periods.daily.label
      : order
          .filter((i) => p.days.includes(i))
          .map((i) => text.weekdayShort[i])
          .join(", ");
  return (
    span +
    " · " +
    (p.start === 0 && p.end === 1440
      ? text.allDay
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
  const { text } = useLocale();
  const tour = useTour();
  const { item, profile } = edit;
  const kind = profile ? "profiles" : "places";
  const [draft, set] = useState<Profile>(() => ({
    days: [...order],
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
  const guidedWindow = profile && !item && tour?.step === "windowEdit";
  const practiceDay = new Date(now).getDay();
  const practiceMinute = minutes(time(now));
  const dayFits = draft.days.includes(practiceDay);
  const startFits = draft.start <= practiceMinute;
  const endFits = draft.end > practiceMinute;
  const practiceFits = !invalid && !allDay && dayFits && startFits && endFits;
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
    if (guidedWindow && !deleting && !practiceFits) return false;
    const ok = await save(
      (s, n) => {
        change(s, n);
        const count = s.tasks.filter((t) => effective(t, s) <= n).length;
        if (count > (deleting ? removed : lost))
          throw new RuleError("newExpirations");
      },
      profile
        ? deleting
          ? "profileDeleted"
          : "profileSaved"
        : deleting
          ? "placeDeleted"
          : "placeSaved",
      deleting || !!lost,
    );
    if (ok) {
      if (!deleting && !item && (!profile || !allDay))
        tour?.act(profile ? "windowEdit" : "placeEdit", draft.id);
      close();
    }
    return ok;
  }
  return (
    <Modal
      title={
        profile
          ? item
            ? text.editProfile
            : text.addProfile
          : item
            ? text.editPlace
            : text.addPlace
      }
      close={close}
      actions={
        <Button
          {...tourMark(
            tour,
            profile ? "windowEdit" : "placeEdit",
            Boolean(draft.name.trim()) && (!profile || practiceFits),
          )}
          variant="contained"
          disabled={
            !draft.name.trim() ||
            invalid ||
            (!!lost && !confirmed) ||
            (guidedWindow && !practiceFits)
          }
          onClick={() => commit(update)}
        >
          {text.save}
        </Button>
      }
    >
      <TextField
        {...tourMark(
          tour,
          profile ? "windowEdit" : "placeEdit",
          !draft.name.trim(),
        )}
        autoFocus
        label={text.name}
        value={draft.name}
        onChange={(e) => set({ ...draft, name: e.target.value })}
      />
      {profile && (
        <>
          <Stack
            direction="row"
            flexWrap="wrap"
            role="group"
            aria-label={text.weekdays}
          >
            {order.map((i) => (
              <Button
                key={i}
                {...tourMark(
                  tour,
                  "windowEdit",
                  Boolean(
                    guidedWindow &&
                    draft.name.trim() &&
                    !allDay &&
                    !dayFits &&
                    i === practiceDay,
                  ),
                )}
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
                {text.weekdayShort[i]}
              </Button>
            ))}
          </Stack>
          <FormControlLabel
            {...tourMark(
              tour,
              "windowEdit",
              Boolean(draft.name.trim()) && allDay,
            )}
            label={text.allDay}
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
          {guidedWindow && draft.name.trim() && !allDay && !practiceFits && (
            <Typography role="status" variant="body2" color="text.secondary">
              {text.tourPracticeWindow}
            </Typography>
          )}
          {!allDay && (
            <Stack gap={2}>
              {(["start", "end"] as const).map((field) => (
                <TextField
                  key={field}
                  {...tourMark(
                    tour,
                    "windowEdit",
                    Boolean(
                      guidedWindow &&
                      draft.name.trim() &&
                      dayFits &&
                      (field === "start" ? !startFits : startFits && !endFits),
                    ),
                  )}
                  label={field === "start" ? text.start : text.end}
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
          {invalid && <Alert severity="warning">{text.invalidProfile}</Alert>}
          {!!lost && (
            <FormControlLabel
              label={text.confirmExpiry(lost)}
              control={
                <Switch checked={confirmed} onChange={(_, v) => confirm(v)} />
              }
            />
          )}
        </>
      )}
      {item && (
        <Remove name={item.name} remove={() => commit(remove, true)}>
          <Typography>{text.affectedTasks(affected.length)}</Typography>
          <TextField
            label={text.replacement}
            select
            value={replacement}
            slotProps={{
              inputLabel: { shrink: true },
              select: { displayEmpty: true },
            }}
            onChange={(e) => replace(e.target.value)}
          >
            <MenuItem value="">{text.removeLinks}</MenuItem>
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
              {profile ? text.withoutProfile : text.withoutPlace}
            </Typography>
          )}
          {!!removed && (
            <Alert severity="warning">{text.expiryWarning(removed)}</Alert>
          )}
        </Remove>
      )}
    </Modal>
  );
}

function Backup({ data, save, reset, practice }: Props) {
  const { environment } = useEnvironment();
  const { text, dateLabel } = useLocale();
  const [incoming, set] = useState<{ data: State; restore: Save }>();
  const [error, setError] = useState(false);
  const filePicker = useRef<(() => void) | undefined>(undefined);
  const fileInput = useRef<HTMLInputElement>(null);
  function releasePicker() {
    filePicker.current?.();
    filePicker.current = undefined;
  }
  useEffect(() => {
    const input = fileInput.current;
    const cancel = () => {
      filePicker.current?.();
      filePicker.current = undefined;
    };
    input?.addEventListener("cancel", cancel);
    return () => {
      input?.removeEventListener("cancel", cancel);
      cancel();
    };
  }, []);
  async function download() {
    if (practice) return;
    const release = holdUpdate();
    setError(false);
    let content = "",
      date = "";
    const ok = await save((s, n) => {
      s.lastExport = n;
      content = serialize(s, n, environment.backupFormat);
      date = day(n);
    });
    if (!ok) {
      release();
      return;
    }
    let url: string | undefined;
    try {
      const link = document.createElement("a");
      link.download =
        (environment.name === "test" ? "aufgaben-test-" : "aufgaben-") +
        date +
        ".json";
      url = URL.createObjectURL(
        new Blob([content], { type: "application/json" }),
      );
      link.href = url;
      link.click();
      setTimeout(() => {
        URL.revokeObjectURL(link.href);
        release();
      }, 60000);
    } catch (error) {
      if (url) URL.revokeObjectURL(url);
      release();
      throw error;
    }
  }
  return (
    <Group title={text.backup}>
      <Stack p={2} gap={1.5}>
        <Typography variant="body2">{text.backupHelp}</Typography>
        {practice && (
          <Typography variant="body2" color="text.secondary">
            {text.tourBackupHint}
          </Typography>
        )}
        <Typography color="text.secondary" variant="body2">
          {text.lastExport(
            data.lastExport
              ? dateLabel(data.lastExport, true) + " · " + time(data.lastExport)
              : text.noExport,
          )}
        </Typography>
        <Button
          disabled={practice}
          startIcon={<Download size={18} />}
          variant="outlined"
          onClick={download}
        >
          {text.exportData}
        </Button>
        <Button
          disabled={practice}
          component="label"
          startIcon={<Upload size={18} />}
        >
          {text.importData}
          <input
            hidden
            disabled={practice}
            type="file"
            ref={fileInput}
            accept=".json,application/json"
            onClick={() => {
              if (practice) return;
              releasePicker();
              filePicker.current = holdUpdate();
            }}
            onChange={async (e) => {
              if (practice) return;
              const file = e.target.files?.[0];
              e.target.value = "";
              const release = holdUpdate();
              releasePicker();
              if (!file) {
                release();
                return;
              }
              setError(false);
              try {
                set({
                  data: parseBackup(
                    await file.text(),
                    environment.backupFormat,
                  ),
                  restore: save,
                });
              } catch {
                setError(true);
              } finally {
                release();
              }
            }}
          />
        </Button>
        {error && <Alert severity="error">{text.invalidBackup}</Alert>}
        {incoming && (
          <Modal
            title={text.replaceAllQuestion}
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
                {text.replaceAll}
              </Button>
            }
          >
            <Typography>
              {text.backupCounts(
                incoming.data.tasks.length,
                incoming.data.goals.length,
                incoming.data.history.length,
                incoming.data.places.length,
                incoming.data.profiles.length,
              )}
            </Typography>
            <Typography>{text.replaceAllHelp}</Typography>
          </Modal>
        )}
      </Stack>
    </Group>
  );
}
export function Settings(props: Props) {
  const { environment } = useEnvironment();
  const tour = useTour();
  const { data, save } = props;
  const locale = useLocale();
  const { text, language, setLanguage } = locale;
  const [edit, setEdit] = useState<Edit>();
  const groups: { profile: boolean; items: (Profile | Place)[] }[] = [
    { profile: false, items: data.places },
    { profile: true, items: data.profiles },
  ];
  const options = ["backupHint", "permanentUndo", "badge"] as const;
  const badge =
    !props.practice && environment.name === "prod" ? props.badge : undefined;
  const badgeSupported = badge && badge.status !== "unsupported";
  return (
    <Stack gap={2.5}>
      <Paper
        elevation={0}
        className="group"
        sx={{ borderRadius: "18px", p: 2 }}
      >
        <TextField
          label={text.language}
          disabled={props.practice}
          select
          value={language}
          onChange={(event) => {
            if (!props.practice && isLanguage(event.target.value))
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
        {props.practice && (
          <Typography variant="body2" color="text.secondary">
            {text.tourLanguageHint}
          </Typography>
        )}
        <Typography color="text.secondary" variant="body2" mt={1.5}>
          {text.appVersion(environment.version || text.developmentBuild)}
        </Typography>
        {props.replayTour && (
          <Button
            ref={props.replayFocusRef}
            onClick={props.replayTour}
            sx={{ justifyContent: "start" }}
          >
            {text.tourReplay}
          </Button>
        )}
        {props.showWhatsNew && (
          <Button onClick={props.showWhatsNew} sx={{ justifyContent: "start" }}>
            {text.whatsNew}
          </Button>
        )}
        {environment.name === "test" && (
          <Alert severity="warning">TEST · {text.testDataOnly}</Alert>
        )}
      </Paper>
      {groups.map(({ profile, items }) => (
        <Group
          key={String(profile)}
          title={profile ? text.profiles : text.places}
        >
          {profile && (
            <Typography variant="body2" color="text.secondary" sx={{ p: 2 }}>
              {text.timeWindowsHelp}
            </Typography>
          )}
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
                    {describe(item, locale)}
                  </Typography>
                )}
              </span>
              <ChevronRight size={18} />
            </ButtonBase>
          ))}
          <Button
            {...tourMark(tour, profile ? "windowNew" : "placeNew")}
            sx={{ width: "100%", justifyContent: "start", p: 2 }}
            onClick={() => {
              tour?.act(profile ? "windowNew" : "placeNew");
              setEdit({ profile });
            }}
          >
            + {profile ? text.addProfile : text.addPlace}
          </Button>
        </Group>
      ))}
      <Group title={text.remindersAndControls}>
        <Stack p={2} gap={1}>
          {frequencies.map((f) => (
            <FormControlLabel
              key={f}
              label={text.periods[f].hint}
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
          {options.map((key) => (
            <FormControlLabel
              key={key}
              label={text[key]}
              control={
                <Switch
                  checked={data[key]}
                  disabled={
                    key === "badge" && (!badgeSupported || badge.pending)
                  }
                  onChange={(_, checked) =>
                    void save((s) => {
                      s[key] = checked;
                    })
                  }
                />
              }
            />
          ))}
          <Typography role="status" variant="body2" color="text.secondary">
            {!badgeSupported
              ? text.badgesUnsupported
              : badge.failed
                ? text.badgeFailed
                : !data.badge
                  ? text.badgeDisabled
                  : badge.status === "granted"
                    ? text.badgeGranted
                    : badge.status === "denied"
                      ? text.badgeDenied
                      : text.badgePermissionNeeded}
          </Typography>
          {badgeSupported && data.badge && badge.status === "default" && (
            <Button
              disabled={badge.pending}
              onClick={() => void badge.request()}
              sx={{ alignSelf: "start" }}
            >
              {text.badgePermissionAction}
            </Button>
          )}
        </Stack>
      </Group>
      <Backup {...props} />
      {edit && (
        <EditContext
          {...props}
          edit={edit}
          close={() => {
            tour?.reset(["placeEdit"], "placeNew");
            tour?.reset(["windowEdit"], "windowNew");
            setEdit(undefined);
          }}
        />
      )}
    </Stack>
  );
}
