import { useId, type ReactNode, useState } from "react";
import {
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Box,
  Button,
  Chip,
  Checkbox,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  Typography,
} from "@mui/material";
import { ChevronDown, Trash2 } from "lucide-react";
import { useLocale } from "../i18n/LanguageProvider";
import type { Place } from "../domain/model";
import { useTour, tourMark, TourCue, type TourAction } from "./Onboarding";

type PickerProps = {
  label: string;
  emptyLabel: string;
  options: Place[];
  value: string[];
  change: (ids: string[]) => void;
  focus?: boolean;
  guideAction?: TourAction;
};
export function Picker({
  label,
  emptyLabel,
  options,
  value,
  change,
  focus,
  guideAction,
}: PickerProps) {
  const id = useId();
  const { text } = useLocale();
  const tour = useTour();
  return (
    <FormControl
      fullWidth
      {...(guideAction ? tourMark(tour, guideAction) : {})}
    >
      <InputLabel shrink id={id}>
        {label}
      </InputLabel>
      <Select
        multiple
        displayEmpty
        notched
        autoFocus={focus}
        labelId={id}
        label={label}
        value={value}
        onChange={(e) =>
          change(
            typeof e.target.value === "string"
              ? e.target.value.split(",")
              : e.target.value,
          )
        }
        renderValue={(ids) =>
          ids.length ? (
            <Stack direction="row" gap={0.5} flexWrap="wrap">
              {options
                .filter((p) => ids.includes(p.id))
                .map((p) => (
                  <Chip
                    key={p.id}
                    label={"✓ " + p.name}
                    sx={{
                      bgcolor: "var(--app-action-surface)",
                      maxWidth: "100%",
                    }}
                  />
                ))}
            </Stack>
          ) : (
            <Typography color="text.secondary">{emptyLabel}</Typography>
          )
        }
      >
        {!options.length && <MenuItem disabled>{text.addInSettings}</MenuItem>}
        {options.map((p) => (
          <MenuItem key={p.id} value={p.id} sx={{ whiteSpace: "normal" }}>
            <Checkbox
              checked={value.includes(p.id)}
              tabIndex={-1}
              aria-hidden
            />
            {p.name}
          </MenuItem>
        ))}
      </Select>
    </FormControl>
  );
}
type TileProps = {
  id: string;
  title: string;
  icon: ReactNode;
  subtitle: ReactNode;
  goalTone?: boolean;
  urgent?: boolean;
  children: ReactNode;
  guideAction?: TourAction;
  guideApplies?: boolean;
};
export function Tile({
  id,
  title,
  icon,
  subtitle,
  goalTone,
  urgent,
  children,
  guideAction,
  guideApplies,
}: TileProps) {
  const tour = useTour();
  const color = urgent
    ? "error.main"
    : goalTone
      ? "secondary.main"
      : "text.secondary";
  return (
    <Accordion
      className="tile"
      onChange={(_, expanded) => {
        if (expanded && guideAction && guideApplies) tour?.act(guideAction);
      }}
      sx={{
        "&.MuiAccordion-root": {
          borderRadius: "18px",
          bgcolor: goalTone ? "var(--app-goal-surface)" : "background.paper",
        },
      }}
      slotProps={{
        transition: { unmountOnExit: true },
        heading: { component: "h2" },
      }}
    >
      <AccordionSummary
        {...(guideAction ? tourMark(tour, guideAction, guideApplies) : {})}
        id={"tile-" + id}
        aria-controls={"details-" + id}
        expandIcon={<ChevronDown size={18} />}
      >
        <Box
          component="span"
          display="flex"
          color={
            goalTone
              ? "secondary.main"
              : urgent
                ? "error.main"
                : "text.secondary"
          }
        >
          {icon}
        </Box>
        <Box component="span" minWidth={0} flex={1}>
          <Typography
            component="span"
            display="block"
            fontWeight={680}
            lineHeight={1.35}
          >
            {title}
          </Typography>
          <Typography
            component="span"
            display="block"
            variant="body2"
            color={color}
            mt={0.3}
          >
            {subtitle}
          </Typography>
        </Box>
      </AccordionSummary>
      <AccordionDetails>
        <Stack gap={1.5}>{children}</Stack>
      </AccordionDetails>
    </Accordion>
  );
}
export function Modal({
  title,
  children,
  close,
  actions,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  actions: ReactNode;
}) {
  const id = useId();
  const { text } = useLocale();
  const tour = useTour();
  return (
    <Dialog open onClose={close} aria-labelledby={id}>
      <DialogTitle id={id}>{title}</DialogTitle>
      <DialogContent>
        <Stack gap={2} pt={1}>
          {tour && <TourCue tour={tour} />}
          {children}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ flexWrap: "wrap" }}>
        {tour && (
          <Button color="inherit" onClick={tour.exit}>
            {text.tourExit}
          </Button>
        )}
        <Button onClick={close}>{text.cancel}</Button>
        {actions}
      </DialogActions>
    </Dialog>
  );
}
export function Remove({
  name,
  remove,
  children,
}: {
  name: string;
  remove: () => Promise<boolean>;
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const { text } = useLocale();
  return (
    <>
      <Button
        startIcon={<Trash2 size={17} />}
        color="inherit"
        onClick={() => setOpen(true)}
      >
        {text.delete}
      </Button>
      {open && (
        <Modal
          title={text.deleteEntryQuestion}
          close={() => setOpen(false)}
          actions={
            <Button
              variant="contained"
              onClick={async () => {
                if (await remove()) setOpen(false);
              }}
            >
              {text.delete}
            </Button>
          }
        >
          <Typography>{text.deleteNamed(name)}</Typography>
          {children}
        </Modal>
      )}
    </>
  );
}
