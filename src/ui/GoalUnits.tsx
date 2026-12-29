import { useLocale } from "../i18n/LanguageProvider";
import { useId } from "react";
import { Box, IconButton, Stack, Typography } from "@mui/material";
import { Minus, Plus, ChevronDown } from "lucide-react";

type PickerProps = {
  label: string;
  hint: string;
  value: number;
  minimum: number;
  maximum: number;
  onChange: (value: number) => void;
};

export function UnitPicker({
  label,
  hint,
  value,
  minimum,
  maximum,
  onChange,
}: PickerProps) {
  const id = useId();
  const { text } = useLocale();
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
        direction="row"
        alignItems="center"
        sx={{
          border: "1px solid",
          borderColor: "divider",
          borderRadius: "14px",
          p: 0.25,
          color: "secondary.main",
          bgcolor: (theme) =>
            theme.palette.mode === "dark"
              ? theme.palette.background.default
              : "var(--violet)",
        }}
      >
        <IconButton
          color="inherit"
          aria-label={text.oneUnitLess}
          disabled={value <= minimum}
          onClick={() => onChange(value - 1)}
        >
          <Minus size={20} />
        </IconButton>
        <Box sx={{ position: "relative", flex: 1, minWidth: 0 }}>
          <Box
            component="select"
            id={id}
            value={value}
            aria-describedby={id + "-hint"}
            onChange={(event) => onChange(Number(event.target.value))}
            sx={{
              appearance: "none",
              colorScheme: (theme) => theme.palette.mode,
              display: "block",
              width: "100%",
              height: 44,
              border: 0,
              borderRadius: "11px",
              font: "inherit",
              fontSize: "1.125rem",
              fontWeight: 700,
              color: "text.primary",
              bgcolor: "background.paper",
              textAlign: "center",
              textAlignLast: "center",
              cursor: "pointer",
              "& option": {
                color: "text.primary",
                bgcolor: "background.paper",
              },
              "&:focus-visible": {
                outline: "2px solid",
                outlineColor: "secondary.main",
              },
            }}
          >
            {Array.from({ length: maximum - minimum + 1 }, (_, i) => (
              <option key={i + minimum} value={i + minimum}>
                {i + minimum}
              </option>
            ))}
          </Box>
          <ChevronDown
            size={18}
            style={{
              position: "absolute",
              right: 12,
              top: 13,
              pointerEvents: "none",
            }}
          />
        </Box>
        <IconButton
          color="inherit"
          aria-label={text.oneUnitMore}
          disabled={value >= maximum}
          onClick={() => onChange(value + 1)}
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
