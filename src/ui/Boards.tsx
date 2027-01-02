import { useTour, tourMark } from "./Onboarding";
import { UnitProgress } from "./GoalUnits";
import { useState, type ReactNode } from "react";
import { Box, Button, Stack, Typography } from "@mui/material";
import {
  Repeat2,
  Square,
  SquareCheck,
  TriangleAlert,
  List,
  Zap,
} from "lucide-react";
import { periodLabel, periodRange } from "./periods";
import { useLocale } from "../i18n/LanguageProvider";
import type { Locale, Message } from "../i18n/locale";
import { day, local, nextReset } from "../domain/calendar";
import {
  type Ticket,
  type State,
  type Goal,
  unitTarget,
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
  closePeriod,
  recordUnit,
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
export const icons = [Zap, List, SquareCheck, Repeat2];
const emptyText = [
  ["nowEmptyTitle", "nowEmptyBody"],
  ["plannedEmptyTitle", "plannedEmptyBody"],
  ["archiveEmptyTitle", "archiveEmptyBody"],
  ["goalsEmptyTitle", "goalsEmptyBody"],
] as const;
function Empty({ board }: { board: Board }) {
  const { text } = useLocale();
  const index = boards.indexOf(board);
  const Icon = icons[index],
    [heading, body] = emptyText[index];
  return (
    <div className="empty">
      <Box
        className="illustration"
        aria-hidden
        sx={{
          color: "text.secondary",
        }}
      >
        <span className="slip" />
        <span className="slip front">
          <Icon strokeWidth={1.7} size={39} />
        </span>
      </Box>
      <Typography variant="h2" fontSize="1.25rem" fontWeight={700}>
        {text[heading]}
      </Typography>
      <Typography sx={{ maxWidth: 300 }} color="text.secondary">
        {text[body]}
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
  notify: (message: Message) => void;
};
function dueText(t: Ticket, { text, dateLabel, timeLabel }: Locale) {
  return typeof t.due === "string"
    ? dateLabel(local(t.due), true) + " · " + text.endOfDay
    : t.due === null
      ? ""
      : dateLabel(t.due, true) + " · " + timeLabel(t.due);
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
  const tour = useTour();
  const locale = useLocale();
  const { text, dateLabel, timeLabel } = locale;
  const [draft, setDraft] = useState<{ notes: string; submit: Save }>();
  const active = t.accepted !== null;
  const urgent = critical(t, data, now),
    end = effective(t, data);
  const places = names(data.places, t.places).join(", ") || text.anywhere;
  const windows = names(data.profiles, t.profiles).join(", ") || text.anytime;
  const last = end < deadline(t);
  const prefix = urgent
    ? day(end - 1) === day(now)
      ? text.lastDay
      : text.urgent
    : active
      ? text.active
      : text.priorities[t.priority];
  const subtitle =
    prefix +
    " · " +
    (last
      ? text.until(dateLabel(end), timeLabel(end))
      : dueText(t, locale) || places);
  async function finish(status: "Abgeschlossen" | "Abgebrochen") {
    const ok = await save(
      (s, n) => endTask(s, requireItem(s.tasks, t.id), status, n),
      ({ text }) => text.status[status],
      true,
    );
    if (ok && status === "Abgeschlossen" && tour?.ids.task === t.id)
      tour.act("taskComplete");
    return ok;
  }
  return (
    <Tile
      guideAction="taskOpen"
      guideApplies={active && tour?.ids.task === t.id}
      id={t.id}
      title={t.title}
      icon={urgent ? <TriangleAlert size={21} /> : <Square size={20} />}
      subtitle={subtitle}
      urgent={urgent}
    >
      {t.notes && <Typography className="notes">{t.notes}</Typography>}
      <Detail label={text.priority} value={text.priorities[t.priority]} />
      <Detail label={text.places} value={places} />
      <Detail label={text.profiles} value={windows} />
      {t.from && (
        <Detail
          label={text.availableFrom}
          value={dateLabel(local(t.from), true)}
        />
      )}
      {t.due !== null && (
        <Detail
          label={t.important ? text.importantDue : text.due}
          value={dueText(t, locale)}
        />
      )}
      {last && (
        <Detail
          label={text.lastChance}
          value={dateLabel(end, true) + " · " + timeLabel(end)}
        />
      )}
      {active ? (
        <>
          <Button
            {...tourMark(tour, "taskComplete", tour?.ids.task === t.id)}
            variant="contained"
            onClick={() => finish("Abgeschlossen")}
          >
            {text.complete}
          </Button>
          <Button onClick={() => setDraft({ notes: t.notes, submit: save })}>
            {text.editNotes}
          </Button>
          <Button color="inherit" onClick={() => finish("Abgebrochen")}>
            {text.cancel}
          </Button>
          {draft && (
            <Modal
              title={text.editNotes}
              close={() => setDraft(undefined)}
              actions={
                <Button
                  variant="contained"
                  onClick={async () => {
                    if (
                      await draft.submit((s) => {
                        requireItem(s.tasks, t.id).notes = draft.notes;
                      }, "saved")
                    )
                      setDraft(undefined);
                  }}
                >
                  {text.save}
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
            sx={{ bgcolor: "var(--app-action-surface)" }}
            onClick={() =>
              save((s, n) => {
                requireItem(s.tasks, t.id).accepted = n;
              }, "taskAccepted")
            }
          >
            {text.acceptTask}
          </Button>
          <Button onClick={() => editTask(t)}>{text.edit}</Button>
          {actions}
          <Remove
            name={t.title}
            remove={() =>
              save(
                (s) => {
                  requireItem(s.tasks, t.id);
                  s.tasks = s.tasks.filter((i) => i.id !== t.id);
                },
                "taskDeleted",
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
  const tour = useTour();
  const { text, dateLabel } = useLocale();
  const period = text.periods[g.frequency];
  const reset = nextReset(g.frequency, g.periodStart);
  const currentPeriod = board === "Aktuell";
  const target = currentPeriod ? (g.override ?? g.standard) : g.standard;
  const notes = currentPeriod ? (g.periodNotes ?? g.notes) : g.notes;
  const units = unitTarget(g);
  const partial = g.completedUnits + 1 < units;
  async function finish(status: "Erledigt" | "Ausgesetzt") {
    const ok = await save(
      (s, n) => {
        const current = requireItem(s.goals, g.id);
        if (current.periodStart !== g.periodStart)
          throw new RuleError("periodChangedCheck");
        if (status === "Erledigt") recordUnit(s, current, n);
        else closePeriod(s, current, status, n);
      },
      status === "Erledigt" && partial
        ? "unitRecorded"
        : ({ text }) => text.status[status],
      true,
      g.id,
    );
    if (ok && status === "Erledigt" && tour?.ids.goal === g.id)
      tour.act("goalUnit");
    return ok;
  }
  return (
    <Tile
      guideAction="goalOpen"
      guideApplies={currentPeriod && tour?.ids.goal === g.id}
      goalTone
      id={g.id}
      icon={<Repeat2 size={21} />}
      title={g.title}
      subtitle={
        <>
          {period.label} ·{" "}
          {currentPeriod ? target || period.targetOpen : text.status[g.status]}
          {currentPeriod ? (
            <UnitProgress done={g.completedUnits} total={units} />
          ) : (
            g.defaultUnits > 1 && " · " + text.unitCount(g.defaultUnits)
          )}
        </>
      }
    >
      <Detail label={text.nextRepeat} value={dateLabel(reset, true)} />
      {g.nextSchedule && (
        <Typography variant="body2" color="secondary">
          {text.scheduledFrom(
            text.periods[g.nextSchedule.frequency].label,
            dateLabel(reset, true),
          )}
          {g.nextSchedule.standard && " · " + g.nextSchedule.standard}
        </Typography>
      )}
      {!currentPeriod && target && (
        <Typography className="notes">{text.defaultTarget(target)}</Typography>
      )}
      {notes && <Typography className="notes">{notes}</Typography>}
      <Button variant="outlined" color="secondary" onClick={() => editGoal(g)}>
        {currentPeriod ? period.editTarget : text.edit}
      </Button>
      {currentPeriod ? (
        <>
          <Button
            {...tourMark(tour, "goalUnit", tour?.ids.goal === g.id)}
            color="secondary"
            variant="contained"
            onClick={() => finish("Erledigt")}
          >
            {partial ? text.unitCompleted : period.done}
          </Button>
          <Button color="secondary" onClick={() => finish("Ausgesetzt")}>
            {period.skip}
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
                "goalDeleted",
                true,
              )
            }
          >
            {text.goalHistoryKept}
          </Remove>
        </>
      )}
    </Tile>
  );
}
function ArchiveCard({ h, save }: { h: Entry; save: Save }) {
  const tour = useTour();
  const locale = useLocale();
  const { text, dateLabel, timeLabel } = locale;
  const period = h.kind === "period",
    title = period ? h.title : h.task.title,
    notes = period ? h.notes : h.task.notes;
  return (
    <Tile
      guideAction="archiveOpen"
      guideApplies={tour?.ids.task === h.id}
      id={h.id}
      title={title}
      goalTone={period}
      icon={
        period ? (
          <Repeat2 />
        ) : h.status === "Abgeschlossen" ? (
          <SquareCheck size={20} />
        ) : (
          <Square size={20} />
        )
      }
      subtitle={
        text.status[h.status] +
        " · " +
        (period
          ? periodLabel(h.frequency, h.periodStart, locale)
          : timeLabel(h.ended))
      }
    >
      <Detail
        label={text.status[h.status]}
        value={dateLabel(h.ended, true) + " · " + timeLabel(h.ended)}
      />
      {period ? (
        <>
          <Detail
            label={text.periods[h.frequency].unit}
            value={periodRange(h.frequency, h.periodStart, locale)}
          />
          <UnitProgress done={h.completedUnits} total={h.units} />
          <Typography>{h.target}</Typography>
        </>
      ) : (
        <>
          <Detail
            label={text.priority}
            value={text.priorities[h.task.priority]}
          />
          <Detail
            label={text.places}
            value={h.locations.join(", ") || text.anywhere}
          />
          <Detail
            label={text.profiles}
            value={h.windows.join(", ") || text.anytime}
          />
          {h.task.due !== null && (
            <Detail label={text.due} value={dueText(h.task, locale)} />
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
            "entryDeleted",
            true,
          )
        }
      />
    </Tile>
  );
}
export function Boards(props: Props) {
  const { board, now, data, save, notify } = props;
  const { text, dateLabel } = useLocale();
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
    let message: Message | undefined;
    if (
      (await save((s, n) => {
        const { title, position, priority } = reorder(
          s,
          templates,
          from,
          to,
          n,
        );
        message = ({ text }) =>
          title +
          " · " +
          text.position(position) +
          (priority ? " · " + text.priorities[priority] : "");
      })) &&
      message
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
            {text.orderingAndTargets}
          </Typography>
          <SortList
            items={goals}
            move={move}
            render={(g, actions) => (
              <GoalCard g={g} props={props} actions={actions} />
            )}
          />
          <Typography color="text.secondary" variant="body2" mt={2}>
            {text.goalDefaultsHint}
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
                  ? text.today
                  : d === day(local(day(now), -1))
                    ? text.yesterday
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
