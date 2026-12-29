import { useId, useRef, useState, type KeyboardEvent } from "react";
import {
  Box,
  Button,
  ButtonBase,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { day } from "../domain/calendar";
import { useLocale } from "../i18n/LanguageProvider";

type Props = {
  label: string;
  value: string;
  now: number;
  change: (value: string) => void;
};

function civilDate(value: string) {
  const [year, month, date] = value.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, date));
}

function monthDay(year: number, month: number, date: number) {
  const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(date, last)));
}

function mondayIndex(date: Date) {
  return (date.getUTCDay() + 6) % 7;
}

const firstYear = 1970;
const lastYear = 9999;
const months = Array.from({ length: 12 }, (_, i) => i);

function Calendar({
  label,
  value,
  today,
  choose,
  close,
}: {
  label: string;
  value: string;
  today: string;
  choose: (value: string) => void;
  close: () => void;
}) {
  const { text, format } = useLocale();
  const titleId = useId();
  const focusDay = useRef(true);
  const [cursor, setCursor] = useState(() => civilDate(value || today));
  const year = cursor.getUTCFullYear();
  const month = cursor.getUTCMonth();
  const active = cursor.getUTCDate();
  const [yearText, setYearText] = useState(String(year));
  const monthFormat = new Intl.DateTimeFormat(format, {
    month: "short",
    timeZone: "UTC",
  });
  const gridFormat = new Intl.DateTimeFormat(format, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  const fullDateFormat = new Intl.DateTimeFormat(format, {
    dateStyle: "full",
    timeZone: "UTC",
  });
  const first = mondayIndex(monthDay(year, month, 1));
  const last = monthDay(year, month, 31).getUTCDate();
  const rows = Math.ceil((first + last) / 7);

  function move(next: Date, focus = false) {
    const nextYear = next.getUTCFullYear();
    if (nextYear < firstYear || nextYear > lastYear) return;
    focusDay.current = focus;
    setCursor(next);
    setYearText(String(nextYear));
  }

  function applyYear(focus = false) {
    const nextYear = Number(yearText);
    if (
      Number.isInteger(nextYear) &&
      nextYear >= firstYear &&
      nextYear <= lastYear
    ) {
      move(monthDay(nextYear, month, active), focus);
    } else {
      setYearText(String(year));
    }
  }

  function navigate(event: KeyboardEvent) {
    const weekday = mondayIndex(cursor);
    const offsets: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -7,
      ArrowDown: 7,
      Home: -weekday,
      End: 6 - weekday,
    };
    if (Object.hasOwn(offsets, event.key)) {
      event.preventDefault();
      move(new Date(Date.UTC(year, month, active + offsets[event.key])), true);
    } else if (event.key === "PageUp" || event.key === "PageDown") {
      event.preventDefault();
      const direction = event.key === "PageUp" ? -1 : 1;
      move(
        monthDay(year, month + direction * (event.shiftKey ? 12 : 1), active),
        true,
      );
    }
  }

  return (
    <Dialog
      open
      onClose={close}
      aria-labelledby={titleId}
      slotProps={{ paper: { sx: { m: 0.75, width: "calc(100% - 12px)" } } }}
    >
      <DialogTitle id={titleId}>{label}</DialogTitle>
      <DialogContent sx={{ px: 0 }}>
        <Stack direction="row" gap={0.5} alignItems="center" mx={0.5} py={1}>
          <IconButton
            aria-label={text.previousMonth}
            disabled={year === firstYear && month === 0}
            onClick={() => move(monthDay(year, month - 1, active))}
          >
            <ChevronLeft size={20} />
          </IconButton>
          <TextField
            select
            size="small"
            label={text.month}
            value={month}
            onChange={(event) =>
              move(monthDay(year, Number(event.target.value), active))
            }
            slotProps={{ select: { native: true } }}
            sx={{ minWidth: 0 }}
          >
            {months.map((i) => (
              <option key={i} value={i}>
                {monthFormat.format(monthDay(year, i, 1))}
              </option>
            ))}
          </TextField>
          <TextField
            size="small"
            label={text.year}
            value={yearText}
            onChange={(event) => setYearText(event.target.value)}
            onBlur={() => applyYear()}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                applyYear(true);
              }
            }}
            slotProps={{ htmlInput: { inputMode: "numeric", maxLength: 4 } }}
            sx={{ flexShrink: 0, width: "5rem" }}
          />
          <IconButton
            aria-label={text.nextMonth}
            disabled={year === lastYear && month === 11}
            onClick={() => move(monthDay(year, month + 1, active))}
          >
            <ChevronRight size={20} />
          </IconButton>
        </Stack>
        <Box
          ref={(grid: HTMLDivElement | null) => {
            if (grid && focusDay.current) {
              focusDay.current = false;
              grid.querySelector<HTMLElement>('[tabindex="0"]')?.focus();
            }
          }}
          role="grid"
          aria-label={gridFormat.format(cursor)}
        >
          <div className="calendar-row" role="row">
            {text.weekdayShort.map((_, i) => (
              <Typography
                key={i}
                variant="body2"
                color="text.secondary"
                textAlign="center"
                role="columnheader"
              >
                {text.weekdayShort[(i + 1) % 7]}
              </Typography>
            ))}
          </div>
          {Array.from({ length: rows }, (_, row) => (
            <div className="calendar-row" role="row" key={row}>
              {Array.from({ length: 7 }, (_, column) => {
                const date = row * 7 + column - first + 1;
                if (date < 1 || date > last)
                  return <div key={column} role="gridcell" />;
                const current = monthDay(year, month, date);
                const iso = [
                  String(year).padStart(4, "0"),
                  String(month + 1).padStart(2, "0"),
                  String(date).padStart(2, "0"),
                ].join("-");
                const selected = iso === value;
                return (
                  <div key={column} role="gridcell" aria-selected={selected}>
                    <ButtonBase
                      aria-label={fullDateFormat.format(current)}
                      aria-current={iso === today ? "date" : undefined}
                      tabIndex={date === active ? 0 : -1}
                      onKeyDown={navigate}
                      onClick={() => choose(iso)}
                      sx={{
                        width: "100%",
                        minHeight: 44,
                        borderRadius: 2,
                        bgcolor: selected ? "primary.main" : undefined,
                        color: selected ? "primary.contrastText" : undefined,
                        fontWeight: iso === today || selected ? 750 : 500,
                        "&:hover": {
                          bgcolor: selected ? "primary.dark" : "action.hover",
                        },
                      }}
                    >
                      {date}
                    </ButtonBase>
                  </div>
                );
              })}
            </div>
          ))}
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={close}>{text.cancel}</Button>
        <Button disabled={!value} onClick={() => choose("")}>
          {text.resetDate}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export function DateField({ label, value, now, change }: Props) {
  const { text, format } = useLocale();
  const labelId = useId();
  const valueId = useId();
  const [open, setOpen] = useState(false);
  const display = value
    ? new Intl.DateTimeFormat(format, {
        dateStyle: "medium",
        timeZone: "UTC",
      }).format(civilDate(value))
    : text.noDate;

  return (
    <>
      <Button
        variant="outlined"
        aria-labelledby={labelId}
        aria-describedby={valueId}
        aria-haspopup="dialog"
        onClick={(event) => {
          event.currentTarget.focus();
          setOpen(true);
        }}
        sx={{ justifyContent: "space-between", textAlign: "start", py: 1 }}
      >
        <span>
          <Typography
            id={labelId}
            component="span"
            variant="body2"
            color="text.secondary"
            display="block"
          >
            {label}
          </Typography>
          <span id={valueId}>{display}</span>
        </span>
        <CalendarDays size={20} aria-hidden />
      </Button>
      {open && (
        <Calendar
          label={label}
          value={value}
          today={day(now)}
          close={() => setOpen(false)}
          choose={(next) => {
            if (next !== value) change(next);
            setOpen(false);
          }}
        />
      )}
    </>
  );
}
