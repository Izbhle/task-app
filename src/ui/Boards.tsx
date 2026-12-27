import { useState, type ReactNode } from "react";
import { Box, Button, Stack, Typography } from "@mui/material";
import {
  CircleCheck,
  Repeat2,
  Square,
  TriangleAlert,
  List,
  Zap,
} from "lucide-react";
import { day, local, isoWeek, dateLabel, time } from "../domain/calendar";
import {
  type Ticket,
  type State,
  type Goal,
  type Entry,
} from "../domain/model";
import {
  critical,
  deadline,
  effective,
  names,
  ordered,
} from "../domain/schedule";
import {
  closeWeek,
  endTask,
  reorder,
  requireItem,
  RuleError,
} from "../domain/changes";
import { Modal, Remove, Tile } from "./controls";
import { Notes } from "./Editors";
import type { Save } from "./useWorkspace";
import { SortList } from "./SortList";

export const boards = [
  "Aktuell",
  "Vorgeplant",
  "Abgeschlossen",
  "Vorsätze",
] as const;
export type Board = (typeof boards)[number];
export const icons = [Zap, List, CircleCheck, Repeat2];
const emptyText = [
  [
    "Alles frei",
    "Ziehe eine Aufgabe oder plane unter „Vorgeplant“ etwas Neues ein.",
  ],
  ["Noch nichts vorgeplant", "Plane deine erste Aufgabe. Ein Titel genügt."],
  [
    "Noch keine Einträge",
    "Hier findest du beendete Aufgaben und vergangene Wochenziele.",
  ],
  [
    "Noch keine Vorsätze",
    "Lege ein Wochenziel fest, das jeden Montag neu beginnt.",
  ],
];
function Empty({ board }: { board: Board }) {
  const index = boards.indexOf(board);
  const Icon = icons[index],
    [heading, body] = emptyText[index];
  return (
    <div className="empty">
      <Box
        className="illustration"
        aria-hidden
        sx={{
          "--paper": (t) => t.palette.background.default,
          color: "primary.main",
        }}
      >
        <span className="slip" />
        <span className="slip front">
          <Icon strokeWidth={1.7} size={39} />
        </span>
      </Box>
      <Typography variant="h2" fontSize="1.25rem" fontWeight={700}>
        {heading}
      </Typography>
      <Typography sx={{ maxWidth: 300 }} color="text.secondary">
        {body}
      </Typography>
    </div>
  );
}
type Props = {
  data: State;
  save: Save;
  now: number;
  board: Board;
  editTask: (t: Ticket) => void;
  editGoal: (g: Goal) => void;
  notify: (s: string) => void;
};
function dueText(t: Ticket) {
  return typeof t.due === "string"
    ? dateLabel(local(t.due), true) + " · Tagesende"
    : t.due === null
      ? ""
      : dateLabel(t.due, true) + " · " + time(t.due) + " Uhr";
}
function Detail({ label, value }: { label: string; value: string }) {
  return (
    <Stack
      direction="row"
      flexWrap="wrap"
      justifyContent="space-between"
      gap={0.5}
    >
      <Typography color="text.secondary" variant="body2">
        {label}
      </Typography>
      <Typography variant="body2" fontWeight={650}>
        {value}
      </Typography>
    </Stack>
  );
}
function TaskCard({
  t,
  props,
  actions,
}: {
  t: Ticket;
  props: Props;
  actions?: ReactNode;
}) {
  const { data, now, save, editTask } = props;
  const [draft, setDraft] = useState<{ notes: string; submit: Save }>();
  const active = t.accepted !== null;
  const urgent = critical(t, data, now),
    end = effective(t, data);
  const places = names(data.places, t.places).join(", ") || "Überall";
  const windows = names(data.profiles, t.profiles).join(", ") || "Jederzeit";
  const last = end < deadline(t);
  const prefix = urgent
    ? day(end - 1) === day(now)
      ? "Letzter Tag"
      : "Vorrang"
    : active
      ? "Aktiv"
      : t.priority;
  const subtitle =
    prefix +
    " · " +
    (last
      ? "bis " + dateLabel(end) + " " + time(end) + " Uhr"
      : dueText(t) || places);
  function finish(status: "Abgeschlossen" | "Abgebrochen") {
    return save(
      (s, n) => endTask(s, requireItem(s.tasks, t.id), status, n),
      status,
      true,
    );
  }
  return (
    <Tile
      id={t.id}
      title={t.title}
      icon={urgent ? <TriangleAlert size={21} /> : <Square size={20} />}
      subtitle={subtitle}
      urgent={urgent}
    >
      {t.notes && <Typography className="notes">{t.notes}</Typography>}
      <Detail label="Priorität" value={t.priority} />
      <Detail label="Orte" value={places} />
      <Detail label="Zeitprofile" value={windows} />
      {t.from && (
        <Detail label="Verfügbar ab" value={dateLabel(local(t.from), true)} />
      )}
      {t.due !== null && (
        <Detail
          label={t.important ? "Frist · Wichtig" : "Frist"}
          value={dueText(t)}
        />
      )}
      {last && (
        <Detail
          label="Letzte Gelegenheit"
          value={dateLabel(end, true) + " · " + time(end) + " Uhr"}
        />
      )}
      {active ? (
        <>
          <Button variant="contained" onClick={() => finish("Abgeschlossen")}>
            Abschließen
          </Button>
          <Button onClick={() => setDraft({ notes: t.notes, submit: save })}>
            Anmerkungen ändern
          </Button>
          <Button color="inherit" onClick={() => finish("Abgebrochen")}>
            Abbrechen
          </Button>
          {draft && (
            <Modal
              title="Anmerkungen ändern"
              close={() => setDraft(undefined)}
              actions={
                <Button
                  variant="contained"
                  onClick={async () => {
                    if (
                      await draft.submit((s) => {
                        requireItem(s.tasks, t.id).notes = draft.notes;
                      }, "Gespeichert")
                    )
                      setDraft(undefined);
                  }}
                >
                  Speichern
                </Button>
              }
            >
              <Notes
                value={draft.notes}
                set={(notes) => setDraft({ ...draft, notes })}
              />
            </Modal>
          )}
        </>
      ) : (
        <>
          <Button
            sx={{ bgcolor: "var(--tone)" }}
            onClick={() =>
              save((s, n) => {
                requireItem(s.tasks, t.id).accepted = n;
              }, "Aufgabe übernommen")
            }
          >
            Aufgabe übernehmen
          </Button>
          <Button onClick={() => editTask(t)}>Bearbeiten</Button>
          {actions}
          <Remove
            name={t.title}
            remove={() =>
              save(
                (s) => {
                  requireItem(s.tasks, t.id);
                  s.tasks = s.tasks.filter((i) => i.id !== t.id);
                },
                "Aufgabe gelöscht",
                true,
              )
            }
          />
        </>
      )}
    </Tile>
  );
}
function GoalCard({
  g,
  props,
  actions,
}: {
  g: Goal;
  props: Props;
  actions?: ReactNode;
}) {
  const { save, board, editGoal } = props;
  const weekly = board === "Aktuell";
  const target = weekly ? (g.override ?? g.standard) : g.standard;
  const notes = weekly ? (g.weekNotes ?? g.notes) : g.notes;
  function finish(status: "Erledigt" | "Ausgesetzt") {
    return save(
      (s, n) => {
        const current = requireItem(s.goals, g.id);
        if (current.week !== g.week)
          throw new RuleError("Die Woche hat gewechselt. Bitte erneut prüfen.");
        closeWeek(s, current, status, n);
      },
      status,
      true,
    );
  }
  return (
    <Tile
      purple
      id={g.id}
      icon={<Repeat2 size={21} />}
      title={g.title}
      subtitle={
        weekly
          ? "Vorsatz · " + (target || "Diese Woche offen")
          : "Diese Woche " + g.status.toLowerCase()
      }
    >
      {target && (
        <Typography className="notes">
          {weekly ? "Wochenziel" : "Standard"} · {target}
        </Typography>
      )}
      {notes && <Typography className="notes">{notes}</Typography>}
      <Button variant="outlined" color="secondary" onClick={() => editGoal(g)}>
        {weekly ? "Wochenziel ändern" : "Bearbeiten"}
      </Button>
      {weekly ? (
        <>
          <Button
            color="secondary"
            variant="contained"
            onClick={() => finish("Erledigt")}
          >
            Für diese Woche erledigt
          </Button>
          <Button color="secondary" onClick={() => finish("Ausgesetzt")}>
            Für diese Woche aussetzen
          </Button>
        </>
      ) : (
        <>
          {actions}
          <Remove
            name={g.title}
            remove={() =>
              save(
                (s) => {
                  s.goals = s.goals.filter((i) => i.id !== g.id);
                },
                "Vorsatz gelöscht",
                true,
              )
            }
          >
            Abgeschlossene Wochen bleiben erhalten.
          </Remove>
        </>
      )}
    </Tile>
  );
}
function ArchiveCard({ h, save }: { h: Entry; save: Save }) {
  const weekly = h.kind === "week",
    title = weekly ? h.title : h.task.title,
    notes = weekly ? h.notes : h.task.notes;
  return (
    <Tile
      id={h.id}
      title={title}
      purple={weekly}
      icon={
        weekly ? (
          <Repeat2 />
        ) : h.status === "Abgeschlossen" ? (
          <CircleCheck size={21} />
        ) : (
          <Square size={20} />
        )
      }
      subtitle={
        h.status + " · " + (weekly ? isoWeek(h.week) : time(h.ended) + " Uhr")
      }
    >
      <Detail
        label={h.status}
        value={dateLabel(h.ended, true) + " · " + time(h.ended) + " Uhr"}
      />
      {weekly ? (
        <>
          <Detail
            label="Woche"
            value={
              dateLabel(local(h.week)) +
              " – " +
              dateLabel(local(h.week, 6), true)
            }
          />
          <Typography>{h.target}</Typography>
        </>
      ) : (
        <>
          <Detail label="Priorität" value={h.task.priority} />
          <Detail label="Orte" value={h.locations.join(", ") || "Überall"} />
          <Detail
            label="Zeitprofile"
            value={h.windows.join(", ") || "Jederzeit"}
          />
          {h.task.due !== null && (
            <Detail label="Frist" value={dueText(h.task)} />
          )}
        </>
      )}
      {notes && <Typography className="notes">{notes}</Typography>}
      <Remove
        name={title}
        remove={() =>
          save(
            (s) => {
              s.history = s.history.filter((i) => i.id !== h.id);
            },
            "Eintrag gelöscht",
            true,
          )
        }
      />
    </Tile>
  );
}
export function Boards(props: Props) {
  const { board, now, data, save, notify } = props;
  const active = board === "Aktuell",
    planned = board === "Vorgeplant",
    templates = board === "Vorsätze";
  const tasks = active || planned ? ordered(data, active, now) : [];
  const goals = data.goals
    .filter((g) => templates || (active && g.status === "Offen"))
    .sort((a, b) => a.rank - b.rank);
  const history =
    board === "Abgeschlossen"
      ? [...data.history].sort((a, b) => b.ended - a.ended)
      : [];
  async function move(from: string, to: string) {
    let message = "";
    if (
      await save((s, n) => {
        message = reorder(s, templates, from, to, n);
      })
    )
      notify(message);
  }
  if (!tasks.length && !goals.length && !history.length)
    return <Empty board={board} />;
  return (
    <Stack gap={1.35}>
      {templates ? (
        <>
          <Typography variant="body2" color="text.secondary" fontWeight={650}>
            Reihenfolge und Standardziele
          </Typography>
          <SortList
            items={goals}
            move={move}
            render={(g, actions) => (
              <GoalCard g={g} props={props} actions={actions} />
            )}
          />
          <Typography color="text.secondary" variant="body2" mt={2}>
            Das Standardziel gilt ab Wochenbeginn. In „Aktuell“ kannst du es für
            diese Woche ändern oder den Vorsatz aussetzen.
          </Typography>
        </>
      ) : (
        goals.map((g) => <GoalCard key={g.id} g={g} props={props} />)
      )}
      {tasks
        .filter((t) => active || critical(t, data, now))
        .map((t) => (
          <TaskCard key={t.id} t={t} props={props} />
        ))}
      {planned && (
        <SortList
          items={tasks.filter((t) => !critical(t, data, now))}
          move={move}
          render={(t, actions) => (
            <TaskCard t={t} props={props} actions={actions} />
          )}
        />
      )}
      {history.map((h, i) => {
        const d = day(h.ended);
        return (
          <Stack key={h.id} gap={1}>
            {(!i || day(history[i - 1].ended) !== d) && (
              <Typography
                variant="body2"
                fontWeight={650}
                color="text.secondary"
              >
                {d === day(now)
                  ? "Heute"
                  : d === day(local(day(now), -1))
                    ? "Gestern"
                    : dateLabel(h.ended, true)}
              </Typography>
            )}
            <ArchiveCard h={h} save={save} />
          </Stack>
        );
      })}
    </Stack>
  );
}
