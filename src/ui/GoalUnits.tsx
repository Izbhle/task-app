import { useTour, tourMark, type TourAction } from "./Onboarding";
import { useLocale } from "../i18n/LanguageProvider";
import { useId } from "react";
import { Box, IconButton, Select, Stack, Typography } from "@mui/material";
import { Minus, Plus } from "lucide-react";

type PickerProps = {
  label: string;
  hint: string;
  value: number;
  minimum: number;
  maximum: number;
  onChange: (value: number) => void;
  guideAction?: TourAction;
};

export function UnitPicker({
  label,
  hint,
  value,
  minimum,
  maximum,
  onChange,
  guideAction,
}: PickerProps) {
  const id = useId();
  const { text } = useLocale();
  const tour = useTour();
  return (
    <Stack gap={0.75}>
      <Typography
        component="label"
        htmlFor={id}
        variant="body2"
        fontWeight={650}
        color="text.secondary"
      >
        {label}
      </Typography>
      <Stack
        {...(guideAction ? tourMark(tour, guideAction) : {})}
        direction="row"
        alignItems="center"
        gap={0.5}
      >
        <IconButton
          aria-label={text.oneUnitLess}
          disabled={value <= minimum}
          onClick={() => onChange(value - 1)}
          sx={{ flexShrink: 0 }}
        >
          <Minus size={20} />
        </IconButton>
        <Select
          native
          variant="outlined"
          size="small"
          id={id}
          value={value}
          inputProps={{ "aria-describedby": id + "-hint" }}
          onChange={(event) => onChange(Number(event.target.value))}
          sx={{
            flex: 1,
            minWidth: 0,
            "& .MuiNativeSelect-select": {
              colorScheme: (theme) => theme.palette.mode,
              height: 44,
              boxSizing: "border-box",
              paddingBlock: 0,
              paddingLeft: "32px",
              textAlign: "center",
              textAlignLast: "center",
              "& option": {
                color: "text.primary",
                bgcolor: "background.paper",
              },
            },
          }}
        >
          {Array.from({ length: maximum - minimum + 1 }, (_, i) => (
            <option key={i + minimum} value={i + minimum}>
              {i + minimum}
            </option>
          ))}
        </Select>
        <IconButton
          aria-label={text.oneUnitMore}
          disabled={value >= maximum}
          onClick={() => onChange(value + 1)}
          sx={{ flexShrink: 0 }}
        >
          <Plus size={20} />
        </IconButton>
      </Stack>
      <Typography id={id + "-hint"} variant="body2" color="text.secondary">
        {hint}
      </Typography>
    </Stack>
  );
}

export function UnitProgress({ done, total }: { done: number; total: number }) {
  const { text } = useLocale();
  if (total <= 1) return null;
  return (
    <Box
      component="span"
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 1.25,
        mt: 0.8,
        flexWrap: "wrap",
        color: "secondary.main",
      }}
    >
      <Box
        aria-hidden="true"
        component="span"
        sx={{
          display: "flex",
          flex: "1 1 88px",
          minWidth: Math.min(150, total * 3),
          gap: total > 14 ? "1px" : "3px",
        }}
      >
        {Array.from({ length: total }, (_, i) => (
          <Box
            key={i}
            component="span"
            sx={{
              flex: 1,
              height: 8,
              borderRadius: "4px",
              bgcolor: "currentColor",
              opacity: i < done ? 1 : 0.22,
            }}
          />
        ))}
      </Box>
      <Typography
        component="span"
        variant="body2"
        fontWeight={650}
        aria-live="polite"
      >
        {text.progress(done, total)}
      </Typography>
    </Box>
  );
}
